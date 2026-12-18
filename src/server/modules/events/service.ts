import "server-only";
import type { ObjectId } from "mongodb";
import { defaults, eventSchema, normalizeName } from "@/lib/wedding";
import type { Identity } from "@/server/auth/service";
import { missing, objectId } from "@/server/common/errors";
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
    date: null,
    time: null,
    venue: { name: "" },
    status: "active" as const,
    created_at: now,
    updated_at: now,
  };
}
export async function saveEvent(
  user: Identity,
  body: unknown,
  target: { wedding: string } | { event: string },
) {
  const { wedding_id, user_id } = await authorize(
    user,
    "wedding" in target ? target.wedding : undefined,
    true,
  );
  const { events } = await workspace();
  const input = eventSchema.parse(body);
  const fields = {
    ...eventFields(input.name),
    date: input.date ? new Date(input.date) : null,
    time: input.time,
    venue: { name: input.venue },
    updated_at: new Date(),
  };
  if ("event" in target) {
    const result = await events.updateOne(
      { wedding_id, _id: objectId(target.event), status: "active" },
      { $set: fields },
    );
    if (!result.matchedCount) throw missing();
    return { id: target.event, message: "Celebration updated." };
  }
  const result = await events.insertOne({ ...newEvent(wedding_id, user_id, input.name), ...fields });
  return { id: result.insertedId.toHexString(), message: "Celebration added." };
}

export async function celebrations(user: Identity, id: string) {
  return readCelebrations(await authorize(user, id));
}

export async function readCelebrations({ wedding_id }: ActiveMember, eventId?: string) {
  const { events } = await workspace();
  const filter = eventId === undefined ? {} : { _id: objectId(eventId) };
  const rows = await events
    .find({ ...filter, wedding_id, status: "active" })
    .sort({ created_at: 1, _id: 1 })
    .toArray();
  return rows.map((e) => ({
    id: e._id.toHexString(),
    name: e.name,
    date: e.date?.toISOString().slice(0, 10) ?? null,
    time: e.time,
    venue: e.venue.name,
  }));
}
export async function celebration(user: Identity, id: string) {
  const [event] = await readCelebrations(await authorize(user), id);
  if (!event) throw missing();
  return event;
}
