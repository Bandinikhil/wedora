import { z } from "zod";

export const defaults = ["Haldi", "Mehndi", "Sangeet", "Wedding", "Reception"];
export const normalizeName = (name: string) =>
  name.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
const name = z.string().trim().min(1, "Enter a name.").max(80);
export const eventName = name.refine((value) => !!normalizeName(value), "Enter a celebration name.");
export const detailsSchema = z.strictObject({
  bride: name,
  groom: name,
  name: z.string().trim().min(1, "Enter a wedding name.").max(180),
  date: z.iso.date("Choose a wedding date or mark it undecided.").nullable(),
  city: z.string().trim().max(120),
});
export type Details = z.infer<typeof detailsSchema>;
export const creationSchema = detailsSchema.extend({
  events: z
    .array(eventName)
    .min(1, "Choose at least one celebration.")
    .max(50)
    .refine(
      (names) => new Set(names.map(normalizeName)).size === names.length,
      "Choose distinct celebration names.",
    ),
});
const wallTime = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a valid time.")
  .nullable();

function googleMapsLink(value: string) {
  if (!value) return true;
  if (!URL.canParse(value)) return false;
  const { protocol, hostname, pathname, username, password, port } = new URL(value);
  if (protocol !== "https:" || username || password || port) return false;
  if (["maps.app.goo.gl", "maps.google.com", "maps.google.co.in"].includes(hostname)) return true;
  return (
    ["google.com", "www.google.com", "google.co.in", "www.google.co.in", "goo.gl"].includes(hostname) &&
    /^\/maps(?:\/|$)/.test(pathname)
  );
}
function youtube(value: string) {
  if (!value) return true;
  const url = URL.parse(value);
  if (!url || url.protocol !== "https:" || url.username || url.password || url.port) return false;
  const { hostname, pathname, searchParams } = url;
  if (hostname === "youtu.be") return /^\/[A-Za-z0-9_-]{11}$/.test(pathname);
  return (
    ["www.youtube.com", "youtube.com", "m.youtube.com"].includes(hostname) &&
    ((pathname === "/watch" && /^[A-Za-z0-9_-]{11}$/.test(searchParams.get("v") ?? "")) ||
      /^\/live\/[A-Za-z0-9_-]{11}$/.test(pathname))
  );
}
const eventFields = z.strictObject({
  name: eventName,
  date: z.iso.date().nullable(),
  time: wallTime,
  endTime: wallTime,
  venue: z.string().trim().max(180),
  address: z.string().trim().max(400).optional(),
  mapsLink: z.string().trim().max(1500).refine(googleMapsLink, "Enter an HTTPS Google Maps link.").optional(),
  streamUrl: z
    .string()
    .trim()
    .max(500)
    .refine(youtube, "Enter a YouTube watch, live or youtu.be video link.")
    .optional(),
  streamState: z.enum(["Upcoming", "Live", "Recording"]).optional(),
  description: z.string().trim().max(1000).optional(),
  dressCode: z.string().trim().max(180).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export const eventPatchSchema = eventFields
  .partial()
  .extend({ version: z.int().nonnegative() })
  .refine((input) => Object.keys(input).length > 1, "Include at least one field to update.");

export const eventSchema = eventFields
  .extend({ endTime: wallTime.default(null) })
  .refine((e) => !e.time || e.date, { message: "Choose a date for the start time.", path: ["date"] })
  .refine((e) => !e.endTime || (e.time && e.endTime > e.time), {
    message: "End time must be after the start time on the same day.",
    path: ["endTime"],
  });

export type ScheduleItem = {
  id: string;
  name: string;
  date: string | null;
  time: string | null;
  endTime: string | null;
  venue: string;
};
export type EventValues = Required<z.infer<typeof eventSchema>>;
export type Celebration = EventValues & { id: string; version: number };

export function bySchedule(a: Pick<ScheduleItem, "date" | "time">, b: Pick<ScheduleItem, "date" | "time">) {
  const key = (e: typeof a) => (e.date ?? "9999-99-99") + (e.time ?? "24:00");
  return key(a).localeCompare(key(b));
}
export function isCompleted(
  event: Pick<ScheduleItem, "date" | "time" | "endTime">,
  now: ReturnType<typeof weddingClock>,
) {
  const until = event.endTime ?? event.time ?? "23:59";
  return !!event.date && (event.date < now.date || (event.date === now.date && until < now.time));
}
export const roleSchema = z.enum(["manager", "member"]);
export type Role = z.infer<typeof roleSchema> | "admin";
export function canManageCelebrations(role: Role) {
  return role === "admin" || role === "manager";
}
export type Profile = { name: string; email: string };
export const joinPath = /^\/join\/[A-Za-z0-9_-]{43}$/;
export function returnPath(value: unknown) {
  return typeof value === "string" && joinPath.test(value) ? value : "/dashboard";
}

export function formatDate(date: string | null, full = false) {
  if (!date) return "Date undecided";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: full ? "long" : "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(date));
}
const timeZone = "Asia/Kolkata";
const calendarDay = new Intl.DateTimeFormat("en-CA", {
  timeZone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const clockTime = new Intl.DateTimeFormat("en-GB", {
  timeZone,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
export function weddingClock(now = new Date()) {
  return { date: calendarDay.format(now), time: clockTime.format(now) };
}
export function daysUntil(date: string | null, from: string) {
  return date ? (Date.parse(date) - Date.parse(from)) / 86400000 : null;
}
