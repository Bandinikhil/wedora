import { fork } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { createRequire } from "node:module";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";

// Run the built application against a fresh, loopback-only replica set.
// Let mongo.stop() handle shutdown after Ctrl+C has stopped Next.js.
const offline = process.argv.includes("--local-mail");
const mongo = await MongoMemoryReplSet.create({ replSet: { count: 1, spawn: { detached: true } } });
try {
  const host = "127.0.0.1";
  const port = "3100";
  const cli = createRequire(import.meta.url).resolve("next/dist/bin/next");
  const app = fork(cli, ["start", "--hostname", host, "--port", port], {
    env: {
      ...process.env,
      NODE_ENV: "production",
      APP_URL: "http://" + host + ":" + port,
      MONGODB_URI: mongo.getUri(),
      MONGODB_DB_NAME: "wedora_review",
      AUTH_SECRET: randomBytes(32).toString("hex"),
      // Next loads the configured Resend sender from .env unless explicitly reviewing offline.
      ...(offline ? { WEDORA_LOCAL_MAIL: "true", RESEND_API_KEY: "", RESEND_FROM_EMAIL: "" } : {}),
    },
  });
  const stop = () => app.kill("SIGTERM");
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  console.log("Disposable review database. Press Ctrl+C to stop.");
  console.log(offline ? "Read emails in .next/local-mail/." : "Using configured email delivery. Invitations may send real emails.");
  const [code] = await once(app, "exit");
  process.exitCode = code ?? 0;
} finally {
  await mongo.stop();
}
