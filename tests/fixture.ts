import { fork } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:net";
import { expect, test as base } from "@playwright/test";

import { MongoMemoryReplSet } from "mongodb-memory-server-core";

// Each test gets a fresh auth singleton, rate limiter and database. Never use .env's Atlas URI.
export const test = base.extend<{
  mongo: MongoMemoryReplSet;
  appOrigin: string | null;
  localMail: boolean;
  mockEmail: boolean;
  mockPlaces: boolean;
  galleryPort: string;
  mockStorage: boolean;
  testRecipient: string;
  googleContactsId: string;
}>({
  googleContactsId: ["", { option: true }],
  testRecipient: ["", { option: true }],
  mockPlaces: [false, { option: true }],
  galleryPort: ["", { option: true }],
  mockStorage: [false, { option: true }],
  mockEmail: [false, { option: true }],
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
  baseURL: async (
    {
      mongo,
      appOrigin,
      localMail,
      mockEmail,
      mockPlaces,
      mockStorage,
      galleryPort,
      testRecipient,
      googleContactsId,
    },
    use,
    testInfo,
  ) => {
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
        execArgv: [
          ...(mockStorage ? ["--import", "./tests/storage-mock.mjs"] : []),
          ...(mockPlaces ? ["--import", "./tests/places-mock.mjs"] : []),
          ...(mockEmail ? ["--import", "./tests/resend-mock.mjs"] : []),
        ],
        env: {
          ...process.env,
          NODE_ENV: "production",
          R2_ACCOUNT_ID: "0".repeat(32),
          R2_GALLERY_ENABLED: "true",
          R2_BUCKET_NAME: galleryPort ? "gallery-test" : "wedora-gallery-dev",
          GALLERY_EMULATOR_PORT: galleryPort,
          R2_ACCESS_KEY_ID: "test",
          R2_SECRET_ACCESS_KEY: "test",
          GOOGLE_CONTACTS_CLIENT_ID: googleContactsId,
          GOOGLE_MAPS_API_KEY: mockPlaces ? "places_test_key" : "",
          GCS_BUCKET_NAME: mockStorage ? "test-pdfs" : "",
          ...(mockStorage && {
            MOCK_STORAGE_FILE: testInfo.outputPath("storage.log"),
            STORAGE_EMULATOR_HOST: "http://127.0.0.1:1",
          }),
          APP_URL: appOrigin ?? origin,
          AUTH_SECRET: randomBytes(32).toString("hex"),
          WEDORA_LOCAL_MAIL: String(localMail),
          RESEND_API_KEY: mockEmail ? "re_test_only" : "",
          RESEND_FROM_EMAIL: mockEmail ? "Vivahly <onboarding@resend.dev>" : "",
          RESEND_TEST_RECIPIENT: testRecipient,
          ...(mockEmail ? { MOCK_EMAIL_FILE: testInfo.outputPath("resend.jsonl") } : {}),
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
