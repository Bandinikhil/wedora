import "server-only";
import { MongoServerError } from "mongodb";
import { ZodError } from "zod";
import { appOrigin, identity, type Identity } from "@/server/auth/service";
import { Problem } from "./errors";

function failure(status: number, code: string, message: string, invitationId?: string) {
  return Response.json(
    { error: { code, message, invitationId } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

async function readJson(request: Request): Promise<unknown> {
  const limit = 16000;
  const tooLarge = () => new Problem(413, "LARGE", "Request is too large.");
  if (Number(request.headers.get("content-length")) > limit) throw tooLarge();
  const reader = request.body?.getReader();
  if (!reader) throw new Problem(400, "JSON", "Expected a JSON body.");
  const bytes = new Uint8Array(limit);
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (size + value.byteLength > limit) {
        void reader.cancel().catch(() => {});
        throw tooLarge();
      }
      bytes.set(value, size);
      size += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }
  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, size)));
  } catch {
    throw new Problem(400, "JSON", "Invalid JSON.");
  }
}

export function endpoint<P>(
  handler: (user: Identity, params: P, body: unknown) => Promise<unknown>,
  status = 200,
) {
  return async (request: Request, context: { params: Promise<P> }) => {
    try {
      if (request.method !== "GET" && request.headers.get("origin") !== appOrigin())
        return failure(403, "ORIGIN", "Untrusted request.");
      const user = await identity();
      if (!user) return failure(401, "SESSION", "Please sign in again.");
      let body: unknown;
      if (["PATCH", "POST"].includes(request.method)) {
        if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
          return failure(415, "JSON", "Expected JSON.");
        body = await readJson(request);
      }
      const result = await handler(user, await context.params, body);
      return Response.json(result, { status, headers: { "Cache-Control": "no-store" } });
    } catch (error) {
      if (error instanceof Problem) return failure(error.status, error.code, error.message, error.invitationId);
      if (error instanceof ZodError) return failure(400, "VALIDATION", error.issues[0].message);
      if (error instanceof MongoServerError && error.code === 11000) {
        if (error.keyPattern?.user_id)
          return failure(409, "MEMBERSHIP_EXISTS", "This account already belongs to a wedding.");
        const message = error.keyPattern?.email
          ? "An invitation is already pending for this email."
          : "A celebration with this name already exists.";
        return failure(409, "DUPLICATE", message);
      }
      console.error("Workspace request failed", error instanceof Error ? error.name : "unknown");
      return failure(503, "UNAVAILABLE", "We couldn’t complete this request. Please try again.");
    }
  };
}
