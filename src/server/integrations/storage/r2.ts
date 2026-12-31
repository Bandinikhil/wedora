import "server-only";
import { AwsClient } from "aws4fetch";
import { headers } from "next/headers";
import { appOrigin } from "@/server/auth/service";
import { Problem } from "@/server/common/errors";

export async function galleryStorage() {
  const {
    R2_GALLERY_ENABLED,
    R2_ACCOUNT_ID: account,
    R2_BUCKET_NAME: bucket,
    R2_ACCESS_KEY_ID: accessKeyId,
    R2_SECRET_ACCESS_KEY: secretAccessKey,
  } = process.env;
  if (
    R2_GALLERY_ENABLED !== "true" ||
    !account ||
    !accessKeyId ||
    !secretAccessKey ||
    !bucket ||
    !/^[a-f0-9]{32}$/.test(account)
  )
    return null;
  const origin = new URL(appOrigin());
  const h = await headers();
  const local =
    ["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname) &&
    !process.env.VERCEL &&
    h.get("host") === origin.host &&
    (!h.has("x-forwarded-host") || h.get("x-forwarded-host") === origin.host);
  // The test server uses a loopback object store and disposable credentials only.
  const port = process.env.GALLERY_EMULATOR_PORT;
  const mock =
    local &&
    bucket === "gallery-test" &&
    port &&
    /^\d{1,5}$/.test(port) &&
    accessKeyId === "test" &&
    secretAccessKey === "test";
  const writable =
    !!mock || (local && process.env.NODE_ENV === "development" && bucket === "wedora-gallery-dev");
  if (!writable && bucket !== "wedora-gallery-prod") return null;
  const base =
    (mock ? "http://127.0.0.1:" + port : "https://" + account + ".r2.cloudflarestorage.com") +
    "/" +
    bucket +
    "/";
  const client = new AwsClient({ accessKeyId, secretAccessKey, region: "auto", service: "s3", retries: 1 });
  async function write(path: string, body?: Buffer, type?: string) {
    if (!writable) throw offline();
    const result = await client.fetch(base + path, {
      method: body ? "PUT" : "DELETE",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(30000),
      ...(body && {
        body: new Uint8Array(body),
        headers: { "Content-Type": type!, "Cache-Control": "private, no-store" },
      }),
    });
    if (!result.ok && (body || result.status !== 404))
      throw new Problem(502, "R2", "Photo storage is unavailable. Please try again.");
  }
  return {
    bucket,
    writable,
    write,
    async view(path: string) {
      const signed = await client.sign(base + path + "?X-Amz-Expires=120", { aws: { signQuery: true } });
      return new Response(null, {
        status: 302,
        headers: {
          Location: signed.url,
          "Cache-Control": "private, no-store",
          "Referrer-Policy": "no-referrer",
        },
      });
    },
  };
}
export const offline = () => new Problem(403, "GALLERY_OFF", "Photo uploads are unavailable here.");
export type Storage = NonNullable<Awaited<ReturnType<typeof galleryStorage>>>;
export async function requireStorage(write = false) {
  const storage = await galleryStorage();
  if (!storage || (write && !storage.writable)) throw offline();
  return storage;
}
