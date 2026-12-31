import "server-only";
import { rsvpByteLimit } from "@/lib/guests";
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

async function readJson(request: Request, limit: number): Promise<unknown> {
  const tooLarge = () => new Problem(413, "LARGE", "Request is too large.");
  if (Number(request.headers.get("content-length")) > limit) throw tooLarge();
  const reader = request.body?.getReader();
  if (!reader) throw new Problem(400, "JSON", "Expected a JSON body.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (size + value.byteLength > limit) {
        void reader.cancel().catch(() => {});
        throw tooLarge();
      }
      chunks.push(value);
      size += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }
  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks, size)));
  } catch {
    throw new Problem(400, "JSON", "Invalid JSON.");
  }
}

export function endpoint<P>(
  handler: (
    user: Identity,
    params: P,
    body: unknown,
    query: URLSearchParams,
    key: string | null,
  ) => Promise<unknown>,
  status = 200,
  limit = 16000,
) {
  return handle<P>(async (request, params, body) => {
    const user = await identity();
    if (!user) throw new Problem(401, "SESSION", "Please sign in again.");
    return handler(
      user,
      params,
      await body(),
      new URL(request.url).searchParams,
      request.headers.get("Idempotency-Key"),
    );
  }, status, limit);
}

// The public RSVP service authorizes its purpose-specific token on every request.
export function rsvpEndpoint<P>(handler: (params: P, body: unknown) => Promise<unknown>) {
  return handle<P>(async (_, params, body) => handler(params, await body()), 200, rsvpByteLimit);
}

export function handle<P>(
  handler: (request: Request, params: P, body: () => Promise<unknown>) => Promise<unknown>,
  status: number,
  limit = 16000,
) {
  return async (request: Request, context: { params: Promise<P> }) => {
    try {
      if (request.method !== "GET" && request.headers.get("origin") !== appOrigin())
        return failure(403, "ORIGIN", "Untrusted request.");
      const body = async () => {
        if (!["PATCH", "POST"].includes(request.method)) return undefined;
        if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
          throw new Problem(415, "JSON", "Expected JSON.");
        return readJson(request, limit);
      };
      const result = await handler(request, await context.params, body);
      if (result instanceof Response) return result;
      return Response.json(result, { status, headers: { "Cache-Control": "no-store" } });
    } catch (error) {
      if (error instanceof Problem)
        return failure(error.status, error.code, error.message, error.invitationId);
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
