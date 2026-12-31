import { guestBatchSize, phoneKey, validPhone, type Guest } from "@/lib/guests";
import type { Contact } from "./contacts";

export type Row = Contact & {
  key: number;
  phone: string;
  guest?: Guest;
  selected: boolean;
  eventIds: string[];
};

export function prepare(guests: Guest[], contacts?: Contact[]): Row[] {
  const base = { selected: false, eventIds: [] };
  if (contacts) return contacts.map((c, key) => ({ ...base, ...c, key, phone: c.phones[0] ?? "" }));
  return guests.map((guest, key) => ({
    ...base,
    key,
    guest,
    name: guest.name,
    phone: guest.phone,
    phones: [],
  }));
}

export function issuesFor(rows: Row[], guests: Guest[]) {
  const issues = new Map<number, string>();
  const saved = new Map(guests.filter((g) => g.phone).map((g) => [phoneKey(g.phone), g.name]));
  const seen = new Map<string, string>();
  for (const row of rows) {
    if (row.guest) continue;
    const phone = row.phone.trim(),
      name = row.name.trim(),
      key = phoneKey(phone);
    if (!name || name.length > 120) issues.set(row.key, "Enter a name of up to 120 characters");
    else if (!validPhone(phone)) issues.set(row.key, "Enter a phone number with 6–15 digits");
    else if (saved.has(key)) issues.set(row.key, "Already listed · " + saved.get(key));
    else if (seen.has(key)) issues.set(row.key, "Duplicate of " + seen.get(key));
    else seen.set(key, name);
  }
  return issues;
}

export function assigned(row: Row, id: string) {
  return !!row.guest?.attendance.some((reply) => reply.eventId === id);
}

export function toggle(row: Row, id: string, include: boolean): Row {
  if (assigned(row, id) || include === row.eventIds.includes(id)) return row;
  return { ...row, eventIds: include ? [...row.eventIds, id] : row.eventIds.filter((event) => event !== id) };
}

// Stay below the workspace JSON limit even with multibyte names and many celebrations.
export function batches(rows: Row[], group: string, side: string) {
  const encoder = new TextEncoder();
  const result: { key: number; data: object }[][] = [];
  let bytes = 2;
  for (const { key, name, phone, guest, eventIds } of rows) {
    const data = guest
      ? { id: guest.id, version: guest.version, eventIds }
      : { name: name.trim(), phone: phone.trim(), group: group.trim(), side, eventIds };
    const size = encoder.encode(JSON.stringify(data)).byteLength + 1;
    if (!result.length || bytes + size > 16000 || result[result.length - 1].length >= guestBatchSize) {
      result.push([]);
      bytes = 2;
    }
    result[result.length - 1].push({ key, data });
    bytes += size;
  }
  return result;
}
