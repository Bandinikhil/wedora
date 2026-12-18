import { fork } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:net";
import { expect, test as base } from "@playwright/test";

import { MongoMemoryReplSet } from "mongodb-memory-server-core";

// Each test gets a fresh auth singleton, rate limiter and database. Never use .env's Atlas URI.
export const test = base.extend<{ mongo: MongoMemoryReplSet; appOrigin: string | null; localMail: boolean }>({
  localMail: [true, { option: true }],
  appOrigin: [null, { option: true }],
  mongo: [
    async ({}, use) => {
      const mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
      try {
        await use(mongo);
      } finally {
        await mongo.stop();
      }
    },
    { timeout: 120_000 },
  ],
  baseURL: async ({ mongo, appOrigin, localMail }, use) => {
    const host = "127.0.0.1";
    const listener = createServer().listen(0, host);
    await once(listener, "listening");
    const address = listener.address();
    listener.close();
    if (!address || typeof address === "string") throw new Error("No test port");
    const origin = `http://${host}:${address.port}`;
    const app = fork(
      require.resolve("next/dist/bin/next"),
      ["start", "--hostname", host, "--port", String(address.port)],
      {
        env: {
          ...process.env,
          NODE_ENV: "production",
          APP_URL: appOrigin ?? origin,
          AUTH_SECRET: randomBytes(32).toString("hex"),
          WEDORA_LOCAL_MAIL: String(localMail),
          RESEND_API_KEY: "",
          RESEND_FROM_EMAIL: "",
          MONGODB_URI: mongo.getUri(),
          MONGODB_DB_NAME: "wedora_test",
        },
      },
    );
    try {
      await expect
        .poll(async () =>
          fetch(origin).then(
            (r) => r.ok,
            () => false,
          ),
        )
        .toBe(true);
      await use(origin);
    } finally {
      if (app.exitCode === null && app.signalCode === null) {
        const exited = once(app, "exit");
        app.kill();
        await exited;
      }
    }
  },
});

// Use installed Chrome by default. Set PLAYWRIGHT_CHANNEL=chromium for Playwright Chromium.
test.use({ channel: process.env.PLAYWRIGHT_CHANNEL ?? "chrome" });
