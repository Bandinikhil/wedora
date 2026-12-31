import { z } from "zod";
import type { ScheduleItem } from "./wedding";

export const themes = ["Jasmine", "Marigold", "Rose"] as const;
export const publication = z.strictObject({
  theme: z.enum(themes),
  message: z.string().trim().max(700),
  family: z.string().trim().max(240),
  eventIds: z.array(z.string().regex(/^[a-f0-9]{24}$/)).max(200),
  venues: z.boolean(),
  streams: z.boolean(),
  dressCode: z.boolean(),
  published: z.boolean(),
  version: z.int().nonnegative(),
});
export type Publication = z.infer<typeof publication>;
export type GuestEvent = ScheduleItem & {
  address: string;
  mapsLink: string;
  dressCode: string;
  streamUrl: string;
  streamState: string;
};
export type Couple = { bride: string; groom: string; date: string | null; city: string };
export type Design = Pick<Publication, "theme" | "message" | "family">;
export function selectEvents(events: GuestEvent[], settings: Publication) {
  return events
    .filter((e) => settings.eventIds.includes(e.id))
    .map((e) => ({
      ...e,
      venue: settings.venues ? e.venue : "",
      address: settings.venues ? e.address : "",
      mapsLink: settings.venues ? e.mapsLink : "",
      dressCode: settings.dressCode ? e.dressCode : "",
      streamUrl: settings.streams ? e.streamUrl : "",
      streamState: settings.streams ? e.streamState : "",
    }));
}
