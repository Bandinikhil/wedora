import "server-only";
import { randomBytes } from "node:crypto";
import { type ObjectId, type Filter } from "mongodb";
import { z } from "zod";
import type { PhotoPage } from "@/lib/gallery";
import { missing, objectId, Problem } from "@/server/common/errors";
import { workspace } from "@/server/db/workspace";
import { galleryStorage, requireStorage, type Storage } from "@/server/integrations/storage/r2";
import type { ActiveMember } from "../members/service";
import { readCelebrations } from "../events/service";
import {
  change,
  changed,
  checkEvent,
  denied,
  digest,
  linkDetails,
  resolveLink,
  scope,
  token,
  type Link,
} from "./access";
import type { PhotoRecord } from "./records";
import { folder, scheduleCleanup } from "./storage";

const review = (m: ActiveMember) => m.role !== "member";
const editable = (m: ActiveMember, p: PhotoRecord) => review(m) || !!p.member_id?.equals(m._id);
function visible(actor: ActiveMember | Link, storage: Storage, pending = false): Filter<PhotoRecord> {
  const where = scope(actor, storage);
  if ("role" in actor) {
    if (pending && !review(actor)) throw missing();
    return { ...where, state: pending ? "review" : "ready" };
  }
  if (actor.kind !== "view") throw missing();
  return {
    ...where,
    state: "ready",
    _id: { $in: actor.photos },
    ...(actor.event_id && { event_id: actor.event_id }),
  };
}
export async function image(actor: ActiveMember | Link, storage: Storage, id: string, size: string | null) {
  const query = visible(actor, storage);
  if ("role" in actor && review(actor)) query.state = { $in: ["review", "ready"] };
  const row = await (await workspace()).photos.findOne({ $and: [query, { _id: objectId(id) }] });
  if (!row) throw missing();
  return storage.view(folder(row.wedding_id, row._id) + (size === "preview" ? "preview.webp" : "thumb.webp"));
}
export async function listPhotos(
  actor: ActiveMember | Link,
  storage: Storage,
  album = "",
  cursor = "",
): Promise<PhotoPage> {
  const db = await workspace();
  const query = visible(actor, storage, album === "review");
  if ("role" in actor && album && album !== "review")
    query.event_id = album === "unassigned" ? null : objectId(album);
  const rows = await db.photos
    .find(cursor ? { $and: [query, { _id: { $lt: objectId(cursor) } }] } : query)
    .sort({ _id: -1 })
    .limit(25)
    .toArray();
  const page = rows.slice(0, 24);
  const member = "role" in actor ? actor : null;
  return {
    next: rows.length > 24 ? String(page[23]._id) : null,
    photos: page.map((p) => ({
      id: String(p._id),
      caption: p.caption,
      eventId: member ? (p.event_id?.toString() ?? "") : "",
      version: member ? p.version : 0,
      guest: !!member && !p.member_id,
      editable: !!member && storage.writable && editable(member, p),
    })),
  };
}
export async function gallery(member: ActiveMember, filter: string) {
  const storage = await galleryStorage();
  if (!storage) return null;
  const db = await workspace();
  const where = scope(member, storage);
  scheduleCleanup(where, storage);
  const [current, archived, groups, pending, links] = await Promise.all([
    readCelebrations(member),
    readCelebrations(member, "archived"),
    db.photos
      .aggregate<{ _id: ObjectId | null; count: number }>([
        { $match: { ...where, state: "ready" } },
        { $group: { _id: "$event_id", count: { $sum: 1 } } },
      ])
      .toArray(),
    review(member) ? db.photos.countDocuments({ ...where, state: "review" }) : 0,
    member.role === "admin" && storage.writable
      ? db.galleryLinks
          .find({ ...where, expires_at: { $gt: new Date() } })
          .sort({ _id: -1 })
          .toArray()
      : [],
  ]);
  const albums = [
    ...current.map(({ id, name }) => ({ id, name, archived: false })),
    ...archived.map(({ id, name }) => ({ id, name, archived: true })),
  ];
  const active =
    filter === "unassigned" || (filter === "review" && review(member)) || albums.some((a) => a.id === filter)
      ? filter
      : "";
  const counts: Record<string, number> = { "": 0, review: pending };
  for (const g of groups) {
    counts[g._id?.toString() ?? "unassigned"] = g.count;
    counts[""] += g.count;
  }
  return {
    active,
    albums,
    counts,
    links: links.map(linkDetails),
    writable: storage.writable,
    initial: await listPhotos(member, storage, active),
  };
}

const id = z
  .string()
  .regex(/^[a-f0-9]{24}$/)
  .transform(objectId);
const eventId = z.union([id, z.literal("").transform(() => null)]);
const ids = z.array(id).min(1).max(100);
const version = z.int().nonnegative();
const changes = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("edit"), id, version, caption: z.string().trim().max(200), eventId }),
  z.strictObject({ action: z.literal("delete"), id, version }),
  z.strictObject({ action: z.enum(["approve", "reject"]), ids }),
  z.strictObject({
    action: z.literal("create"),
    kind: z.enum(["view", "upload"]),
    eventId,
    ids: z.array(id).max(100),
  }),
  z.strictObject({ action: z.enum(["rotate", "revoke"]), id }),
  z.strictObject({ action: z.literal("unshare"), id, photo: id }),
]);
export async function mutate(member: ActiveMember, input: unknown) {
  const storage = await requireStorage(true);
  const op = changes.parse(input);
  const where = scope(member, storage);
  const { wedding_id } = member;
  await change(member, storage, async (db, session) => {
    if (op.action === "edit" || op.action === "delete") {
      const filter = { ...where, _id: op.id, state: "ready" as const };
      const row = await db.photos.findOne(filter, { session });
      if (!row) throw missing();
      if (!editable(member, row)) throw denied();
      if (row.version !== op.version) throw changed();
      if (op.action === "edit") {
        if (String(row.event_id) !== String(op.eventId))
          await checkEvent(db, session, wedding_id, op.eventId);
        await db.photos.updateOne(
          filter,
          { $set: { caption: op.caption, event_id: op.eventId }, $inc: { version: 1 } },
          { session },
        );
        if (String(row.event_id) !== String(op.eventId))
          await db.galleryLinks.updateMany(
            { ...where, kind: "view", event_id: { $ne: null }, photos: op.id },
            { $pull: { photos: op.id } },
            { session },
          );
      } else {
        await db.photos.updateOne(filter, { $set: { state: "deleting", retry_at: new Date() } }, { session });
        await db.galleryLinks.updateMany(
          { ...where, photos: op.id },
          { $pull: { photos: op.id } },
          { session },
        );
      }
      return;
    }
    if (op.action === "approve" || op.action === "reject") {
      if (!review(member)) throw denied();
      const result = await db.photos.updateMany(
        { ...where, state: "review", _id: { $in: op.ids } },
        {
          $set: op.action === "approve" ? { state: "ready" } : { state: "deleting", retry_at: new Date() },
          $inc: { version: 1 },
        },
        { session },
      );
      if (result.modifiedCount !== op.ids.length) throw changed();
      return;
    }
    if (member.role !== "admin") throw denied();
    const nonce = randomBytes(24).toString("hex");
    const expires_at = new Date(Date.now() + 7 * 86400000);
    if (op.action === "create") {
      await checkEvent(db, session, wedding_id, op.eventId);
      if (op.kind === "view") {
        const count = await db.photos.countDocuments(
          { ...where, state: "ready", _id: { $in: op.ids }, ...(op.eventId && { event_id: op.eventId }) },
          { session },
        );
        if (!count || count !== op.ids.length) throw changed();
      } else if (op.ids.length) throw missing();
      if (
        (await db.galleryLinks.countDocuments({ ...where, expires_at: { $gt: new Date() } }, { session })) >=
        20
      )
        throw new Problem(409, "LIMIT", "Revoke an old link before adding another.");
      await db.galleryLinks.insertOne(
        {
          ...where,
          kind: op.kind,
          photos: op.ids,
          event_id: op.eventId,
          nonce,
          digest: digest(op.kind, token(op.kind, nonce)),
          expires_at,
          attempts: [],
        },
        { session },
      );
      return;
    }
    if (!("id" in op)) throw missing();
    const filter = { ...where, _id: op.id, expires_at: { $gt: new Date() } };
    const link = await db.galleryLinks.findOne(filter, { session });
    if (!link) throw missing();
    if (op.action === "revoke") await db.galleryLinks.deleteOne(filter, { session });
    if (op.action === "rotate") {
      await checkEvent(db, session, wedding_id, link.event_id);
      await db.galleryLinks.updateOne(
        filter,
        { $set: { nonce, digest: digest(link.kind, token(link.kind, nonce)), expires_at } },
        { session },
      );
    }
    if (op.action === "unshare") {
      if (link.kind !== "view" || !link.photos.some((p) => p.equals(op.photo))) throw missing();
      await db.galleryLinks.updateOne(filter, { $pull: { photos: op.photo } }, { session });
    }
  });
  if (op.action === "delete" || op.action === "reject") scheduleCleanup(where, storage);
  return { message: "Gallery updated." };
}
export async function guestPage(value: string, kind: Link["kind"]) {
  try {
    const storage = await requireStorage(kind === "upload");
    const { link, name, event } = await resolveLink(value, kind, storage);
    return { name, event, initial: kind === "view" ? await listPhotos(link, storage) : null };
  } catch (error) {
    if (error instanceof Problem && [403, 404].includes(error.status)) return null;
    throw error;
  }
}
