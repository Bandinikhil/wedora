import "server-only";
import { validPhone } from "@/lib/guests";
import { z } from "zod";

export const id = z.string().regex(/^[a-f0-9]{24}$/, "Invalid identifier.");
export const version = z.int().nonnegative();
const text = (max: number) => z.string().trim().max(max);
const eventIds = z
  .array(id)
  .refine((ids) => new Set(ids).size === ids.length, "Choose each celebration once.");
const fields = z.strictObject({
  name: text(120).min(1, "Enter a guest name."),
  phone: text(32).refine((value) => !value || validPhone(value), "Enter a phone number with 6 to 15 digits."),
  email: text(254).pipe(z.union([z.literal(""), z.email()], "Enter a valid email address.")),
  relationship: text(80),
  group: text(80),
  side: z.enum(["bride", "groom", "both", "other"]),
  notes: text(1000),
});
export const createSchema = fields.extend({
  phone: fields.shape.phone.default(""),
  email: fields.shape.email.default(""),
  relationship: text(80).default(""),
  group: text(80).default(""),
  notes: text(1000).default(""),
  side: fields.shape.side.default("both"),
  eventIds: eventIds.default([]),
});
export const patchSchema = fields
  .partial()
  .extend({
    version,
    add: eventIds.optional(),
    remove: eventIds.optional(),
  })
  .refine((value) => Object.keys(value).length > 1, "Include a change.");
const reply = z
  .strictObject({
    eventId: id,
    status: z.enum(["accepted", "declined"]),
    attendeeCount: z.int().nonnegative(),
    message: text(500).default(""),
  })
  .refine(
    (r) => (r.status === "accepted" ? r.attendeeCount > 0 : r.attendeeCount === 0),
    "Choose at least one person when attending and zero when declining.",
  );

export const submission = z.strictObject({
  version,
  replies: z
    .array(reply)
    .min(1)
    .refine(
      (rows) => new Set(rows.map((r) => r.eventId)).size === rows.length,
      "Reply only once per celebration.",
    ),
});
