import "server-only";

import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { APIError, createAuthMiddleware, isAPIError } from "better-auth/api";
import { deleteSessionCookie, getSessionCookie } from "better-auth/cookies";
import { betterAuth } from "better-auth/minimal";
import { type Collection, MongoClient, MongoServerError } from "mongodb";
import { deliver } from "@/server/integrations/email/service";
import { headers } from "next/headers";

class AuthConfigurationError extends Error {}

export function appOrigin() {
  const value =
    process.env.APP_URL || (process.env.NODE_ENV === "development" ? "http://localhost:3000" : "");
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
    throw new APIError("BAD_REQUEST", {
      code: "INVALID_NAME",
      message: "Enter a name of up to 100 characters.",
    });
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

async function ensureAuthIndex(
  collection: Collection,
  field: "email" | "expiresAt",
  options: { unique: true } | { expireAfterSeconds: 0 },
) {
  const key = { [field]: 1 };
  try {
    await collection.createIndex(key, options);
  } catch (error) {
    if (!(error instanceof MongoServerError) || error.code !== 85) throw error;

    // IndexOptionsConflict also occurs for an equivalent index with a custom name.
    // Retry with that name so MongoDB still enforces the full index specification.
    const existing = (await collection.indexes()).find(
      (index) =>
        index.key[field] === 1 &&
        Object.keys(index.key).length === 1 &&
        index.name !== `${field}_1` &&
        ("unique" in options ? index.unique === true : index.expireAfterSeconds === 0),
    );
    if (!existing?.name) throw error;
    await collection.createIndex(key, { ...options, name: existing.name });
  }
}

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
    await ensureAuthIndex(db.collection("sessions"), "expiresAt", { expireAfterSeconds: 0 });
    await ensureAuthIndex(db.collection("users"), "email", { unique: true });
    const auth = betterAuth({
      baseURL,
      basePath: "/api/v1/auth",
      secret: AUTH_SECRET,
      database: mongodbAdapter(db, { client, usePlural: true }),
      emailAndPassword: { enabled: true, minPasswordLength: 12, autoSignIn: false },
      disabledPaths: ["/send-verification-email"],
      emailVerification: {
        sendOnSignUp: false,
        expiresIn: 1800,
        async sendVerificationEmail({ user, url }) {
          await deliver(
            baseURL,
            user.email,
            "Verify your Wedora email",
            "Verify your email to review your invitation. Open this link within 30 minutes:\n" +
              url +
              "\nIf you did not request this email, ignore it.",
          );
        },
      },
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
    return { auth, db, client };
  } catch (error) {
    await client.close();
    throw error;
  }
}

// Share a single in-flight connection and pool. Never reuse a failed initialization.
const authGlobal = globalThis as typeof globalThis & {
  wedoraAuthReady?: ReturnType<typeof createAuth>;
};

function getConnection() {
  return (authGlobal.wedoraAuthReady ??= createAuth().catch((error: unknown) => {
    delete authGlobal.wedoraAuthReady;
    const reason =
      error instanceof AuthConfigurationError
        ? error.message
        : error instanceof MongoServerError
          ? `${error.name} (${error.codeName ?? "unknown"}, code ${error.code})`
          : error instanceof Error
            ? error.name
            : "unknown error";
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

export async function getDatabase() {
  const { db, client } = await getConnection();
  return { db, client };
}

async function getAuth() {
  return (await getConnection()).auth;
}

export async function sendVerification(email: string, callbackURL: string) {
  const auth = await getAuth();
  await auth.api.sendVerificationEmail({ headers: await headers(), body: { email, callbackURL } });
}

export async function identity() {
  const requestHeaders = await headers();
  if (!getSessionCookie(requestHeaders)) return null;
  const auth = await getAuth();
  const session = await auth.api.getSession({ headers: requestHeaders, query: { disableRefresh: true } });
  if (!session) return null;
  const { id, name, email, emailVerified } = session.user;
  return { id, name, email, emailVerified };
}
export type Identity = NonNullable<Awaited<ReturnType<typeof identity>>>;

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
