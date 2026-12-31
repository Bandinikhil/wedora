import "server-only";
import { createHash } from "node:crypto";
import { ObjectId, type ClientSession } from "mongodb";
import { z } from "zod";
import { checklist, kinds, planningSchema, type Item, type Kind, type Row } from "@/lib/planning";
import { normalizeName, weddingClock } from "@/lib/wedding";
import type { Identity } from "@/server/auth/service";
import { missing, objectId, Problem } from "@/server/common/errors";
import { workspace, type Store } from "@/server/db/workspace";
import { authorize, type ActiveMember } from "../members/service";
import { attachPdf, detachPdf, schedulePdfCleanup, stagePdf } from "./files";
import { summarize } from "./summary";

export async function readRows(
  { wedding_id }: ActiveMember,
  include: readonly Kind[] = kinds,
): Promise<Row[]> {
  const db = await workspace();
  if (include.includes("documents")) schedulePdfCleanup(wedding_id);
  const records = await db.plans
    .find({ wedding_id, "item.kind": { $in: [...include] } })
    .sort({ created_at: -1, _id: -1 })
    .toArray();
  return records.map(({ _id, item, version }) => ({ ...item, id: _id.toHexString(), version }));
}
export async function list(user: Identity, id: string, kind: Kind) {
  return readRows(await authorize(user, id), [kind]);
}
export async function readOne(user: Identity, id: string, kind: Kind) {
  const { wedding_id } = await authorize(user);
  const row = await (await workspace()).plans.findOne({ wedding_id, _id: objectId(id), "item.kind": kind });
  if (!row) throw missing();
  return { ...row.item, id, version: row.version };
}
export async function budget(user: Identity, id: string) {
  return summarize(await readRows(await authorize(user, id), ["expenses", "budgets"]), weddingClock().date)
    .finance;
}
const denied = () => new Problem(403, "FORBIDDEN", "You don’t have permission to make this change.");
const changed = () => new Problem(409, "CHANGED", "This item changed. Refresh to see the latest version.");
const invalid = (message: string) => new Problem(400, "INVALID", message);
function checkRole(member: ActiveMember, kind: Kind, statusOnly = false) {
  if (member.role === "admin") return;
  if (kind === "expenses" || kind === "budgets" || (member.role === "member" && !statusOnly)) throw denied();
}
async function write<T>(member: ActiveMember, work: (db: Store, session: ClientSession) => Promise<T>) {
  const db = await workspace();
  const { _id, wedding_id, user_id, role } = member;
  return db.client.withSession((session) =>
    session.withTransaction(async () => {
      const lock = await db.members.updateOne(
        { _id, wedding_id, user_id, status: "active", role },
        { $inc: { planning_revision: 1 } },
        { session },
      );
      if (!lock.matchedCount) throw denied();
      // Serialize parent deletion with child creation and budget uniqueness checks.
      const wedding = await db.weddings.updateOne(
        { _id: wedding_id, status: "active" },
        { $inc: { planning_revision: 1 } },
        { session },
      );
      if (!wedding.matchedCount) throw missing();
      return work(db, session);
    }),
  );
}
function linkedEvents(item?: Item) {
  if (!item) return [];
  return item.kind === "vendors" ? item.eventIds : item.eventId ? [item.eventId] : [];
}
async function validate(
  db: Store,
  session: ClientSession,
  wedding_id: ObjectId,
  item: Item,
  id: ObjectId,
  previous?: Item,
) {
  const added = linkedEvents(item).filter((e) => !linkedEvents(previous).includes(e));
  if (
    added.length &&
    (await db.events.countDocuments(
      { wedding_id, _id: { $in: added.map(objectId) }, status: "active" },
      { session },
    )) !== added.length
  )
    throw invalid("Choose an active celebration in this wedding.");
  if (
    "assignee" in item &&
    item.assignee &&
    !(previous && "assignee" in previous && previous.assignee === item.assignee) &&
    !(await db.members.findOne({ wedding_id, _id: objectId(item.assignee), status: "active" }, { session }))
  )
    throw invalid("Choose an active family member.");
  if (
    "vendorId" in item &&
    item.vendorId &&
    !(await db.plans.findOne(
      { wedding_id, _id: objectId(item.vendorId), "item.kind": "vendors" },
      { session },
    ))
  )
    throw invalid("Choose a vendor in this wedding.");
  if (
    item.kind === "documents" &&
    item.expenseId &&
    !(await db.plans.findOne(
      { wedding_id, _id: objectId(item.expenseId), "item.kind": "expenses" },
      { session },
    ))
  )
    throw invalid("Choose an expense in this wedding.");
  if (item.kind === "budgets") {
    const existing = await db.plans
      .find(
        { wedding_id, _id: { $ne: id }, "item.kind": "budgets", "item.eventId": item.eventId },
        { session },
      )
      .toArray();
    if (
      existing.some(
        ({ item: b }) => b.kind === "budgets" && normalizeName(b.category) === normalizeName(item.category),
      )
    )
      throw invalid("This budget already exists. Edit the existing limit instead.");
  }
}
const record = z.record(z.string(), z.unknown());
export async function create(
  user: Identity,
  wedding: string,
  kind: Kind,
  body: unknown,
  key: string | null = null,
) {
  const member = await authorize(user, wedding);
  checkRole(member, kind);
  const { wedding_id, user_id: created_by } = member;
  const _id = new ObjectId();
  const input = record.parse(body);
  const { pdf, ...details } = input;
  const item = planningSchema.parse({ ...details, kind });
  const operation =
    key === null || kind === "documents"
      ? undefined
      : {
          member: member._id,
          key: z.uuid().parse(key),
          fingerprint: createHash("sha256").update(JSON.stringify(item)).digest("hex"),
        };
  const upload = item.kind === "documents" ? await stagePdf(wedding_id, _id, pdf) : undefined;
  try {
    return await write(member, async (db, session) => {
      if (operation) {
        const saved = await db.plans.findOne(
          { wedding_id, "operation.member": member._id, "operation.key": operation.key },
          { session },
        );
        if (saved) {
          if (saved.operation?.fingerprint !== operation.fingerprint)
            throw new Problem(409, "KEY_REUSED", "These details changed. Start a new save.");
          return { id: saved._id.toHexString(), version: 0 };
        }
      }
      await validate(db, session, wedding_id, item, _id);
      if (upload) await attachPdf(db, session, wedding_id, _id, upload);
      const now = new Date();
      await db.plans.insertOne(
        {
          _id,
          wedding_id,
          created_by,
          item,
          version: 0,
          ...(operation && { operation }),
          ...(upload && { storage: upload.storage }),
          created_at: now,
          updated_at: now,
        },
        { session },
      );
      return { id: _id.toHexString(), version: 0 };
    });
  } catch (error) {
    if (upload?.storage === "gcs") schedulePdfCleanup(wedding_id, _id);
    // A lost commit acknowledgement can still mean the upload succeeded.
    if (upload && !(error instanceof Problem)) {
      const saved = await (await workspace()).plans.findOne(
        { wedding_id, _id, "item.kind": "documents" },
        { projection: { version: 1 }, readConcern: { level: "majority" } },
      );
      if (saved) return { id: _id.toHexString(), version: saved.version };
    }
    throw error;
  }
}
export async function addChecklist(user: Identity, wedding: string, body: unknown) {
  const member = await authorize(user, wedding);
  checkRole(member, "tasks");
  const { wedding_id, user_id: created_by } = member;
  const indexes = z
    .array(
      z
        .int()
        .min(0)
        .max(checklist.length - 1),
    )
    .min(1)
    .max(checklist.length)
    .parse(body);
  return write(member, async (db, session) => {
    const existing = await db.plans.distinct("item.name", { wedding_id, "item.kind": "tasks" }, { session });
    const now = new Date();
    const tasks = checklist
      .filter((name, i) => indexes.includes(i) && !existing.includes(name))
      .map((name) => ({
        wedding_id,
        created_by,
        item: planningSchema.parse({ kind: "tasks", name }),
        version: 0,
        created_at: now,
        updated_at: now,
      }));
    if (tasks.length) await db.plans.insertMany(tasks.reverse(), { session });
    return { saved: tasks.length };
  });
}
export async function modify(user: Identity, id: string, kind: Kind, body: unknown, remove = false) {
  const member = await authorize(user);
  const { wedding_id } = member;
  const { version, ...patch } = record.parse(body);
  const expected = z.int().nonnegative().parse(version);
  const _id = objectId(id);
  const statusOnly =
    !remove &&
    (kind === "tasks" || kind === "shopping") &&
    Object.keys(patch).length === 1 &&
    "status" in patch;
  checkRole(member, kind, statusOnly);
  const storage = await write(member, async (db, session) => {
    const scope = { _id, wedding_id, "item.kind": kind };
    const current = await db.plans.findOne(scope, { session });
    if (!current) throw missing();
    if (
      member.role === "member" &&
      (!("assignee" in current.item) || current.item.assignee !== member._id.toHexString())
    )
      throw denied();
    if (current.version !== expected) throw changed();
    if (remove) {
      if (
        (kind === "vendors" || kind === "expenses") &&
        (await db.plans.findOne(
          { wedding_id, [kind === "vendors" ? "item.vendorId" : "item.expenseId"]: id },
          { session },
        ))
      )
        throw new Problem(409, "LINKED", "Unlink related expenses or documents before deleting this item.");
      if (current.storage) await detachPdf(db, session, wedding_id, _id, current.storage);
      await db.plans.deleteOne({ ...scope, version: expected }, { session });
      return current.storage;
    }
    const item = planningSchema.parse({ ...current.item, ...patch, kind });
    await validate(db, session, wedding_id, item, _id, current.item);
    await db.plans.updateOne(
      { ...scope, version: expected },
      { $set: { item, updated_at: new Date() }, $inc: { version: 1 } },
      { session },
    );
  });
  if (storage === "gcs") schedulePdfCleanup(wedding_id);
  return { id, version: expected + 1 };
}
