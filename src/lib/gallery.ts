export const maxPhotoBytes = 15_000_000;
export const batchSize = 20;
export const imageTypes = ["image/jpeg", "image/png", "image/webp"] as const;
export type Album = { id: string; name: string; archived: boolean };
export type Photo = {
  id: string;
  caption: string;
  eventId: string;
  version: number;
  editable: boolean;
  guest: boolean;
};
export type PhotoPage = { photos: Photo[]; next: string | null };
export type ShareLink = {
  id: string;
  kind: "view" | "upload";
  url: string;
  eventId: string;
  ids: string[];
  expires: string;
};
