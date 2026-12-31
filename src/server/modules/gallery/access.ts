import "server-only";
import { createHash, createHmac } from "node:crypto";
import type { ClientSession, ObjectId, WithId } from "mongodb";
import { appOrigin } from "@/server/auth/service";
import { missing, Problem } from "@/server/common/errors";
import { workspace, type Store } from "@/server/db/workspace";
import type { Storage } from "@/server/integrations/storage/r2";
import type { ActiveMember } from "../members/service";
import type { GalleryLink } from "./records";

export type Link = WithId<GalleryLink>;
export type Scope = { wedding_id: ObjectId; bucket: string };
export const scope = (actor: ActiveMember | Link, storage: Storage): Scope => ({
  wedding_id: actor.wedding_id,
  bucket: storage.bucket,
});
export const changed = () => new Problem(409, "CHANGED", "The gallery changed. Refresh and try again.");
export const denied = () => new Problem(403, "FORBIDDEN", "You don’t have permission to change this photo.");
export const digest = (kind: Link["kind"], value: string) =>
  createHash("sha256")
    .update("gallery:" + kind + ":" + value)
    .digest("hex");
export const token = (kind: Link["kind"], nonce: string) =>
  createHmac("sha256", process.env.AUTH_SECRET!)
    .update("vivahly:gallery:" + kind + ":" + nonce)
    .digest("base64url");
export function linkDetails(link: Link) {
  const { kind, nonce } = link;
  return {
    id: String(link._id),
    kind,
    url: appOrigin() + (kind === "view" ? "/gallery/" : "/photo-upload/") + token(kind, nonce),
    eventId: link.event_id?.toString() ?? "",
    ids: link.photos.map(String),
    expires: link.expires_at.toISOString(),
  };
}
export async function resolveLink(value: string, kind: Link["kind"], storage: Storage) {
  if (!/^[\w-]{43}$/.test(value)) throw missing();
  const db = await workspace();
  const link = await db.galleryLinks.findOne({
    kind,
    digest: digest(kind, value),
    bucket: storage.bucket,
    expires_at: { $gt: new Date() },
  });
  if (!link) throw missing();
  const { wedding_id, event_id } = link;
  const [wedding, event] = await Promise.all([
    db.weddings.findOne({ _id: wedding_id, status: "active" }, { projection: { name: 1 } }),
    event_id &&
      db.events.findOne({ wedding_id, _id: event_id, status: "active" }, { projection: { name: 1 } }),
  ]);
  if (!wedding || (event_id && !event)) throw missing();
  return { link, name: wedding.name, event: event?.name ?? "" };
}

// Lock the membership (or still-valid upload link) and wedding on every commit.
// Rechecking after the R2 writes handles role changes and revoked links in flight.
export async function change<T>(
  actor: ActiveMember | Link,
  storage: Storage,
  work: (db: Store, session: ClientSession) => Promise<T>,
  attempt = false,
) {
  const db = await workspace();
  const { _id, wedding_id } = actor;
  return db.client.withSession((session) =>
    session.withTransaction(async () => {
      if ("role" in actor) {
        const row = await db.members.updateOne(
          { _id, wedding_id, user_id: actor.user_id, role: actor.role, status: "active" },
          { $inc: { gallery_revision: 1 } },
          { session },
        );
        if (!row.matchedCount) throw denied();
      } else {
        const now = new Date();
        const row = await db.galleryLinks.findOne(
          { _id, ...scope(actor, storage), digest: actor.digest, kind: "upload", expires_at: { $gt: now } },
          { session },
        );
        if (!row) throw missing();
        const attempts = row.attempts.filter((t) => now.getTime() - t.getTime() < 60000);
        if (attempt && attempts.length >= 40)
          throw new Problem(429, "LIMIT", "Please wait a minute before uploading more photos.");
        if (attempt) attempts.push(now);
        await db.galleryLinks.updateOne({ _id, wedding_id }, { $set: { attempts } }, { session });
      }
      const lock = await db.weddings.updateOne(
        { _id: wedding_id, status: "active" },
        { $inc: { gallery_revision: 1 } },
        { session },
      );
      if (!lock.matchedCount) throw missing();
      return work(db, session);
    }),
  );
}
export async function checkEvent(
  db: Store,
  session: ClientSession,
  wedding_id: ObjectId,
  id: ObjectId | null,
) {
  if (!id) return;
  const result = await db.events.updateOne(
    { wedding_id, _id: id, status: "active" },
    { $inc: { gallery_revision: 1 } },
    { session },
  );
  if (!result.matchedCount) throw new Problem(400, "EVENT", "Choose an active celebration in this wedding.");
}
