import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

export function localDelivery(origin: string) {
  return (
    ["localhost", "127.0.0.1", "[::1]"].includes(new URL(origin).hostname) &&
    process.env.WEDORA_LOCAL_MAIL === "true"
  );
}

export function testSender() {
  return /@resend\.dev>?$/i.test(process.env.RESEND_FROM_EMAIL?.trim() ?? "");
}

export class TestRecipientError extends Error {
  constructor() {
    super("Resend’s test sender can only email the address registered with Resend. Use that address or configure a verified domain.");
  }
}

export function checkRecipient(to: string) {
  const allowed = process.env.RESEND_TEST_RECIPIENT?.trim().toLowerCase();
  if (testSender() && allowed && allowed !== to.toLowerCase()) throw new TestRecipientError();
}

type Message = { subject: string; text: string; html: string };

export async function deliver(origin: string, to: string, message: Message): Promise<"local" | "queued"> {
  if (localDelivery(origin)) {
    const dir = path.join(process.cwd(), ".next", "local-mail");
    await mkdir(dir, { recursive: true, mode: 0o700 });
    await writeFile(path.join(dir, randomUUID() + ".json"), JSON.stringify({ to, ...message }), {
      flag: "wx",
      mode: 0o600,
    });
    return "local";
  }
  const { RESEND_API_KEY, RESEND_FROM_EMAIL: from } = process.env;
  if (!RESEND_API_KEY || !from || process.env.WEDORA_LOCAL_MAIL === "true")
    throw new Error("Email unavailable");
  checkRecipient(to);
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(10000),
    headers: { Authorization: "Bearer " + RESEND_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [to], ...message }),
  });
  // Resend's error text can include the account address. Never forward it to a browser or log.
  if (response.status === 403 && testSender()) {
    const error = await response.json().catch(() => null);
    if (typeof error?.message === "string" && /only send testing emails/i.test(error.message))
      throw new TestRecipientError();
  }
  if (!response.ok) throw new Error("Email unavailable");
  const result = await response.json();
  if (typeof result?.id !== "string" || !result.id) throw new Error("Email unavailable");
  return "queued";
}
