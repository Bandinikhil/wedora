import { z } from "zod";
import { phoneKey } from "@/lib/guests";

export type Contact = { name: string; phones: string[] };

export function contact(name: string, phones: string[]): Contact {
  const numbers = new Map<string, string>();
  for (const number of phones) {
    const value = number
      .trim()
      .replace(/^tel:/i, "")
      .replace(/[\u00a0\u202f]/g, " ");
    if (value && !numbers.has(phoneKey(value))) numbers.set(phoneKey(value), value);
  }
  return { name: name.trim(), phones: [...numbers.values()] };
}

type Picker = {
  select(fields: string[], options: { multiple: boolean }): Promise<{ name?: string[]; tel?: string[] }[]>;
};
export function phonePicker() {
  return window.isSecureContext ? (navigator as Navigator & { contacts?: Picker }).contacts : undefined;
}

function decode(value: string) {
  const bytes = [];
  const encoder = new TextEncoder();
  for (const token of value.match(/=[a-f\d]{2}|./giu) ?? []) {
    if (token.length === 3 && token[0] === "=") bytes.push(parseInt(token.slice(1), 16));
    else bytes.push(...encoder.encode(token));
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
}

const unescapeText = (text: string) =>
  text
    .replace(/\\[nN]/g, " ")
    .replace(/\\([,;\\])/g, "$1")
    .trim();

function phonePreference(head: string) {
  const rank = /;PREF=(\d{1,3})(?:;|$)/i.exec(head);
  if (rank && Number(rank[1]) >= 1 && Number(rank[1]) <= 100) return Number(rank[1]);
  // Older vCards express preference as a flag or a member of TYPE.
  const preferred = head
    .toUpperCase()
    .split(";")
    .some(
      (field) =>
        field === "PREF" ||
        (field.startsWith("TYPE=") && field.slice(5).replaceAll('"', "").split(",").includes("PREF")),
    );
  return preferred ? 1 : Infinity;
}

// Read only names and numbers. Ignore photos, notes, addresses and other vCard data.
export function parseCards(source: string) {
  const result: Contact[] = [];
  let current: { name: string; phones: { value: string; rank: number }[] } | undefined;
  let fallback = "";
  let continuation = "";
  for (const part of source
    .replace(/\r\n?/g, "\n")
    .replace(/\n[ \t]/g, "")
    .split("\n")) {
    const line = (continuation + part).trim();
    continuation = "";
    if (/^BEGIN:VCARD$/i.test(line)) {
      current = { name: "", phones: [] };
      fallback = "";
    } else if (current && /^END:VCARD$/i.test(line)) {
      if (current.name || fallback || current.phones.length)
        result.push(
          contact(
            current.name || fallback,
            current.phones.sort((a, b) => a.rank - b.rank).map((p) => p.value),
          ),
        );
      current = undefined;
    } else if (current) {
      const colon = line.indexOf(":");
      if (colon < 0) continue;
      const head = line.slice(0, colon);
      const field = head.split(";")[0].split(".").pop()?.toUpperCase();
      if (field !== "FN" && field !== "N" && field !== "TEL") continue;
      let value = line.slice(colon + 1);
      if (/ENCODING=QUOTED-PRINTABLE/i.test(head)) {
        if (value.endsWith("=")) {
          continuation = line.slice(0, -1);
          continue;
        }
        value = decode(value);
      }
      if (field === "FN") current.name = unescapeText(value);
      else if (field === "N") {
        const [family, given, middle, prefix, suffix] = value.split(/(?<!\\);/);
        fallback = unescapeText([prefix, given, middle, family, suffix].filter(Boolean).join(" "));
      } else current.phones.push({ value, rank: phonePreference(head) });
    }
  }
  return result;
}

const scope = "https://www.googleapis.com/auth/contacts.readonly";
type GoogleAuth = {
  initTokenClient(config: {
    client_id: string;
    scope: string;
    include_granted_scopes: boolean;
    prompt: string;
    callback: (response: { access_token?: string; scope?: string }) => void;
    error_callback: () => void;
  }): { requestAccessToken: () => void };
};

const peoplePage = z.object({
  connections: z
    .array(
      z.object({
        names: z.array(z.object({ displayName: z.string().optional() })).optional(),
        phoneNumbers: z.array(z.object({ value: z.string().optional() })).optional(),
      }),
    )
    .optional(),
  nextPageToken: z.string().optional(),
});

function authorize(clientId: string) {
  return new Promise<string>((resolve, reject) => {
    const auth = (window as Window & { google?: { accounts: { oauth2: GoogleAuth } } }).google?.accounts
      .oauth2;
    const denied = () => reject(new Error("Google access wasn’t granted. Try again or use a vCard file."));
    if (!auth) return denied();
    auth
      .initTokenClient({
        client_id: clientId,
        scope,
        include_granted_scopes: false,
        prompt: "select_account",
        callback: ({ access_token, scope: granted }) => {
          if (access_token && granted?.split(" ").includes(scope)) resolve(access_token);
          else denied();
        },
        error_callback: denied,
      })
      .requestAccessToken();
  });
}

// Short-lived browser authorization. Never send the access token to the wedding server.
export async function googleContacts(clientId: string, signal: AbortSignal) {
  const token = await authorize(clientId);
  const people: Contact[] = [];
  const url = new URL("https://people.googleapis.com/v1/people/me/connections");
  url.searchParams.set("personFields", "names,phoneNumbers");
  url.searchParams.set("pageSize", "1000");
  url.searchParams.set("fields", "connections(names(displayName),phoneNumbers(value)),nextPageToken");
  while (true) {
    signal.throwIfAborted();
    const response = await fetch(url, {
      headers: { Authorization: "Bearer " + token },
      cache: "no-store",
      signal,
      redirect: "error",
    });
    if (!response.ok) throw new Error("Couldn’t load Google Contacts. Reconnect or import a vCard file.");
    const page = peoplePage.parse(await response.json());
    for (const person of page.connections ?? []) {
      const entry = contact(
        person.names?.[0]?.displayName ?? "",
        person.phoneNumbers?.map((n) => n.value ?? "") ?? [],
      );
      if (entry.name || entry.phones.length) people.push(entry);
    }
    if (!page.nextPageToken) break;
    url.searchParams.set("pageToken", page.nextPageToken);
  }
  return people;
}
