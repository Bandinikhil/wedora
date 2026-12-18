import "server-only";

import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { APIError, createAuthMiddleware, isAPIError } from "better-auth/api";
import { deleteSessionCookie, getSessionCookie } from "better-auth/cookies";
import { betterAuth } from "better-auth/minimal";
import { MongoClient } from "mongodb";
import { headers } from "next/headers";

class AuthConfigurationError extends Error {}

function appOrigin() {
  const value = process.env.APP_URL || (process.env.NODE_ENV === "development" ? "http://localhost:3000" : "");
  const url = URL.parse(value);
  if (!url || url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
    throw new AuthConfigurationError("Set APP_URL to the public site origin.");
  }

  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.protocol !== "https:" && !(url.protocol === "http:" && loopback)) {
    throw new AuthConfigurationError("APP_URL must use HTTPS outside local development.");
  }
  return url.origin;
}

function validatedName(value: unknown) {
  const name = typeof value === "string" ? value.trim() : "";
  if (!name || name.length > 100) {
    throw new APIError("BAD_REQUEST", { code: "INVALID_NAME", message: "Enter a name of up to 100 characters." });
  }
  return name;
}

const beforeAuth = createAuthMiddleware(async (ctx) => {
  // Validate before the duplicate-email check so invalid input behaves identically for every email.
  if (ctx.path === "/sign-up/email" || (ctx.path === "/update-user" && ctx.body?.name !== undefined)) {
    return { context: { body: { ...ctx.body, name: validatedName(ctx.body?.name) } } };
  }

  if (ctx.path === "/sign-out") {
    // Better Auth's default logout swallows deletion errors. Keep the signed cookie
    // until revocation succeeds so the same browser can retry after an outage.
    const token = await ctx.getSignedCookie(ctx.context.authCookies.sessionToken.name, ctx.context.secret);
    if (token) {
      try {
        await ctx.context.internalAdapter.deleteSession(token);
      } catch {
        throw new APIError("SERVICE_UNAVAILABLE", {
          code: "SIGN_OUT_UNAVAILABLE",
          message: "Could not revoke the session. Please retry.",
        });
      }
    }
    deleteSessionCookie(ctx);
    return ctx.json({ success: true });
  }
});

async function createAuth() {
  const { MONGODB_URI, MONGODB_DB_NAME, AUTH_SECRET } = process.env;
  if (!MONGODB_URI || !MONGODB_DB_NAME || !AUTH_SECRET) {
    throw new AuthConfigurationError("Set MONGODB_URI, MONGODB_DB_NAME and AUTH_SECRET to enable sign-in.");
  }
  const baseURL = appOrigin();
  const client = new MongoClient(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  try {
    await client.connect();
    const db = client.db(MONGODB_DB_NAME);
    await db.collection("sessions").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });

    const auth = betterAuth({
      baseURL,
      basePath: "/api/v1/auth",
      secret: AUTH_SECRET,
      database: mongodbAdapter(db, { client, usePlural: true }),
      emailAndPassword: { enabled: true, minPasswordLength: 12, autoSignIn: false },
      user: {
        fields: {
          emailVerified: "email_verified",
          image: "avatar_url",
          createdAt: "created_at",
          updatedAt: "updated_at",
        },
      },
      hooks: {
        before: beforeAuth,
        after: createAuthMiddleware(async (ctx) => {
          // Real and synthetic users have different IDs. Return neither to the caller.
          if (ctx.path === "/sign-up/email" && !isAPIError(ctx.context.returned)) {
            return ctx.json({ success: true });
          }
        }),
      },
    });
    await auth.$context;
    return auth;
  } catch (error) {
    await client.close();
    throw error;
  }
}

// Share a single in-flight connection and pool. Never reuse a failed initialization.
const authGlobal = globalThis as typeof globalThis & {
  wedoraAuthReady?: ReturnType<typeof createAuth>;
};

function getAuth() {
  return (authGlobal.wedoraAuthReady ??= createAuth().catch((error: unknown) => {
    delete authGlobal.wedoraAuthReady;
    const reason = error instanceof AuthConfigurationError
      ? error.message
      : error instanceof Error ? error.name : "unknown error";
    console.error("Wedora auth initialization failed", reason);
    throw error;
  }));
}

export async function handleAuthRequest(request: Request) {
  const auth = await getAuth().catch(() => null);
  if (!auth) {
    return Response.json(
      { code: "AUTH_UNAVAILABLE", message: "Authentication is temporarily unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
  return auth.handler(request);
}

// Optional personalization only. Private routes must require a verified session.
export async function getPublicSession() {
  const requestHeaders = await headers();
  const anonymous = { user: null, unavailable: false };
  const unavailable = { user: null, unavailable: true };
  if (!getSessionCookie(requestHeaders)) return anonymous;
  const auth = await getAuth().catch(() => null);
  if (!auth) return unavailable;

  try {
    const session = await auth.api.getSession({
      headers: requestHeaders,
      query: { disableRefresh: true },
    });
    if (!session) return anonymous;
    const { name, email } = session.user;
    return { user: { name, email }, unavailable: false };
  } catch (error) {
    if (isAPIError(error) && error.statusCode >= 500) return unavailable;
    throw error;
  }
}
