import "server-only";
import type { PhotoRecord, GalleryLink } from "@/server/modules/gallery/records";
import type { Publication } from "@/lib/experience";
import type { Item } from "@/lib/planning";
import type { Binary, Db, ObjectId } from "mongodb";
import type { ShareHistory } from "@/lib/whatsapp";
import type { GuestDetails, Reply } from "@/lib/guests";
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
  invitation?: Publication;
  invite_nonce?: string;
  invite_digest?: string;
  gallery_revision?: number;
  planning_revision?: number;
  guest_import_revision?: number;
  place_attempts?: Date[];
  invitation_attempts?: Date[];
  status: "active";
};
type Scoped = RecordDates & { wedding_id: ObjectId };
type Member = Scoped & {
  gallery_revision?: number;
  planning_revision?: number;
  guest_write_revision?: number;
  user_id: ObjectId;
  role: Role;
  status: "active" | "removed";
  joined_at: Date;
};
type Event = Scoped & {
  name: string;
  name_key: string;
  gallery_revision?: number;
  event_type: string;
  version?: number;
  date: Date | null;
  time: string | null;
  end_time?: string | null;
  venue: { name: string; address?: string; maps_link?: string };
  description?: string;
  stream_url?: string;
  stream_state?: "Upcoming" | "Live" | "Recording";
  dress_code?: string;
  notes?: string;
  created_by: ObjectId;
  status: "active" | "archived";
};
type GuestRecord = Scoped &
  GuestDetails & {
    version: number;
    phone_key?: string;
    reply_revision?: number;
    shared?: ShareHistory;
    rsvp?: {
      preparation?: string;
      whatsapp_hash?: string;
      token_hash: string;
      expires_at: Date;
      event_ids: ObjectId[];
      attempts: Date[];
    };
  };
type GuestOperation = {
  wedding_id: ObjectId;
  member_id: ObjectId;
  key: string;
  fingerprint: string;
  expires_at: Date;
  result: { id: string; version: number; message: string } | { saved: number };
};
type Attendance = Scoped & {
  guest_id: ObjectId;
  event_id: ObjectId;
  rsvp_status: Reply["status"];
  attendee_count: number;
  message: string;
  responded_at: Date | null;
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
    photos: db.collection<PhotoRecord>("photos"),
    galleryLinks: db.collection<GalleryLink>("gallery_links"),
    plans: db.collection<
      Scoped & {
        item: Item;
        version: number;
        operation?: { member: ObjectId; key: string; fingerprint: string };
        storage?: "gcs" | "local";
        created_by: ObjectId;
      }
    >("planning"),
    localPdfs: db.collection<{ wedding_id: ObjectId; bytes: Binary }>("local_pdfs"),
    pdfCleanup: db.collection<{
      wedding_id: ObjectId;
      state: "staged" | "deleting";
      retry_at: Date;
    }>("pdf_cleanup"),
    users: db.collection<{ name: string; email: string; email_verified: boolean }>("users"),
    weddings: db.collection<WeddingRecord>("weddings"),
    members: db.collection<Member>("wedding_members"),
    events: db.collection<Event>("events"),
    guestOperations: db.collection<GuestOperation>("guest_operations"),
    guests: db.collection<GuestRecord>("guests"),
    attendance: db.collection<Attendance>("event_attendance"),
    invitations: db.collection<Invitation>("member_invitations"),
  };
}

async function initialize() {
  const { db, client } = await getDatabase();
  const sets = collections(db);
  const { members, weddings, events, invitations, guests, attendance } = sets;
  await Promise.all([
    sets.photos.createIndex({ wedding_id: 1, bucket: 1, state: 1, _id: -1 }),
    sets.photos.createIndex({ wedding_id: 1, bucket: 1, state: 1, event_id: 1, _id: -1 }),
    sets.photos.createIndex({ wedding_id: 1, bucket: 1, member_id: 1, link_id: 1, key: 1 }, { unique: true }),
    sets.galleryLinks.createIndex({ digest: 1 }, { unique: true }),
    sets.galleryLinks.createIndex({ wedding_id: 1, bucket: 1, expires_at: 1 }),
    sets.galleryLinks.createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }),
    sets.plans.createIndex(
      { wedding_id: 1, "operation.member": 1, "operation.key": 1 },
      { unique: true, partialFilterExpression: { "operation.key": { $exists: true } } },
    ),
    sets.plans.createIndex({ wedding_id: 1, "item.kind": 1, created_at: 1 }),
    sets.pdfCleanup.createIndex({ wedding_id: 1, retry_at: 1 }),
    sets.guestOperations.createIndex({ wedding_id: 1, member_id: 1, key: 1 }, { unique: true }),
    sets.guestOperations.createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }),
    guests.createIndex({ wedding_id: 1, phone_key: 1 }),
    guests.createIndex({ wedding_id: 1, name: 1 }),
    guests.createIndex({ "rsvp.whatsapp_hash": 1 }, { unique: true, sparse: true }),
    guests.createIndex({ "rsvp.token_hash": 1 }, { unique: true, sparse: true }),
    attendance.createIndex({ wedding_id: 1, guest_id: 1, event_id: 1 }, { unique: true }),
    attendance.createIndex({ wedding_id: 1, event_id: 1, rsvp_status: 1 }),
    weddings.createIndex({ invite_digest: 1 }, { unique: true, sparse: true }),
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
