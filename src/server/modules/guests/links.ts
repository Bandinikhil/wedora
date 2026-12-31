import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { appOrigin, type Identity } from "@/server/auth/service";
import { missing, objectId, Problem } from "@/server/common/errors";
import { workspace } from "@/server/db/workspace";
import { bySchedule, isCompleted, weddingClock } from "@/lib/wedding";
import { scheduleItem } from "../events/service";
import { changed, editor, transaction } from "./service";
import { submission, version } from "./validation";

export const linkHash = (token: string) =>
  createHash("sha256")
    .update("rsvp:" + token)
    .digest("hex");
const validToken = /^[a-zA-Z0-9_-]{43}$/;

export function invitationUrl(token: string) {
  return appOrigin() + "/rsvp/" + token;
}

function linkFilter(token: string) {
  if (!validToken.test(token)) throw missing();
  return {
    $or: [{ "rsvp.token_hash": linkHash(token) }, { "rsvp.whatsapp_hash": linkHash(token) }],
    "rsvp.expires_at": { $gt: new Date() },
  };
}

export async function manageLink(user: Identity, guest: string, body: unknown) {
  const { wedding_id, write } = await editor(user);
  const _id = objectId(guest);
  const { action, version: expected } = z
    .strictObject({ action: z.enum(["issue", "revoke"]), version })
    .parse(body);
  return write(async (db, session) => {
    const filter = { wedding_id, _id, version: expected };
    const update = {
      $unset: { "shared.invite": "" as const, "shared.pending": "" as const },
      $inc: { version: 1 },
      $set: { updated_at: new Date() },
    };
    if (action === "revoke") {
      const result = await db.guests.updateOne(
        filter,
        { ...update, $unset: { ...update.$unset, rsvp: "" } },
        { session },
      );
      if (!result.matchedCount) throw changed();
      return { message: "RSVP link disabled." };
    }
    const assigned = await db.attendance.distinct("event_id", { wedding_id, guest_id: _id }, { session });
    const event_ids = await db.events.distinct(
      "_id",
      { wedding_id, _id: { $in: assigned }, status: "active" },
      { session },
    );
    if (!event_ids.length) throw new Problem(400, "EVENTS", "Choose at least one celebration first.");
    const token = randomBytes(32).toString("base64url");
    const rsvp = {
      event_ids,
      token_hash: linkHash(token),
      expires_at: new Date(Date.now() + 30 * 86400000),
      attempts: [],
    };
    const result = await db.guests.updateOne(
      filter,
      { ...update, $set: { ...update.$set, rsvp } },
      { session },
    );
    if (!result.matchedCount) throw changed();
    return { url: invitationUrl(token), message: "RSVP link created." };
  });
}

export async function openLink(token: string) {
  if (!validToken.test(token)) return null;
  const db = await workspace();
  return db.client.withSession({ snapshot: true }, async (session) => {
    // Only the purpose-specific digest can locate the party before we know its wedding.
    const guest = await db.guests.findOne(linkFilter(token), {
      session,
      projection: { wedding_id: 1, "rsvp.event_ids": 1, name: 1, version: 1 },
    });
    if (!guest?.rsvp) return null;
    const { wedding_id, _id: guest_id, name: guestName, version } = guest;
    const rows = await db.attendance
      .find(
        { wedding_id, guest_id, event_id: { $in: guest.rsvp.event_ids } },
        { session, projection: { event_id: 1, rsvp_status: 1, attendee_count: 1 } },
      )
      .toArray();
    const wedding = await db.weddings.findOne(
      { _id: wedding_id, status: "active" },
      { session, projection: { couple: 1 } },
    );
    const events = await db.events
      .find(
        { wedding_id, status: "active", _id: { $in: rows.map((r) => r.event_id) } },
        { session, projection: { name: 1, date: 1, time: 1, end_time: 1, "venue.name": 1 } },
      )
      .toArray();
    if (!wedding || !events.length) return null;
    const now = weddingClock();
    const attendance = new Map(rows.map((row) => [row.event_id.toHexString(), row]));
    return {
      guestName,
      bride: wedding.couple.partner1_name,
      groom: wedding.couple.partner2_name,
      version,
      events: events
        .map(scheduleItem)
        .sort(bySchedule)
        .map((event) => {
          const row = attendance.get(event.id)!;
          return {
            eventId: event.id,
            name: event.name,
            date: event.date,
            time: event.time,
            venue: event.venue,
            closed: isCompleted(event, now),
            status: row.rsvp_status,
            attendeeCount: row.attendee_count,
          };
        }),
    };
  });
}

export async function submitLink(token: string, body: unknown) {
  if (!validToken.test(token)) throw missing();
  const { version: expected, replies } = submission.parse(body);
  const ids = replies.map((r) => r.eventId);
  return transaction(async (db, session) => {
    const filter = { ...linkFilter(token), "rsvp.event_ids": { $all: ids.map(objectId) } };
    const guest = await db.guests.findOne(filter, {
      session,
      projection: { wedding_id: 1, version: 1 },
    });
    if (!guest) throw missing();
    const { wedding_id, _id } = guest;
    if (guest.version !== expected)
      throw new Problem(409, "CHANGED", "Replies have changed. Refresh this page to continue.");
    if (
      !(await db.weddings.findOne({ _id: wedding_id, status: "active" }, { session, projection: { _id: 1 } }))
    )
      throw missing();
    const events = await db.events
      .find(
        { wedding_id, status: "active", _id: { $in: ids.map(objectId) } },
        { session, projection: { date: 1, time: 1, end_time: 1, name: 1, "venue.name": 1 } },
      )
      .toArray();
    if (events.length !== ids.length) throw missing();
    const now = new Date();
    const clock = weddingClock(now);
    if (events.some((e) => isCompleted(scheduleItem(e), clock)))
      throw new Problem(
        409,
        "CLOSED",
        "A celebration has ended. Refresh to reply to the remaining celebrations.",
      );
    const result = await db.guests.updateOne(
      {
        wedding_id,
        _id,
        ...filter,
        version: expected,
        "rsvp.attempts.9": { $not: { $gt: new Date(now.getTime() - 60000) } },
      },
      {
        $inc: { version: 1, reply_revision: 1 },
        $set: { updated_at: now },
        $push: { "rsvp.attempts": { $each: [now], $position: 0, $slice: 10 } },
      },
      { session },
    );
    if (!result.matchedCount)
      throw new Problem(429, "RATE_LIMIT", "Please wait a minute before replying again.");
    // Save exactly the submitted replies together. An expired assignment rolls back the entire submission.
    const saved = await db.attendance.bulkWrite(
      replies.map((reply) => ({
        updateOne: {
          filter: { wedding_id, guest_id: _id, event_id: objectId(reply.eventId) },
          update: {
            $set: {
              rsvp_status: reply.status,
              attendee_count: reply.attendeeCount,
              ...(reply.message && { message: reply.message }),
              responded_at: now,
              updated_at: now,
            },
            // Older replies stored a separate breakdown. Only the total is collected now.
            $unset: { adults: "", children: "" },
          },
        },
      })),
      { session },
    );
    if (saved.matchedCount !== replies.length) throw missing();
    return { message: "Thank you for your reply.", version: expected + 1 };
  });
}
