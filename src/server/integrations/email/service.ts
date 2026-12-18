import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

export function localDelivery(origin: string) {
  return (
    ["localhost", "127.0.0.1", "[::1]"].includes(new URL(origin).hostname) &&
    (process.env.WEDORA_LOCAL_MAIL === "true" ||
      (process.env.NODE_ENV === "development" && !process.env.RESEND_API_KEY))
  );
}

export async function deliver(origin: string, to: string, subject: string, text: string) {
  if (localDelivery(origin)) {
    const dir = path.join(process.cwd(), ".next", "local-mail");
    await mkdir(dir, { recursive: true, mode: 0o700 });
    await writeFile(path.join(dir, randomUUID() + ".json"), JSON.stringify({ to, subject, text }), {
      flag: "wx",
      mode: 0o600,
    });
    return "Saved to the local outbox. No email was sent.";
  }
  const { RESEND_API_KEY, RESEND_FROM_EMAIL: from } = process.env;
  if (!RESEND_API_KEY || !from || process.env.WEDORA_LOCAL_MAIL === "true")
    throw new Error("Email unavailable");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    signal: AbortSignal.timeout(10000),
    headers: { Authorization: "Bearer " + RESEND_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [to], subject, text }),
  });
  if (!response.ok || !(await response.json()).id) throw new Error("Email unavailable");
  return "Email queued by Resend.";
}
