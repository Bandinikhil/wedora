import type { ShareHistory } from "./whatsapp";
import type { Role } from "./wedding";

export const canManageGuests = (role: Role) => role === "admin" || role === "manager";
export function invitationName(name: string) {
  const recipient = name.trim();
  return /\b(?:family|household)$/i.test(recipient) ? recipient : recipient + " and family";
}

export const sides = { bride: "Bride’s side", groom: "Groom’s side", both: "Both sides", other: "Other" };
export const replies = { accepted: "Accepted", pending: "Pending", declined: "Declined" };
export type GuestDetails = {
  name: string;
  phone: string;
  email: string;
  relationship: string;
  side: keyof typeof sides;
  group: string;
  notes: string;
};
export type Reply = {
  attendeeCount: number;
  eventId: string;
  status: keyof typeof replies;
  message: string;
};
export type Guest = GuestDetails & {
  id: string;
  version: number;
  attendance: Reply[];
  shared?: ShareHistory;
  linkExpires: string | null;
};

// Match local Indian numbers to their international forms, keeping other country codes intact.
export function phoneKey(value: string) {
  const digits = value.replace(/\D/g, "");
  if (digits.startsWith("00")) return digits.slice(2);
  if (value.trim().startsWith("+")) return digits;
  return /^0?\d{10}$/.test(digits) ? "91" + digits.slice(-10) : digits;
}

export function validPhone(value: string) {
  return value.length <= 32 && /^\+?[\d ().-]+$/.test(value) && /^\d{6,15}$/.test(value.replace(/\D/g, ""));
}

export const guestBatchSize = 40;

// Allow 200 replies with 500 UTF-16 units each, even when JSON escapes every unit.
export const rsvpByteLimit = 640_000;
