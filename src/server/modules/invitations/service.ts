import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { ClientSession } from "mongodb";
import { z } from "zod";
import { joinPath, roleSchema } from "@/lib/wedding";
import { appOrigin, sendVerification, type Identity } from "@/server/auth/service";
import { conflict, missing, objectId, Problem } from "@/server/common/errors";
import { workspace } from "@/server/db/workspace";
import { weddingEmail } from "@/server/integrations/email/templates";
import { checkRecipient, deliver, localDelivery, TestRecipientError } from "@/server/integrations/email/service";
import { authorize, enroll, membership } from "../members/service";

const week = 7 * 86400000;
const sendsPerMinute = 15;
const verificationInterval = 60_000;
const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const unavailable = () =>
  new Problem(410, "UNAVAILABLE", "This invitation is invalid, expired or already used.");
const mailError = () =>
  new Problem(502, "MAIL_FAILED", "Email delivery could not be confirmed. Please retry.");
const wait = () => new Problem(429, "RATE_LIMIT", "Please wait a minute before trying again.");
const inviteInput = z.strictObject({
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  role: roleSchema,
});

export async function parseLink(user: Identity, body: unknown) {
  if (await membership(user)) throw conflict();
  const { url } = z.strictObject({ url: z.string().trim().max(2048) }).parse(body);
  const link = URL.parse(url);
  if (
    !link ||
    link.origin !== appOrigin() ||
    !joinPath.test(link.pathname) ||
    url !== link.origin + link.pathname
  )
    throw new Problem(400, "INVALID_LINK", "Please paste a valid Vivahly invitation link.");
  return { path: link.pathname };
}

export async function issue(user: Identity, id: string, body: unknown, resendId?: string) {
  const { wedding_id, user_id } = await authorize(user, id, true);
  const origin = appOrigin();
  function validateRecipient(email: string) {
    if (localDelivery(origin)) return;
    try {
      checkRecipient(email);
    } catch (error) {
      if (error instanceof TestRecipientError) throw new Problem(400, "TEST_RECIPIENT", error.message);
      throw error;
    }
  }
  const db = await workspace();
  const token = randomBytes(32).toString("base64url");
  const token_hash = hash(token);
  const invitation = await db.client.withSession((session) =>
    session.withTransaction(async () => {
      const now = new Date();
      const cutoff = new Date(now.getTime() - 60000);
      const expires_at = new Date(now.getTime() + week);
      const base = { token_hash, expires_at, updated_at: now, delivery: "processing" as const };
      // Serialize sends on one wedding document. Rejected invitations roll back the slot,
      // while provider failures still count. Keep only the last minute's maximum attempts.
      const reserved = await db.weddings.updateOne(
        {
          _id: wedding_id,
          [`invitation_attempts.${sendsPerMinute - 1}`]: { $not: { $gt: cutoff } },
        },
        { $push: { invitation_attempts: { $each: [now], $position: 0, $slice: sendsPerMinute } } },
        { session },
      );
      if (!reserved.matchedCount) throw wait();
      if (resendId) {
        const filter = { wedding_id, _id: objectId(resendId), status: "pending" as const };
        const row = await db.invitations.findOne(filter, { session });
        if (!row) throw missing();
        validateRecipient(row.email);
        if (row.delivery !== "failed" && row.expires_at > now && row.updated_at > cutoff) throw wait();
        await db.invitations.updateOne(
          filter,
          { $set: base, $unset: { verification_requested_at: "" } },
          { session },
        );
        return row;
      }
      const { email, role } = inviteInput.parse(body);
      validateRecipient(email);
      const profile = await db.users.findOne({ email }, { session });
      if (
        profile &&
        (await db.members.findOne({ wedding_id, user_id: profile._id, status: "active" }, { session }))
      )
        throw new Problem(409, "ACTIVE", "This person is already in your wedding.");
      await db.invitations.updateOne(
        { wedding_id, email, status: "pending", expires_at: { $lte: now } },
        { $set: { status: "expired", updated_at: now } },
        { session },
      );
      const result = await db.invitations.insertOne(
        { ...base, wedding_id, email, role, status: "pending", invited_by: user_id, created_at: now },
        { session },
      );
      return { _id: result.insertedId, email };
    }),
  );
  const filter = { _id: invitation._id, wedding_id, token_hash, status: "pending" as const };
  async function finishDelivery(delivery: "local" | "queued" | "failed", rejected = false) {
    // Never apply a provider result to a link that changed during the network request.
    const result = await db.invitations.updateOne(filter, {
      $set: { delivery, updated_at: new Date(), ...(rejected && { status: "revoked" as const }) },
    });
    if (!result.matchedCount) {
      throw new Problem(
        409,
        "INVITATION_CHANGED",
        "This invitation changed during delivery. Check Family & members for its current status.",
      );
    }
  }
  let delivery: "local" | "queued";
  try {
    delivery = await deliver(origin, invitation.email, weddingEmail("invitation", origin + "/join/" + token));
  } catch (error) {
    await finishDelivery("failed", error instanceof TestRecipientError);
    if (error instanceof TestRecipientError) throw new Problem(400, "TEST_RECIPIENT", error.message);
    throw new Problem(
      502,
      "MAIL_FAILED",
      "Delivery could not be confirmed. Retry here or manage this invitation in Family & members.",
      invitation._id.toHexString(),
    );
  }
  await finishDelivery(delivery);
  const message = delivery === "local"
    ? "Saved to the local outbox. No email was sent."
    : "Invitation queued for " + invitation.email + ". The link expires in 7 days.";
  return { id: invitation._id.toHexString(), message };
}

export async function revoke(user: Identity, id: string, target: string) {
  const { wedding_id } = await authorize(user, id, true);
  const { invitations } = await workspace();
  const result = await invitations.updateOne(
    { wedding_id, _id: objectId(target), status: "pending" },
    { $set: { status: "revoked", updated_at: new Date() } },
  );
  if (!result.matchedCount) throw missing();
  return { message: "Invitation revoked." };
}

// The opaque token is the sole locator before a recipient has a membership.
async function findInvitation(token: string, session?: ClientSession) {
  if (!joinPath.test("/join/" + token)) return null;
  const { invitations } = await workspace();
  return invitations.findOne({ token_hash: hash(token) }, { session });
}
type Invitation = NonNullable<Awaited<ReturnType<typeof findInvitation>>>;
function state(
  user: Identity,
  row: Invitation | null,
): "valid" | "wrong" | "invalid" | "expired" | "verify" | "accepted" | "declined" {
  if (!row || row.status === "revoked") return "invalid";
  if (row.email !== user.email.toLowerCase()) return "wrong";
  if (row.status !== "pending") return row.status;
  if (row.expires_at.getTime() <= Date.now()) return "expired";
  if (!user.emailVerified) return "verify";
  return "valid";
}

export async function review(user: Identity, token: string) {
  const row = await findInvitation(token);
  const status = state(user, row);
  if (!row) return { status: "invalid" as const };
  if (status !== "verify" && status !== "valid") return { status };
  if (await membership(user)) return { status: "conflict" as const };
  if (status === "verify") {
    const requested = row.verification_requested_at;
    return { status, retryAt: requested ? requested.getTime() + verificationInterval : 0, asOf: Date.now() };
  }
  const db = await workspace();
  const wedding = await db.weddings.findOne({
    _id: row.wedding_id,
    created_by: row.invited_by,
    status: "active",
  });
  if (!wedding) return { status: "invalid" as const };
  const inviter = await db.users.findOne({ _id: row.invited_by });
  return {
    status,
    details: {
      name: wedding.name,
      city: wedding.city,
      date: wedding.wedding_date?.toISOString().slice(0, 10) ?? null,
      role: row.role,
      inviter: inviter?.name ?? "The wedding Admin",
    },
  };
}
export type Review = Awaited<ReturnType<typeof review>>;

export async function verify(user: Identity, token: string) {
  const row = await findInvitation(token);
  const status = state(user, row);
  if (!row || (status !== "verify" && status !== "valid")) throw unavailable();
  if (await membership(user)) throw conflict();
  if (status === "valid") return { verified: true };
  const { invitations } = await workspace();
  const filter = { wedding_id: row.wedding_id, token_hash: row.token_hash, status: "pending" as const };
  const now = new Date();
  const result = await invitations.updateOne(
    {
      ...filter,
      expires_at: { $gt: now },
      $or: [
        { verification_requested_at: { $exists: false } },
        { verification_requested_at: { $lte: new Date(now.getTime() - verificationInterval) } },
      ],
    },
    { $set: { verification_requested_at: now } },
  );
  if (!result.matchedCount) throw wait();
  try {
    await sendVerification(user.email, "/join/" + token);
  } catch {
    await invitations.updateOne(
      { ...filter, verification_requested_at: now },
      { $unset: { verification_requested_at: "" } },
    );
    throw mailError();
  }
  return {
    retryAt: now.getTime() + verificationInterval,
    asOf: Date.now(),
    message: localDelivery(appOrigin())
      ? "Verification link saved to the local outbox. No email was sent."
      : "Verification email queued. Check your inbox and spam folder. The link expires in 30 minutes.",
  };
}

export async function respond(user: Identity, token: string, accept: boolean) {
  const db = await workspace();
  return db.client.withSession((session) =>
    session.withTransaction(async () => {
      const row = await findInvitation(token, session);
      const status = state(user, row);
      if (status === "wrong" || status === "verify")
        throw new Problem(403, "EMAIL_REQUIRED", "Verify the invited email to continue.");
      if (!row || status !== "valid") throw unavailable();
      const { wedding_id } = row;
      const profile = await db.users.findOne(
        { _id: objectId(user.id), email: row.email, email_verified: true },
        { session },
      );
      if (!profile) throw unavailable();
      if (accept) {
        if (!(await db.weddings.findOne({ _id: wedding_id, status: "active" }, { session }))) throw missing();
        await enroll(db, session, user, wedding_id, row.role);
      }
      const now = new Date();
      const change = accept
        ? { status: "accepted" as const, accepted_by: profile._id, accepted_at: now }
        : { status: "declined" as const };
      const result = await db.invitations.updateOne(
        { _id: row._id, wedding_id, token_hash: row.token_hash, status: "pending", expires_at: { $gt: now } },
        { $set: { ...change, updated_at: now } },
        { session },
      );
      if (!result.matchedCount) throw unavailable();
      return { message: accept ? "Invitation accepted." : "Invitation declined." };
    }),
  );
}
