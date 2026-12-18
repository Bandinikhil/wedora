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
export const eventSchema = z
  .strictObject({
    name: eventName,
    date: z.iso.date().nullable(),
    time: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
      .nullable(),
    venue: z.string().trim().max(180),
  })
  .refine((event) => !event.time || event.date, "Choose a date for the event time.");
export const roleSchema = z.enum(["manager", "member"]);
export type Role = z.infer<typeof roleSchema> | "admin";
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
  timeZone, year: "numeric", month: "2-digit", day: "2-digit",
});
const clockTime = new Intl.DateTimeFormat("en-GB", {
  timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});
export function weddingClock(now = new Date()) {
  return { date: calendarDay.format(now), time: clockTime.format(now) };
}
export function daysUntil(date: string | null, from: string) {
  return date ? (Date.parse(date) - Date.parse(from)) / 86400000 : null;
}
