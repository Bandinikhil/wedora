import "server-only";
import type { ObjectId } from "mongodb";

type Scope = { wedding_id: ObjectId; bucket: string; event_id: ObjectId | null };
export type PhotoRecord = Scope & {
  member_id: ObjectId | null;
  link_id: ObjectId | null;
  key: string;
  fingerprint: string;
  caption: string;
  version: number;
  state: "staging" | "ready" | "review" | "deleting";
  retry_at?: Date;
  bytes: number;
  created_at: Date;
};
export type GalleryLink = Scope & {
  kind: "view" | "upload";
  nonce: string;
  digest: string;
  photos: ObjectId[];
  expires_at: Date;
  attempts: Date[];
};
