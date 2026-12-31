import "server-only";
import type { ObjectId } from "mongodb";
import { z } from "zod";
import {
  bySchedule,
  canManageCelebrations,
  defaults,
  eventSchema,
  eventPatchSchema,
  normalizeName,
  type Celebration,
  type ScheduleItem,
} from "@/lib/wedding";
import type { Identity } from "@/server/auth/service";
import { missing, objectId, Problem } from "@/server/common/errors";
import { workspace } from "@/server/db/workspace";
import { authorize, type ActiveMember } from "../members/service";

function eventFields(name: string) {
  const name_key = normalizeName(name);
  return {
    name,
    name_key,
    event_type: defaults.some((n) => normalizeName(n) === name_key) ? name_key : "custom",
  };
}
export function newEvent(wedding_id: ObjectId, created_by: ObjectId, name: string) {
  const now = new Date();
  return {
    wedding_id,
    created_by,
    ...eventFields(name),
    version: 0,
    date: null,
    time: null,
    venue: { name: "" },
    status: "active" as const,
    created_at: now,
    updated_at: now,
  };
}

async function authorizeCelebrationEditor(user: Identity, weddingId?: string) {
  const member = await authorize(user, weddingId);
  if (!canManageCelebrations(member.role))
    throw new Problem(403, "FORBIDDEN", "Only the wedding Admin or a Manager can manage celebrations.");
  return member;
}

export async function saveEvent(
  user: Identity,
  body: unknown,
  target: { wedding: string } | { event: string },
) {
  const member = await authorizeCelebrationEditor(user, "wedding" in target ? target.wedding : undefined);
  const { wedding_id, user_id } = member;
  const { events } = await workspace();
  if ("event" in target) {
    const current = await readCelebration(member, target.event);
    if (!current) throw missing();
    const { version, ...patch } = eventPatchSchema.parse(body);
    const { id, version: savedVersion, ...saved } = current;
    const changed = () =>
      new Problem(409, "EVENT_CHANGED", "This celebration changed. Review the latest details before saving.");
    if (version !== savedVersion) throw changed();

    // Validate the complete schedule, but only write explicitly supplied fields.
    eventSchema.parse({ ...saved, ...patch });
    const result = await events.updateOne(
      {
        wedding_id,
        _id: objectId(id),
        status: "active",
        // Old records have no version. The first successful increment creates it.
        ...(version === 0 ? { $or: [{ version: 0 }, { version: { $exists: false } }] } : { version }),
      },
      {
        $inc: { version: 1 },
        $set: {
          ...(patch.name !== undefined && eventFields(patch.name)),
          ...(patch.date !== undefined && { date: patch.date ? new Date(patch.date) : null }),
          ...(patch.time !== undefined && { time: patch.time }),
          ...(patch.endTime !== undefined && { end_time: patch.endTime }),
          ...(patch.venue !== undefined && { "venue.name": patch.venue }),
          ...(patch.address !== undefined && { "venue.address": patch.address }),
          ...(patch.mapsLink !== undefined && { "venue.maps_link": patch.mapsLink }),
          ...(patch.description !== undefined && { description: patch.description }),
          ...(patch.streamUrl !== undefined && { stream_url: patch.streamUrl }),
          ...(patch.streamState !== undefined && { stream_state: patch.streamState }),
          ...(patch.notes !== undefined && { notes: patch.notes }),
          ...(patch.dressCode !== undefined && { dress_code: patch.dressCode }),
          updated_at: new Date(),
        },
      },
    );
    if (!result.matchedCount) throw changed();
    return { id, version: version + 1, message: "Celebration updated." };
  }
  const input = eventSchema.parse(body);
  const result = await events.insertOne({
    ...newEvent(wedding_id, user_id, input.name),
    date: input.date ? new Date(input.date) : null,
    time: input.time,
    end_time: input.endTime,
    description: input.description ?? "",
    stream_url: input.streamUrl ?? "",
    stream_state: input.streamState ?? "Upcoming",
    notes: input.notes ?? "",
    dress_code: input.dressCode ?? "",
    venue: { name: input.venue, address: input.address ?? "", maps_link: input.mapsLink ?? "" },
  });
  return { id: result.insertedId.toHexString(), version: 0, message: "Celebration added." };
}

const statusSchema = z.strictObject({ status: z.enum(["active", "archived"]) });
export async function changeEventStatus(user: Identity, id: string, body: unknown) {
  const { wedding_id } = await authorizeCelebrationEditor(user);
  const { status } = statusSchema.parse(body);
  const { events } = await workspace();
  const archive = status === "archived";
  const result = await events.updateOne(
    { wedding_id, _id: objectId(id), status: archive ? "active" : "archived" },
    { $set: { status, updated_at: new Date() }, $inc: { version: 1 } },
  );
  if (!result.matchedCount) throw missing();
  return { id, message: archive ? "Celebration archived." : "Celebration restored." };
}

export async function celebrations(user: Identity, id: string) {
  return readCelebrations(await authorize(user, id));
}
type SummaryRow = {
  _id: ObjectId;
  name: string;
  date: Date | null;
  time: string | null;
  end_time?: string | null;
  venue: { name: string };
};
export function scheduleItem(e: SummaryRow): ScheduleItem {
  return {
    id: e._id.toHexString(),
    name: e.name,
    date: e.date?.toISOString().slice(0, 10) ?? null,
    time: e.time,
    endTime: e.end_time ?? null,
    venue: e.venue.name,
  };
}
export async function readCelebrations(
  { wedding_id }: ActiveMember,
  status: "active" | "archived" = "active",
) {
  const { events } = await workspace();
  const rows = await events
    .find({ wedding_id, status }, { projection: { name: 1, date: 1, time: 1, end_time: 1, "venue.name": 1 } })
    .sort({ created_at: 1, _id: 1 })
    .toArray();
  return rows.map(scheduleItem);
}

export async function readCelebration({ wedding_id }: ActiveMember, id: string): Promise<Celebration | null> {
  const { events } = await workspace();
  const e = await events.findOne({ wedding_id, _id: objectId(id), status: "active" });
  return (
    e && {
      ...scheduleItem(e),
      version: e.version ?? 0,
      address: e.venue.address ?? "",
      mapsLink: e.venue.maps_link ?? "",
      description: e.description ?? "",
      dressCode: e.dress_code ?? "",
      streamUrl: e.stream_url ?? "",
      streamState: e.stream_state ?? "Upcoming",
      notes: e.notes ?? "",
    }
  );
}

// Only IDs leave the server for adjacent celebrations.
export async function neighbours(member: ActiveMember, id: string) {
  const ordered = (await readCelebrations(member)).sort(bySchedule);
  const i = ordered.findIndex((e) => e.id === id);
  return i < 0 ? {} : { previous: ordered[i - 1]?.id, next: ordered[i + 1]?.id };
}
export async function celebration(user: Identity, id: string) {
  const event = await readCelebration(await authorize(user), id);
  if (!event) throw missing();
  return event;
}
