import "server-only";
import type { Db, ObjectId } from "mongodb";
import type { Role } from "@/lib/wedding";
import { getDatabase } from "@/server/auth/service";

type RecordDates = { created_at: Date; updated_at: Date };
type WeddingRecord = RecordDates & {
  slug: string;
  name: string;
  couple: { partner1_name: string; partner2_name: string };
  wedding_date: Date | null;
  city: string;
  created_by: ObjectId;
  published: boolean;
  invitation_attempts?: Date[];
  status: "active";
};
type Scoped = RecordDates & { wedding_id: ObjectId };
type Member = Scoped & { user_id: ObjectId; role: Role; status: "active" | "removed"; joined_at: Date };
type Event = Scoped & {
  name: string;
  name_key: string;
  event_type: string;
  version?: number;
  date: Date | null;
  time: string | null;
  end_time?: string | null;
  venue: { name: string; address?: string; maps_link?: string };
  description?: string;
  dress_code?: string;
  notes?: string;
  created_by: ObjectId;
  status: "active" | "archived";
};
type Invitation = Scoped & {
  email: string;
  role: Exclude<Role, "admin">;
  token_hash: string;
  invited_by: ObjectId;
  status: "pending" | "revoked" | "accepted" | "declined" | "expired";
  expires_at: Date;
  accepted_at?: Date;
  accepted_by?: ObjectId;
  verification_requested_at?: Date;
  delivery: "processing" | "queued" | "local" | "failed";
};

function collections(db: Db) {
  return {
    users: db.collection<{ name: string; email: string; email_verified: boolean }>("users"),
    weddings: db.collection<WeddingRecord>("weddings"),
    members: db.collection<Member>("wedding_members"),
    events: db.collection<Event>("events"),
    invitations: db.collection<Invitation>("member_invitations"),
  };
}

async function initialize() {
  const { db, client } = await getDatabase();
  const sets = collections(db);
  const { members, weddings, events, invitations } = sets;
  await Promise.all([
    weddings.createIndex({ slug: 1 }, { unique: true }),
    members.createIndex({ user_id: 1 }, { unique: true, partialFilterExpression: { status: "active" } }),
    members.createIndex({ wedding_id: 1, status: 1 }),
    invitations.createIndex({ token_hash: 1 }, { unique: true }),
    invitations.createIndex(
      { wedding_id: 1, email: 1 },
      { unique: true, partialFilterExpression: { status: "pending" } },
    ),
    invitations.createIndex({ wedding_id: 1, status: 1, expires_at: 1 }),
    events.createIndex({ wedding_id: 1, name_key: 1 }, { unique: true }),
    events.createIndex({ wedding_id: 1, date: 1 }),
  ]);
  return { ...sets, client };
}
let ready: ReturnType<typeof initialize> | undefined;
export function workspace() {
  return (ready ??= initialize().catch((error) => {
    ready = undefined;
    throw error;
  }));
}
export type Store = Awaited<ReturnType<typeof workspace>>;
