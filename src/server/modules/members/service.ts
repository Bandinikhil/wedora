import "server-only";
import type { ClientSession, ObjectId } from "mongodb";
import { z } from "zod";
import { roleSchema, type Role } from "@/lib/wedding";
import type { Identity } from "@/server/auth/service";
import { conflict, missing, objectId, Problem } from "@/server/common/errors";
import { workspace, type Store } from "@/server/db/workspace";

export async function membership(user: Identity, session?: ClientSession) {
  const { members } = await workspace();
  return members.findOne({ user_id: objectId(user.id), status: "active" }, { session });
}

export async function authorize(user: Identity, id?: string, admin = false) {
  const member = await membership(user);
  if (!member || (id !== undefined && !member.wedding_id.equals(objectId(id)))) throw missing();
  if (admin && member.role !== "admin")
    throw new Problem(403, "FORBIDDEN", "Only the wedding Admin can make this change.");
  return member;
}
export type ActiveMember = Awaited<ReturnType<typeof authorize>>;

export async function enroll(
  db: Store,
  session: ClientSession,
  user: Identity,
  wedding_id: ObjectId,
  role: Role,
) {
  if (await membership(user, session)) throw conflict();
  const now = new Date();
  await db.members.insertOne(
    {
      wedding_id,
      user_id: objectId(user.id),
      role,
      status: "active",
      joined_at: now,
      created_at: now,
      updated_at: now,
    },
    { session },
  );
}

export async function changeMember(user: Identity, id: string, target: string, body?: unknown) {
  const { wedding_id } = await authorize(user, id, true);
  const { members } = await workspace();
  const change =
    body === undefined ? { status: "removed" as const } : z.strictObject({ role: roleSchema }).parse(body);
  const result = await members.updateOne(
    { _id: objectId(target), wedding_id, status: "active", role: { $ne: "admin" } },
    { $set: { ...change, updated_at: new Date() } },
  );
  if (!result.matchedCount) throw missing();
  return { message: body === undefined ? "Member removed." : "Role updated." };
}

export async function directory(user: Identity, id: string) {
  return readDirectory(await authorize(user, id));
}

export async function readDirectory({ wedding_id, role, user_id }: ActiveMember) {
  const db = await workspace();
  const rows = await db.members.find({ wedding_id, status: "active" }).sort({ joined_at: 1 }).toArray();
  const users = await db.users
    .find({ _id: { $in: rows.map((m) => m.user_id) } }, { projection: { name: 1, email: 1 } })
    .toArray();
  const profiles = new Map(users.map((u) => [u._id.toHexString(), u]));
  const members = rows.map((row) => {
    const profile = profiles.get(row.user_id.toHexString());
    if (!profile) throw missing();
    return {
      id: row._id.toHexString(),
      name: profile.name,
      email: profile.email,
      role: row.role,
      self: row.user_id.equals(user_id),
    };
  });
  const invitations =
    role === "admin"
      ? await db.invitations.find({ wedding_id, status: "pending" }).sort({ created_at: -1 }).toArray()
      : [];
  return {
    members,
    invitations: invitations.map((row) => ({
      id: row._id.toHexString(),
      role: row.role,
      email: row.email,
      expired: row.expires_at.getTime() <= Date.now(),
      delivery: row.delivery,
    })),
  };
}
