import "server-only";
import { Storage } from "@google-cloud/storage";
import { Binary, type ClientSession, type ObjectId } from "mongodb";
import { after } from "next/server";
import { z } from "zod";
import { fileLimit } from "@/lib/planning";
import { appOrigin } from "@/server/auth/service";
import { Problem, missing } from "@/server/common/errors";
import { workspace, type Store } from "@/server/db/workspace";

const bucket = () =>
  new Storage({ projectId: process.env.GCP_PROJECT_ID || undefined }).bucket(process.env.GCS_BUCKET_NAME!);
const file = (wedding: ObjectId, id: ObjectId) =>
  bucket().file("weddings/" + wedding + "/documents/" + id + ".pdf");
export async function stagePdf(wedding_id: ObjectId, _id: ObjectId, encoded: unknown) {
  const bytes = Buffer.from(z.base64().max(4_000_000).parse(encoded), "base64");
  if (
    bytes.length > fileLimit ||
    !bytes.subarray(0, 5).equals(Buffer.from("%PDF-")) ||
    !bytes.subarray(-1024).includes("%%EOF")
  )
    throw new Problem(400, "PDF", "Choose a PDF up to 3 MB.");
  if (process.env.GCS_BUCKET_NAME) {
    // Record the object before upload so an interrupted request also leaves a cleanup job.
    await (await workspace()).pdfCleanup.insertOne(
      { _id, wedding_id, state: "staged", retry_at: new Date(Date.now() + 60 * 60_000) },
      { writeConcern: { w: "majority" } },
    );
    await file(wedding_id, _id).save(bytes, {
      resumable: false,
      contentType: "application/pdf",
      metadata: { cacheControl: "private, no-store", contentDisposition: "attachment" },
    });
    return { storage: "gcs" } as const;
  }
  if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(appOrigin()).hostname))
    throw new Problem(503, "STORAGE", "Set up private document storage before adding a PDF.");
  return { storage: "local", bytes: new Binary(bytes) } as const;
}

export async function attachPdf(
  db: Store,
  session: ClientSession,
  wedding_id: ObjectId,
  _id: ObjectId,
  pdf: Awaited<ReturnType<typeof stagePdf>>,
) {
  if (pdf.storage === "local") {
    await db.localPdfs.insertOne({ wedding_id, _id, bytes: pdf.bytes }, { session });
    return;
  }
  // Only one of attachment and cleanup can claim this marker. A committed
  // document has no marker, even if MongoDB's commit acknowledgement was lost.
  const claimed = await db.pdfCleanup.deleteOne({ wedding_id, _id, state: "staged" }, { session });
  if (!claimed.deletedCount) throw new Problem(409, "UPLOAD_EXPIRED", "Please upload the PDF again.");
}

export async function detachPdf(
  db: Store,
  session: ClientSession,
  wedding_id: ObjectId,
  _id: ObjectId,
  storage: "local" | "gcs",
) {
  if (storage === "local") await db.localPdfs.deleteOne({ wedding_id, _id }, { session });
  else await db.pdfCleanup.insertOne({ wedding_id, _id, state: "deleting", retry_at: new Date() }, { session });
}

// The queue survives interrupted callbacks. Each visit drains a bounded batch
// for this wedding, with a lease to avoid concurrent attempts on the same PDF.
export function schedulePdfCleanup(wedding_id: ObjectId, failedUpload?: ObjectId) {
  if (!process.env.GCS_BUCKET_NAME) return;
  after(async () => {
    const { pdfCleanup } = await workspace();
    if (failedUpload) {
      await pdfCleanup.updateOne(
        { wedding_id, _id: failedUpload, state: "staged" },
        { $set: { retry_at: new Date() } },
      );
    }
    for (let i = 0; i < 5; i++) {
      const job = await pdfCleanup.findOneAndUpdate(
        { wedding_id, retry_at: { $lte: new Date() } },
        { $set: { state: "deleting", retry_at: new Date(Date.now() + 60_000) } },
        { sort: { retry_at: 1 }, writeConcern: { w: "majority" } },
      );
      if (!job) return;
      try {
        await file(wedding_id, job._id).delete({ ignoreNotFound: true });
        await pdfCleanup.deleteOne({ wedding_id, _id: job._id, state: "deleting" });
      } catch {
        console.warn("PDF cleanup failed. The queued deletion will be retried.");
      }
    }
  });
}
export async function downloadPdf(wedding_id: ObjectId, _id: ObjectId) {
  const db = await workspace();
  const row = await db.plans.findOne({ wedding_id, _id, "item.kind": "documents" });
  if (!row?.storage || row.item.kind !== "documents") throw missing();
  const name =
    row.item.name
      .replace(/[^a-zA-Z0-9_-]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 80) || "document";
  const disposition = 'attachment; filename="' + name + '.pdf"';
  if (row.storage === "gcs") {
    const [url] = await file(wedding_id, _id).getSignedUrl({
      version: "v4",
      action: "read",
      expires: Date.now() + 120000,
      responseDisposition: disposition,
    });
    return new Response(null, {
      status: 302,
      headers: { Location: url, "Cache-Control": "private, no-store" },
    });
  }
  const pdf = await db.localPdfs.findOne({ wedding_id, _id });
  if (!pdf) throw missing();
  return new Response(new Uint8Array(pdf.bytes.buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Cache-Control": "private, no-store",
      "Content-Disposition": disposition,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
