import "server-only";
import type { ObjectId } from "mongodb";
import { after } from "next/server";
import { workspace } from "@/server/db/workspace";
import type { Storage } from "@/server/integrations/storage/r2";
import type { Scope } from "./access";

export const folder = (wedding: ObjectId, id: ObjectId) => "weddings/" + wedding + "/photos/" + id + "/";
export const copies = ["original", "preview.webp", "thumb.webp"] as const;
export function scheduleCleanup(where: Scope, storage: Storage) {
  if (!storage.writable) return;
  after(async () => {
    const { photos } = await workspace();
    for (let i = 0; i < 20; i++) {
      const job = await photos.findOneAndUpdate(
        { ...where, state: { $in: ["deleting", "staging"] }, retry_at: { $lte: new Date() } },
        { $set: { state: "deleting", retry_at: new Date(Date.now() + 120000) } },
        { sort: { retry_at: 1 } },
      );
      if (!job) return;
      try {
        for (const file of copies) await storage.write(folder(where.wedding_id, job._id) + file);
        await photos.deleteOne({ ...where, _id: job._id, state: "deleting" });
      } catch {
        console.warn("Gallery cleanup will retry on the next visit.");
        return;
      }
    }
  });
}
