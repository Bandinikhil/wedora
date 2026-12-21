// Loaded only in the disposable Next.js child process. No live provider requests.
import { appendFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";

const original = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (url.hostname !== "api.resend.com") return original(input, init);
  const request = new Request(input, init);
  if (
    url.pathname !== "/emails" || request.method !== "POST" ||
    request.headers.get("authorization") !== "Bearer re_test_only"
  ) return new Response(null, { status: 401 });
  const mail = await request.json();
  if (mail.to[0] === "blocked@example.com") {
    return Response.json(
      { message: "You can only send testing emails to your own email address (private@example.com)." },
      { status: 403 },
    );
  }
  if (mail.to[0] === "invalid@example.com") return Response.json({});
  await appendFile(process.env.MOCK_EMAIL_FILE, JSON.stringify(mail) + "\n", { mode: 0o600 });
  if (mail.to[0] === "delayed@example.com") {
    // Let the test revoke the pending invitation before the provider replies.
    while (!existsSync(process.env.MOCK_EMAIL_FILE + ".release")) {
      await delay(25, undefined, { signal: request.signal });
    }
  }
  return Response.json({ id: "synthetic-message-id" });
};
