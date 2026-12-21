import "server-only";
import { randomBytes } from "node:crypto";
import { ObjectId } from "mongodb";
import { creationSchema, detailsSchema, type Details } from "@/lib/wedding";
import type { Identity } from "@/server/auth/service";
import { missing, objectId } from "@/server/common/errors";
import { workspace } from "@/server/db/workspace";
import { authorize, enroll, type ActiveMember } from "../members/service";
import { newEvent } from "../events/service";

function fields(input: Details) {
  return {
    name: input.name,
    city: input.city,
    wedding_date: input.date ? new Date(input.date) : null,
    couple: { partner1_name: input.bride, partner2_name: input.groom },
    updated_at: new Date(),
  };
}

export async function createWedding(user: Identity, body: unknown) {
  const input = creationSchema.parse(body);
  const db = await workspace();
  const _id = new ObjectId(),
    created_by = objectId(user.id);
  const prefix = [input.groom, input.bride]
    .join("-")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 44)
    .replace(/^-|-$/g, "");
  const slug = (prefix || "wedding") + "-" + randomBytes(5).toString("hex");
  await db.client.withSession((session) =>
    session.withTransaction(async () => {
      await enroll(db, session, user, _id, "admin");
      await db.weddings.insertOne(
        {
          _id,
          ...fields(input),
          slug,
          created_by,
          status: "active",
          created_at: new Date(),
          published: false,
        },
        { session },
      );
      await db.events.insertMany(
        input.events.map((name) => newEvent(_id, created_by, name)),
        { session },
      );
    }),
  );
  return { id: _id.toHexString() };
}

export async function wedding(user: Identity, id?: string) {
  return readWedding(await authorize(user, id));
}

export async function readWedding({ wedding_id, role }: ActiveMember) {
  const db = await workspace();
  const row = await db.weddings.findOne({ _id: wedding_id, status: "active" });
  if (!row) throw missing();
  return {
    id: row._id.toHexString(),
    slug: row.slug,
    role,
    name: row.name,
    bride: row.couple.partner1_name,
    groom: row.couple.partner2_name,
    date: row.wedding_date?.toISOString().slice(0, 10) ?? null,
    city: row.city,
  };
}
export async function editWedding(user: Identity, id: string, body: unknown) {
  const { wedding_id } = await authorize(user, id, true);
  const db = await workspace();
  const result = await db.weddings.updateOne(
    { _id: wedding_id, created_by: objectId(user.id) },
    { $set: fields(detailsSchema.parse(body)) },
  );
  if (!result.matchedCount) throw missing();
  return { message: "Wedding details updated." };
}
