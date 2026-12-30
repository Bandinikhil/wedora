import { phoneKey, validPhone, type Guest } from "./guests";
import { daysUntil } from "./wedding";

export const messageKinds = ["invite", "pending", "wedding"] as const;
export type MessageKind = (typeof messageKinds)[number];
export type ShareHistory = Partial<Record<MessageKind, string>> & { weddingDate?: string };

export function whatsappPhone(value: string) {
  if (!validPhone(value)) return "";
  const key = phoneKey(value);
  // Require a country code for international numbers. Local Indian mobiles get +91.
  if (key.startsWith("91")) return /^91[6-9]\d{9}$/.test(key) ? key : "";
  return /^(?:\+|00)/.test(value) && /^[1-9]\d{7,14}$/.test(key) ? key : "";
}

export function phoneWarning(value: string) {
  const number = value.trim();
  if (number && validPhone(number) && !whatsappPhone(number))
    return "You can save this number. For WhatsApp, check the mobile number and country code.";
}

export function reminderDue(date: string | null, today: string) {
  const days = daysUntil(date, today);
  return days !== null && days >= 1 && days <= 3;
}

export function lastShared(guest: Guest, kind: MessageKind, date: string | null) {
  if (kind === "wedding" && guest.shared?.weddingDate !== date) return undefined;
  if (kind !== "wedding" && !guest.linkExpires) return undefined;
  return guest.shared?.[kind];
}
