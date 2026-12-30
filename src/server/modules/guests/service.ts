import "server-only";
import { createHash } from "node:crypto";
import { ObjectId, type ClientSession } from "mongodb";
import { z } from "zod";
import { canManageGuests, phoneKey } from "@/lib/guests";
import type { Identity } from "@/server/auth/service";
import { missing, objectId, Problem } from "@/server/common/errors";
import { workspace, type Store } from "@/server/db/workspace";
import { authorize } from "../members/service";
import { createSchema, id, patchSchema, version } from "./validation";

export async function editor(user: Identity, weddingId?: string) {
  const member = await authorize(user, weddingId);
  if (!canManageGuests(member.role))
    throw new Problem(403, "FORBIDDEN", "Only Admins and Managers can manage guests.");
  const { wedding_id, _id: member_id, user_id } = member;
  function write<T>(work: (db: Store, session: ClientSession) => Promise<T>) {
    return transaction(async (db, session) => {
      // Touch the same document as a demotion or removal. A concurrent change
      // causes a write conflict and a fresh authorization check on every retry.
      const access = await db.members.updateOne(
        { _id: member_id, user_id, wedding_id, status: "active", role: { $in: ["admin", "manager"] } },
        { $inc: { guest_write_revision: 1 } },
        { session },
      );
      if (!access.matchedCount)
        throw new Problem(403, "FORBIDDEN", "Your access changed. Refresh the guest list.");
      return work(db, session);
    });
  }
  function saveOnce(
    key: string | null,
    action: "create" | "assign" | "import",
    input: unknown,
    work: (
      db: Store,
      session: ClientSession,
    ) => Promise<{ id: string; version: number; message: string } | { saved: number }>,
  ) {
    if (key === null) return write(work);
    z.uuid().parse(key);
    const fingerprint = createHash("sha256")
      .update(JSON.stringify([action, input]))
      .digest("hex");
    return write(async (db, session) => {
      const scope = { wedding_id, member_id, key };
      const receipt = await db.guestOperations.findOne(scope, { session });
      if (receipt) {
        if (receipt.fingerprint !== fingerprint)
          throw new Problem(409, "KEY_REUSED", "This save was already used for different details.");
        return receipt.result;
      }
      const result = await work(db, session);
      // The receipt and the changes either commit together or both roll back.
      await db.guestOperations.insertOne(
        { ...scope, fingerprint, result, expires_at: new Date(Date.now() + 86400000) },
        { session },
      );
      return result;
    });
  }
  return { wedding_id, write, saveOnce };
}
export const changed = () =>
  new Problem(
    409,
    "GUEST_CHANGED",
    "This guest or their replies changed. Close and reopen to review the latest details.",
  );

export async function transaction<T>(work: (db: Store, session: ClientSession) => Promise<T>) {
  const db = await workspace();
  return db.client.withSession((session) => session.withTransaction(() => work(db, session)));
}

export async function requireEvents(db: Store, session: ClientSession, wedding_id: ObjectId, ids: string[]) {
  if (!ids.length) return;
  const count = await db.events.countDocuments(
    { wedding_id, status: "active", _id: { $in: ids.map(objectId) } },
    { session },
  );
  if (count !== ids.length) throw missing();
}
type Scope = { wedding_id: ObjectId; guest_id: ObjectId };
export function pendingRows(scope: Scope, ids: string[]) {
  const now = new Date();
  return ids.map((event) => ({
    ...scope,
    event_id: objectId(event),
    rsvp_status: "pending" as const,
    attendee_count: 0,
    message: "",
    responded_at: null,
    created_at: now,
    updated_at: now,
  }));
}
async function assign(db: Store, session: ClientSession, scope: Scope, ids: string[]) {
  if (ids.length) await db.attendance.insertMany(pendingRows(scope, ids), { session });
}

export async function createGuest(user: Identity, wedding: string, body: unknown, key: string | null) {
  const { wedding_id, saveOnce } = await editor(user, wedding);
  const { eventIds, ...details } = createSchema.parse(body);
  return saveOnce(key, "create", { ...details, eventIds }, async (db, session) => {
    const _id = new ObjectId();
    await requireEvents(db, session, wedding_id, eventIds);
    const now = new Date();
    await db.guests.insertOne(
      {
        _id,
        wedding_id,
        ...details,
        phone_key: phoneKey(details.phone),
        version: 0,
        created_at: now,
        updated_at: now,
      },
      { session },
    );
    await assign(db, session, { wedding_id, guest_id: _id }, eventIds);
    return { id: _id.toHexString(), version: 0, message: "Guest added." };
  });
}

export async function editGuest(user: Identity, guest: string, body: unknown) {
  const { wedding_id, write } = await editor(user);
  const _id = objectId(guest);
  const { version, add = [], remove = [], ...fields } = patchSchema.parse(body);
  const scope = { wedding_id, guest_id: _id };
  return write(async (db, session) => {
    const current = await db.guests.findOne({ wedding_id, _id }, { session });
    if (!current) throw missing();
    if (current.version !== version) throw changed();
    await requireEvents(db, session, wedding_id, [...add, ...remove]);
    const saved = await db.attendance.find(scope, { session }).toArray();
    const existing = new Set(saved.map((row) => row.event_id.toHexString()));
    if (add.some((e) => existing.has(e)) || remove.some((e) => !existing.has(e))) throw changed();
    const updated = { ...current, ...fields };
    if (remove.length)
      await db.attendance.deleteMany({ ...scope, event_id: { $in: remove.map(objectId) } }, { session });
    await assign(db, session, scope, add);
    // A changed recipient or set of invitations must never expand an old link's scope.
    const recipientChanged =
      updated.name !== current.name || updated.phone !== current.phone || updated.email !== current.email;
    const revoke = add.length || remove.length || recipientChanged;
    const reset: Record<string, ""> = { rsvp: "" };
    if (recipientChanged) reset.shared = "";
    else {
      reset["shared.invite"] = "";
      reset["shared.pending"] = "";
    }
    await db.guests.updateOne(
      { wedding_id, _id, version },
      {
        $set: { ...fields, phone_key: phoneKey(updated.phone), updated_at: new Date() },
        $inc: { version: 1 },
        ...(revoke ? { $unset: reset } : {}),
      },
      { session },
    );
    return {
      id: guest,
      version: version + 1,
      message:
        revoke && current.rsvp
          ? "Guest updated. The previous RSVP link has been disabled."
          : "Guest updated.",
    };
  });
}

export async function assignGuest(user: Identity, event: string, body: unknown) {
  const { guestId, version: expected } = z.strictObject({ guestId: id, version }).parse(body);
  return editGuest(user, guestId, { version: expected, add: [event] });
}

export async function removeGuest(user: Identity, guest: string, expected: string | null) {
  const { wedding_id, write } = await editor(user);
  const _id = objectId(guest);
  const v = z.string().regex(/^\d+$/).transform(Number).pipe(version).parse(expected);
  return write(async (db, session) => {
    const res = await db.guests.deleteOne({ wedding_id, _id, version: v }, { session });
    if (!res.deletedCount) throw changed();
    await db.attendance.deleteMany({ wedding_id, guest_id: _id }, { session });
    return { message: "Guest and replies removed." };
  });
}
