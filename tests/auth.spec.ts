import { fork } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:net";
import { expect, test as base, type APIRequestContext } from "@playwright/test";
import { MongoClient } from "mongodb";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";

// Each test gets a fresh auth singleton, rate limiter and database. Never use .env's Atlas URI.
const test = base.extend<{ mongo: MongoMemoryReplSet; appOrigin: string | null }>({
  appOrigin: [null, { option: true }],
  mongo: [async ({}, use) => {
    const mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    try {
      await use(mongo);
    } finally {
      await mongo.stop();
    }
  }, { timeout: 120_000 }],
  baseURL: async ({ mongo, appOrigin }, use) => {
    const host = "127.0.0.1";
    const listener = createServer().listen(0, host);
    await once(listener, "listening");
    const address = listener.address();
    listener.close();
    if (!address || typeof address === "string") throw new Error("No test port");
    const origin = `http://${host}:${address.port}`;
    const app = fork(require.resolve("next/dist/bin/next"), [
      "start", "--hostname", host, "--port", String(address.port),
    ], {
      env: {
        ...process.env,
        NODE_ENV: "production",
        APP_URL: appOrigin ?? origin,
        AUTH_SECRET: randomBytes(32).toString("hex"),
        MONGODB_URI: mongo.getUri(),
        MONGODB_DB_NAME: "wedora_test",
      },
    });
    try {
      await expect.poll(async () => fetch(origin).then(r => r.ok, () => false)).toBe(true);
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
const credentials = { email: "dev@example.com", password: "test-only-passphrase" };
const member = { ...credentials, name: "Asha" };
const auth = "/api/v1/auth";

async function registerAndSignIn(request: APIRequestContext) {
  expect((await request.post(`${auth}/sign-up/email`, { data: member })).status()).toBe(200);
  expect((await request.post(`${auth}/sign-in/email`, { data: credentials })).status()).toBe(200);
}

// Restart the existing member in place. Restarting the whole set also forces a
// replica-set reconfiguration, which can race MongoDB's own recovery.
async function restartDatabase(mongo: MongoMemoryReplSet) {
  await mongo.servers[0].start(true);
  const client = new MongoClient(mongo.getUri(), { serverSelectionTimeoutMS: 10_000 });
  try {
    await client.db().command({ ping: 1 });
  } finally {
    await client.close();
  }
}

test("mobile signup, signed-in redirect, logout, session revocation and returning sign-in", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await page.getByRole("link", { name: "Create your wedding" }).first().click();
  await expect(page).toHaveURL(/\/sign-in\?mode=signup$/);
  await expect(page).toHaveTitle(/Wedora/);
  await expect(page.getByRole("link", { name: "Wedora" })).toBeVisible();
  await page.getByLabel("Your name").fill("  Asha  ");
  await page.getByLabel("Email address").fill("Dev@Example.com");
  const password = page.locator('input[name="password"]');
  await password.fill(credentials.password);
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(password).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Hide password" }).click();
  await expect(password).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Sign in to continue" })).toBeVisible();
  await page.getByLabel("Email address").fill(credentials.email);
  await password.fill(credentials.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Signed in as Asha (dev@example.com)")).toBeVisible();
  await expect(page.getByRole("link", { name: "Create your wedding" })).toHaveCount(0);
  await page.goto("/sign-in");
  await expect(page).toHaveURL("/");
  const signedIn = await page.context().cookies();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("link", { name: "Sign in", exact: true })).toBeVisible();
  await page.context().addCookies(signedIn);
  expect(await (await page.request.get(`${auth}/get-session`)).json()).toBeNull();
  await page.getByRole("link", { name: "Sign in", exact: true }).click();
  await page.getByLabel("Email address").fill(credentials.email);
  await password.fill("incorrect password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.locator("form [role=alert]")).toContainText("incorrect");
  await expect(page.getByLabel("Email address")).toHaveValue(credentials.email);
  await expect(password).toHaveValue("");
  await password.fill(credentials.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
});

test("registration enforces password length and name limits on the server", async ({ request }) => {
  for (const invalid of [{ password: "12345678901" }, { name: "   " }, { name: "a".repeat(101) }]) {
    const response = await request.post(`${auth}/sign-up/email`, { data: { ...member, ...invalid } });
    expect(response.status()).toBe(400);
  }
  expect(await (await request.get(`${auth}/get-session`)).json()).toBeNull();
});

test("duplicate registration does not create another session", async ({ page }) => {
  expect((await page.request.post(`${auth}/sign-up/email`, { data: member })).status()).toBe(200);
  await page.goto("/sign-in?mode=signup");
  await page.getByLabel("Your name").fill(member.name);
  await page.getByLabel("Email address").fill(member.email.toUpperCase());
  await page.locator('input[name="password"]').fill(member.password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Sign in to continue" })).toBeVisible();
  expect(await (await page.request.get(`${auth}/get-session`)).json()).toBeNull();
});

test("a failed sign-out shows an error and allows another attempt", async ({ page }) => {
  await registerAndSignIn(page.request);
  await page.goto("/");
  await page.route("**/api/v1/auth/sign-out", route => route.abort(), { times: 1 });
  const signOut = page.getByRole("button", { name: "Sign out" });
  await signOut.click();
  await expect(page.locator("header [role=alert]")).toContainText("sign out");
  await expect(signOut).toBeEnabled();
  await signOut.click();
  await expect(page.getByRole("link", { name: "Sign in", exact: true }).first()).toBeVisible();
});

test("switching modes clears the password and restores masking", async ({ page }) => {
  await page.goto("/sign-in");
  const password = page.locator('input[name="password"]');
  await password.fill(credentials.password);
  await page.getByRole("button", { name: "Show password" }).click();
  await page.getByRole("link", { name: "Create an account" }).click();
  await expect(page.getByLabel("Your name")).toBeVisible();
  await expect(password).toHaveValue("");
  await expect(password).toHaveAttribute("type", "password");
  await expect(password).toHaveAttribute("autocomplete", "new-password");
});

test("an invalid email accepted by the browser gets a specific validation message", async ({ page }) => {
  await page.goto("/sign-in?mode=signup");
  await page.getByLabel("Your name").fill(member.name);
  await page.getByLabel("Email address").fill("dev@example");
  await page.locator('input[name="password"]').fill(member.password);
  await page.getByRole("button", { name: "Create account" }).click();
  const error = page.locator("form [role=alert]");
  await expect(error).toBeVisible();
  await expect(error).toContainText("valid email");
});

test("profile changes enforce the same name limits as registration", async ({ request, baseURL }) => {
  await registerAndSignIn(request);
  for (const name of ["   ", "a".repeat(101), null, 123]) {
    const response = await request.post(`${auth}/update-user`, {
      headers: { origin: baseURL! }, data: { name },
    });
    expect(response.status()).toBe(400);
  }
  const valid = await request.post(`${auth}/update-user`, {
    headers: { origin: baseURL! }, data: { name: "  Meera  " },
  });
  expect(valid.status()).toBe(200);
  expect((await (await request.get(`${auth}/get-session`)).json()).user.name).toBe("Meera");
});

test("sign-out clears the displayed identity in other tabs", async ({ page, context }) => {
  await registerAndSignIn(page.request);
  await page.goto("/");
  const other = await context.newPage();
  await other.goto("/");
  await expect(other.getByText(/Signed in as/)).toBeVisible();
  await page.bringToFront();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByText(/Signed in as/)).toHaveCount(0);
  await other.bringToFront();
  await expect(other.getByText(/Signed in as/)).toHaveCount(0);
});

test("a failed initial MongoDB connection recovers when the database returns", async ({ request, mongo }) => {
  await mongo.servers[0].stop({ doCleanup: false });
  const signIn = () => request.post(`${auth}/sign-in/email`, { data: credentials });
  expect((await signIn()).status()).toBe(503);
  await restartDatabase(mongo);
  const retry = await signIn();
  // The test database is empty, so a recovered server must reject the unknown account.
  expect(retry.status()).toBe(401);
  await registerAndSignIn(request);
});

test("the public home and sign-in pages remain available during a session lookup outage", async ({ request, mongo }) => {
  await registerAndSignIn(request);
  await mongo.servers[0].stop({ doCleanup: false });
  const pages = await Promise.all(["/", "/sign-in"].map(path => request.get(path)));
  expect(pages.map(response => response.status())).toEqual([200, 200]);
  for (const response of pages) {
    const html = await response.text();
    expect(html).toContain("You may still be signed in.");
    expect(html).not.toContain(member.email);
  }
  await restartDatabase(mongo);
  expect(await (await request.get("/")).text()).toContain(member.email);
});

test("a successful logout revokes the session even after a database interruption", async ({ page, mongo, baseURL }) => {
  test.setTimeout(60_000);
  await registerAndSignIn(page.request);
  const signedIn = await page.context().cookies();
  await mongo.servers[0].stop({ doCleanup: false });
  const logout = await page.request.post(`${auth}/sign-out`, { headers: { origin: baseURL! } });
  expect(logout.status()).toBe(503);
  expect(logout.headers()["set-cookie"]).toBeUndefined();
  await restartDatabase(mongo);
  const retry = await page.request.post(`${auth}/sign-out`, { headers: { origin: baseURL! } });
  expect(retry.status()).toBe(200);
  expect((await retry.json()).success).toBe(true);
  await page.context().addCookies(signedIn);
  const session = await page.request.get(`${auth}/get-session`);
  expect(session.status()).toBe(200);
  // Do not print a session token in the test report.
  expect((await session.json()) === null, "The pre-logout session is still valid").toBe(true);
});

test("new and existing emails receive the same registration response without a session", async ({ request }) => {
  for (const password of [member.password, "different-passphrase"]) {
    const result = await request.post(`${auth}/sign-up/email`, { data: { ...member, password } });
    expect(result.status()).toBe(200);
    expect(await result.json()).toEqual({ success: true });
    expect(result.headers()["set-cookie"]).toBeUndefined();
  }
  expect((await request.post(`${auth}/sign-in/email`, { data: credentials })).status()).toBe(200);
});

test("sign-out rejects untrusted origins without revoking the session", async ({ request }) => {
  await registerAndSignIn(request);
  const response = await request.post(`${auth}/sign-out`, { headers: { origin: "https://other.example" } });
  expect(response.status()).toBe(403);
  expect((await (await request.get(`${auth}/get-session`)).json()).user.email).toBe(member.email);
});

test("MongoDB expires abandoned sessions at their stored expiry date", async ({ request, mongo }) => {
  await registerAndSignIn(request);
  const client = new MongoClient(mongo.getUri());
  try {
    const sessions = client.db("wedora_test").collection("sessions");
    const indexes = await sessions.indexes();
    expect(indexes).toContainEqual(expect.objectContaining({ key: { expiresAt: 1 }, expireAfterSeconds: 0 }));
    expect((await sessions.findOne({}, { projection: { expiresAt: 1 } }))?.expiresAt).toBeInstanceOf(Date);
  } finally {
    await client.close();
  }
});

for (const appOrigin of ["", "http://wedora.example", "https://wedora.example/path"]) {
  test.describe(`production origin ${appOrigin || "missing"}`, () => {
    test.use({ appOrigin });
    test("rejects invalid configuration before issuing cookies", async ({ request }) => {
      const response = await request.post(`${auth}/sign-up/email`, { data: member });
      expect(response.status()).toBe(503);
      expect(response.headers()["set-cookie"]).toBeUndefined();
    });
  });
}

test.describe("HTTPS deployment", () => {
  test.use({ appOrigin: "https://wedora.example" });
  test("marks the session cookie Secure and HttpOnly", async ({ request }) => {
    const headers = { origin: "https://wedora.example" };
    const signup = await request.post(`${auth}/sign-up/email`, { headers, data: member });
    expect(signup.status()).toBe(200);
    const login = await request.post(`${auth}/sign-in/email`, { headers, data: credentials });
    expect(login.status()).toBe(200);
    const cookie = login.headersArray().find(({ name, value }) =>
      name.toLowerCase() === "set-cookie" && value.startsWith("__Secure-better-auth.session_token=")
    );
    const attributes = cookie?.value.split(";").slice(1).map(part => part.trim().toLowerCase());
    expect(attributes).toEqual(expect.arrayContaining(["secure", "httponly"]));
  });
});
