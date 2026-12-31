import "server-only";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { guestBatchSize, phoneKey } from "@/lib/guests";
import type { Identity } from "@/server/auth/service";
import { missing, objectId } from "@/server/common/errors";
import { changed, editor, pendingRows, requireEvents } from "./service";
import { createSchema, id, version } from "./validation";

const events = z
  .array(id)
  .max(200)
  .refine((ids) => new Set(ids).size === ids.length, "Choose each celebration once.");
const contact = createSchema.pick({ name: true, group: true, side: true }).extend({
  phone: createSchema.shape.phone.refine(Boolean, "Enter a phone number."),
  eventIds: events,
});
const assignment = z.strictObject({ id, version, eventIds: events.refine((ids) => ids.length > 0) });
const eventUnion = (rows: { eventIds: string[] }[]) => [...new Set(rows.flatMap((row) => row.eventIds))];

export async function importContacts(user: Identity, wedding: string, body: unknown, key: string | null) {
  const { wedding_id, saveOnce } = await editor(user, wedding);
  const rows = z.array(contact).min(1).max(guestBatchSize).parse(body);
  return saveOnce(key, "import", rows, async (db, session) => {
    // Serialize imports per wedding so simultaneous uploads retry against the latest phones.
    // Manual households can still intentionally share a number.
    const lock = await db.weddings.updateOne(
      { _id: wedding_id, status: "active" },
      { $inc: { guest_import_revision: 1 } },
      { session },
    );
    if (!lock.matchedCount) throw missing();
    await requireEvents(db, session, wedding_id, eventUnion(rows));
    // Upgrade only this wedding's older records. Missing keys occupy the null
    // range of the compound index, so later batches skip already indexed guests.
    const hint = { wedding_id: 1, phone_key: 1 };
    const legacy = await db.guests
      .find({ wedding_id, phone_key: { $exists: false } }, { session, hint, projection: { phone: 1 } })
      .toArray();
    if (legacy.length)
      await db.guests.bulkWrite(
        legacy.map((g) => ({
          updateOne: {
            filter: { wedding_id, _id: g._id },
            update: { $set: { phone_key: phoneKey(g.phone) } },
          },
        })),
        { session },
      );
    const keys = rows.map((r) => phoneKey(r.phone));
    const existing = await db.guests
      .find({ wedding_id, phone_key: { $in: keys } }, { session, hint, projection: { phone_key: 1, _id: 0 } })
      .toArray();
    const seen = new Set(existing.map((g) => g.phone_key));
    const now = new Date();
    const additions = rows.flatMap(({ eventIds, ...details }) => {
      const key = phoneKey(details.phone);
      if (seen.has(key)) return [];
      seen.add(key);
      const guest = {
        _id: new ObjectId(),
        wedding_id,
        ...details,
        phone_key: key,
        email: "",
        relationship: "",
        notes: "",
        version: 0,
        created_at: now,
        updated_at: now,
      };
      return [{ guest, eventIds }];
    });
    if (additions.length)
      await db.guests.insertMany(
        additions.map((a) => a.guest),
        { session },
      );
    const pending = additions.flatMap(({ guest, eventIds }) =>
      pendingRows({ wedding_id, guest_id: guest._id }, eventIds),
    );
    if (pending.length) await db.attendance.insertMany(pending, { session });
    return { saved: additions.length };
  });
}

export async function bulkAssign(user: Identity, wedding: string, body: unknown, key: string | null) {
  const { wedding_id, saveOnce } = await editor(user, wedding);
  const rows = z
    .array(assignment)
    .min(1)
    .max(guestBatchSize)
    .refine((rows) => new Set(rows.map((r) => r.id)).size === rows.length, "Choose each guest once.")
    .parse(body);
  return saveOnce(key, "assign", rows, async (db, session) => {
    await requireEvents(db, session, wedding_id, eventUnion(rows));
    const ids = rows.map((row) => objectId(row.id));
    const guests = await db.guests
      .find({ wedding_id, _id: { $in: ids } }, { session, projection: { version: 1 } })
      .toArray();
    if (guests.length !== rows.length) throw missing();
    const versions = new Map(guests.map((g) => [g._id.toHexString(), g.version]));
    if (rows.some((row) => versions.get(row.id) !== row.version)) throw changed();
    const attendance = await db.attendance
      .find({ wedding_id, guest_id: { $in: ids } }, { session, projection: { guest_id: 1, event_id: 1 } })
      .toArray();
    const assigned = new Set(attendance.map((a) => a.guest_id + "-" + a.event_id));
    const affected: ObjectId[] = [];
    const pending = rows.flatMap((row, i) => {
      const additions = row.eventIds.filter((event) => !assigned.has(row.id + "-" + event));
      if (additions.length) affected.push(ids[i]);
      return pendingRows({ wedding_id, guest_id: ids[i] }, additions);
    });
    if (pending.length) {
      await db.guests.updateMany(
        { wedding_id, _id: { $in: affected } },
        {
          $inc: { version: 1 },
          $set: { updated_at: new Date() },
          $unset: { rsvp: "", "shared.invite": "", "shared.pending": "" },
        },
        { session },
      );
      await db.attendance.insertMany(pending, { session });
    }
    return { saved: affected.length };
  });
}
