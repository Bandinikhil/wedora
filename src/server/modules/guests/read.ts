import "server-only";
import type { Guest, Reply } from "@/lib/guests";
import { bySchedule, type ScheduleItem } from "@/lib/wedding";
import type { Identity } from "@/server/auth/service";
import { missing, objectId } from "@/server/common/errors";
import { workspace } from "@/server/db/workspace";
import { authorize, type ActiveMember } from "../members/service";
import { readCelebrations } from "../events/service";

export async function readGuests(member: ActiveMember, eventId?: string) {
  const { wedding_id } = member;
  const db = await workspace();
  const events = (await readCelebrations(member)).sort(bySchedule);
  if (eventId && !events.some((e) => e.id === eventId)) throw missing();
  const eventIds = eventId ? [objectId(eventId)] : events.map((e) => objectId(e.id));
  // The guest version and the replies it protects must come from the same snapshot.
  const { rows, records } = await db.client.withSession({ snapshot: true }, async (session) => {
    const rows = await db.attendance.find({ wedding_id, event_id: { $in: eventIds } }, { session }).toArray();
    const records = await db.guests
      .find(
        { wedding_id, ...(eventId && { _id: { $in: rows.map((r) => r.guest_id) } }) },
        {
          session,
          projection: {
            "rsvp.preparation": 0,
            "rsvp.whatsapp_hash": 0,
            "rsvp.token_hash": 0,
            "rsvp.attempts": 0,
            "rsvp.event_ids": 0,
          },
        },
      )
      .sort({ name: 1, _id: 1 })
      .toArray();
    return { rows, records };
  });
  const attendance = new Map<string, Reply[]>();
  for (const row of rows) {
    const key = row.guest_id.toHexString();
    const group = attendance.get(key) ?? [];
    group.push({
      eventId: row.event_id.toHexString(),
      status: row.rsvp_status,
      attendeeCount: row.attendee_count,
      message: row.message,
    });
    attendance.set(key, group);
  }
  const guests: Guest[] = records.map((g) => ({
    id: g._id.toHexString(),
    name: g.name,
    phone: g.phone,
    email: g.email,
    side: g.side,
    group: g.group,
    relationship: g.relationship,
    notes: g.notes,
    version: g.version,
    attendance: attendance.get(g._id.toHexString()) ?? [],
    shared: g.shared,
    linkExpires: g.rsvp && g.rsvp.expires_at > new Date() ? g.rsvp.expires_at.toISOString() : null,
  }));
  return { guests, events };
}

export async function listGuests(user: Identity, scope: { wedding?: string; event?: string }, q = "") {
  const { guests } = await readGuests(await authorize(user, scope.wedding), scope.event);
  const term = q.slice(0, 254).trim().toLowerCase();
  return term
    ? guests.filter((g) =>
        [g.name, g.email, g.phone, g.group, g.relationship].some((v) => v.toLowerCase().includes(term)),
      )
    : guests;
}

export async function readSummary({ wedding_id }: ActiveMember, events: ScheduleItem[]) {
  const db = await workspace();
  type Counts = {
    households: { invited: number; complete: number; partial: number }[];
    totals: { _id: string; pending: number; accepted: number; declined: number; attending: number }[];
  };
  // Count a household once across all active celebrations, from the same rows as event totals.
  const [parties, result] = await Promise.all([
    db.guests.countDocuments({ wedding_id }),
    db.attendance
      .aggregate<Counts>([
        { $match: { wedding_id, event_id: { $in: events.map((e) => objectId(e.id)) } } },
        {
          $facet: {
            households: [
              { $group: { _id: "$guest_id", states: { $addToSet: "$rsvp_status" } } },
              {
                $project: {
                  pending: { $in: ["pending", "$states"] },
                  mixed: { $gt: [{ $size: "$states" }, 1] },
                },
              },
              {
                $group: {
                  _id: null,
                  invited: { $sum: 1 },
                  complete: { $sum: { $cond: ["$pending", 0, 1] } },
                  partial: { $sum: { $cond: [{ $and: ["$pending", "$mixed"] }, 1, 0] } },
                },
              },
            ],
            totals: [
              {
                $group: {
                  _id: { $toString: "$event_id" },
                  pending: { $sum: { $cond: [{ $eq: ["$rsvp_status", "pending"] }, 1, 0] } },
                  accepted: { $sum: { $cond: [{ $eq: ["$rsvp_status", "accepted"] }, 1, 0] } },
                  declined: { $sum: { $cond: [{ $eq: ["$rsvp_status", "declined"] }, 1, 0] } },
                  attending: { $sum: "$attendee_count" },
                },
              },
            ],
          },
        },
      ])
      .next(),
  ]);
  const households = result?.households[0];
  const counts = new Map(result?.totals.map((t) => [t._id, t]));
  return {
    parties,
    invited: households?.invited ?? 0,
    complete: households?.complete ?? 0,
    partial: households?.partial ?? 0,
    events: events.map((e) => {
      const row = counts.get(e.id);
      return {
        eventId: e.id,
        name: e.name,
        date: e.date,
        time: e.time,
        endTime: e.endTime,
        accepted: row?.accepted ?? 0,
        pending: row?.pending ?? 0,
        declined: row?.declined ?? 0,
        attending: row?.attending ?? 0,
      };
    }),
  };
}

export async function summary(user: Identity, id: string) {
  const member = await authorize(user, id);
  return readSummary(member, await readCelebrations(member));
}
