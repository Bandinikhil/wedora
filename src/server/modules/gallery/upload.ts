import "server-only";
import { createHash } from "node:crypto";
import { ObjectId } from "mongodb";
import sharp from "sharp";
import { z } from "zod";
import { imageTypes, maxPhotoBytes } from "@/lib/gallery";
import { missing, objectId, Problem } from "@/server/common/errors";
import { workspace } from "@/server/db/workspace";
import { requireStorage } from "@/server/integrations/storage/r2";
import type { ActiveMember } from "../members/service";
import { change, changed, checkEvent, resolveLink, scope } from "./access";
import { copies, folder, scheduleCleanup } from "./storage";

const tooLarge = () => new Problem(413, "SIZE", "Choose a photo up to 15 MB.");
const invalid = () =>
  new Problem(400, "IMAGE", "Choose a valid JPEG, PNG or still WebP up to 50 megapixels.");
async function bytes(request: Request) {
  const size = Number(request.headers.get("content-length"));
  if (size > maxPhotoBytes) throw tooLarge();
  const reader = request.body?.getReader();
  if (!reader) throw invalid();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > maxPhotoBytes) {
        await reader.cancel();
        throw tooLarge();
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  if (!total) throw invalid();
  return Buffer.concat(chunks, total);
}
async function render(original: Buffer, type: string) {
  // Reject other formats (including SVG) before handing the file to a decoder.
  const format = original.subarray(0, 3).equals(Buffer.from([255, 216, 255]))
    ? "jpeg"
    : original.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      ? "png"
      : original.toString("ascii", 0, 4) === "RIFF" && original.toString("ascii", 8, 12) === "WEBP"
        ? "webp"
        : "";
  if (!format || type !== "image/" + format) throw invalid();
  try {
    const image = sharp(original, { limitInputPixels: 50_000_000, failOn: "warning" });
    const meta = await image.metadata();
    if (meta.format !== format || (meta.pages ?? 1) > 1) throw invalid();
    const preview = await image
      .autoOrient()
      .resize(2400, 2400, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 88 })
      .toBuffer();
    const thumbnail = await sharp(preview)
      .resize(640, 640, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();
    return [original, preview, thumbnail];
  } catch {
    throw invalid();
  }
}

export async function upload(request: Request, source: ActiveMember | string) {
  const storage = await requireStorage(true);
  const actor = typeof source === "string" ? (await resolveLink(source, "upload", storage)).link : source;
  const where = scope(actor, storage);
  const { wedding_id } = actor;
  const selected = new URL(request.url).searchParams.get("event");
  if ("kind" in actor && selected) throw missing();
  const event_id = "kind" in actor ? actor.event_id : selected ? objectId(selected) : null;
  const type = request.headers.get("content-type") ?? "";
  if (!imageTypes.some((t) => t === type)) throw invalid();
  const key = z.uuid().parse(request.headers.get("idempotency-key"));
  const owner =
    "role" in actor ? { member_id: actor._id, link_id: null } : { member_id: null, link_id: actor._id };
  const original = await bytes(request);
  const fingerprint = createHash("sha256")
    .update(String(event_id) + type)
    .update(original)
    .digest("hex");
  const db = await workspace();
  const existing = await db.photos.findOne({ ...where, ...owner, key });
  if (existing) {
    if (existing.fingerprint !== fingerprint || !["ready", "review"].includes(existing.state))
      throw changed();
    return { saved: 1 };
  }
  const files = await render(original, type);
  const total = files.reduce((n, b) => n + b.length, 0);
  const _id = new ObjectId();
  await change(
    actor,
    storage,
    async (db, session) => {
      await checkEvent(db, session, wedding_id, event_id);
      if (await db.photos.findOne({ ...where, ...owner, key }, { session })) throw changed();
      const usage = await db.photos
        .aggregate<{ bytes: number }>(
          [{ $match: where }, { $group: { _id: null, bytes: { $sum: "$bytes" } } }],
          { session },
        )
        .next();
      if ((usage?.bytes ?? 0) + total > 1_000_000_000)
        throw new Problem(409, "QUOTA", "This wedding has reached its 1 GB gallery limit.");
      await db.photos.insertOne(
        {
          ...where,
          ...owner,
          _id,
          event_id,
          key,
          fingerprint,
          caption: "",
          state: "staging",
          created_at: new Date(),
          version: 0,
          bytes: total,
          retry_at: new Date(Date.now() + 3600000),
        },
        { session },
      );
    },
    true,
  );
  const staged = { ...where, _id, state: "staging" as const };
  try {
    for (const [i, file] of copies.entries()) {
      if (request.signal.aborted) throw new Problem(400, "CANCELLED", "Upload cancelled.");
      await storage.write(folder(wedding_id, _id) + file, files[i], i ? "image/webp" : type);
    }
    await change(actor, storage, async (db, session) => {
      await checkEvent(db, session, wedding_id, event_id);
      if (request.signal.aborted) throw new Problem(400, "CANCELLED", "Upload cancelled.");
      const saved = await db.photos.updateOne(
        staged,
        { $set: { state: owner.member_id ? "ready" : "review" }, $unset: { retry_at: 1 } },
        { session },
      );
      if (!saved.matchedCount) throw changed();
    });
    return { saved: 1 };
  } catch (error) {
    // Release the retry key only for a failed staging record, never a committed photo.
    await db.photos.updateOne(staged, {
      $set: { state: "deleting", key: String(_id), retry_at: new Date() },
    });
    scheduleCleanup(where, storage);
    throw error;
  }
}
