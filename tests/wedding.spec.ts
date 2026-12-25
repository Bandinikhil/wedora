import { randomUUID, createHash } from "node:crypto";
import { readdir, readFile, mkdir, writeFile } from "node:fs/promises";
import { expect, type APIRequestContext, type Page } from "@playwright/test";
import { MongoClient } from "mongodb";
import { test } from "./fixture";

test.use({ launchOptions: { args: ["--disable-gpu"] } });
const password = "wedding-test-passphrase";
const auth = "/api/v1/auth";
const api = "/api/v1";
const wedding = {
  bride: "Isha",
  groom: "Arjun",
  name: "Arjun & Isha's Wedding",
  city: "Pune",
  date: null,
  events: ["Haldi", "Wedding", "Tea"],
};
const address = () => randomUUID().slice(0, 10) + "@example.com";
async function account(request: APIRequestContext, email = address(), name = "Isha Rao") {
  const data = { email, name, password };
  expect((await request.post(auth + "/sign-up/email", { data })).status()).toBe(200);
  expect((await request.post(auth + "/sign-in/email", { data })).status()).toBe(200);
  return email;
}

async function latestLink(email: string, subject = "invitation", exclude: string[] = []) {
  const dir = ".next/local-mail";
  const messages = await Promise.all(
    (await readdir(dir)).map(async (file) => {
      const item = JSON.parse(await readFile(dir + "/" + file, "utf8"));
      return item.to === email && item.subject.includes(subject)
        ? (item.text.match(/http[^\s]+/)[0] as string)
        : null;
    }),
  );
  const links = messages.filter((url): url is string => !!url && !exclude.includes(url));
  expect(links).toHaveLength(1);
  return links[0];
}

async function screenshot(page: Page, key: string) {
  for (const [suffix, width, height] of [
    ["D", 1440, 1024],
    ["T", 820, 1000],
    ["M", 390, 884],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(
        Array.from(document.images).map((el) => {
          el.loading = "eager";
          return el.decode();
        }),
      );
    });
    expect(await page.evaluate(() => document.documentElement.scrollWidth), key + suffix).toBeLessThanOrEqual(
      width,
    );
    if (process.env.WEDORA_SCREENSHOTS && suffix !== "T") {
      await mkdir(process.env.WEDORA_SCREENSHOTS, { recursive: true });
      await page.evaluate(() => {
        window.scrollTo(0, 0);
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      });
      const fullHeight = await page.evaluate(() => document.documentElement.scrollHeight);
      await page.setViewportSize({ width, height: fullHeight });
      await page.evaluate(
        () =>
          new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
      );
      await page.screenshot({ path: process.env.WEDORA_SCREENSHOTS + "/" + key + suffix + ".png" });
      await page.setViewportSize({ width, height });
    }
  }
}
test("private routing, draft, creation, dashboard, scheduling and family journey", async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(90000);
  page.setDefaultTimeout(6000);
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error")
      errors.push(msg.text() + " " + new URL(msg.location().url || baseURL!).pathname);
  });
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/settings/members");
  await expect(page).toHaveURL("/sign-in");
  await account(page.request);
  await page.goto("/sign-in?next=https://example.org/");
  await expect(page).toHaveURL("/onboarding");
  await screenshot(page, "02");
  await button("Create a wedding").click();
  await page.getByLabel("Bride's name").fill("Isha");
  await page.getByLabel("Groom's name").fill("Arjun");
  await expect(page.getByLabel("Wedding name")).toHaveValue(wedding.name);
  await page.getByLabel("Wedding name").fill("Arjun & Isha’s Wedding");
  await page.getByLabel("Bride's name").fill("Isha Rao");
  await expect(page.getByLabel("Wedding name")).toHaveValue("Arjun & Isha’s Wedding");
  await page.getByLabel("Bride's name").fill("Isha");
  await page.getByLabel("Wedding city").fill("Pune");
  await button("Continue").click();
  await expect(page.getByLabel("Wedding date")).toBeVisible();
  await page.getByLabel("Wedding date").fill("2028-02-16");
  await screenshot(page, "03");
  await button("Continue").click();
  await button("Reception").click();
  await page.getByLabel(/Add custom event/).fill(" HALDI ");
  await button("Add").click();
  await expect(page.locator("main [role=alert]")).toContainText("already");
  await page.getByLabel(/Add custom event/).fill("Family lunch");
  await button("Add").click();
  await button("Remove Family lunch").click();
  await screenshot(page, "04");
  await page.getByLabel(/Add custom event/).fill("Family lunch");
  await button("Add").click();
  await page.goBack();
  await expect(page.getByLabel("Wedding city")).toHaveValue("Pune");
  await page.reload();
  await expect(page.getByLabel("Wedding name")).toHaveValue("Arjun & Isha’s Wedding");
  await button("Continue").click();
  await expect(button("Reception")).toHaveAttribute("aria-pressed", "false");
  await button("Create wedding").click();
  await expect(page.getByRole("heading", { name: /workspace is ready/ })).toBeVisible();
  await screenshot(page, "05");
  await page.getByRole("link", { name: "Go to dashboard" }).click();
  await expect(page).toHaveURL("/dashboard");
  await page.reload();
  await expect(page.getByRole("heading", { name: "Family lunch" })).toBeVisible();
  await screenshot(page, "06");
  await button("Isha").click();
  await page.getByRole("link", { name: "Edit wedding details" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await button("Add celebration").click();
  await page.getByLabel("Celebration name").fill("Lunch reception");
  await page.getByLabel("Venue").fill("Garden hall");
  await page.getByLabel("Date", { exact: true }).fill("2028-02-17");
  await page.getByRole("dialog").getByRole("button", { name: "Add celebration" }).click();
  await expect(page.getByRole("heading", { name: "Lunch reception" })).toBeVisible();
  await page.getByRole("link", { name: /Planned celebrations/ }).click();
  await expect(page.getByText(/Up next/)).toContainText("Lunch reception");
  await page.setViewportSize({ width: 1440, height: 1024 });
  await button("Edit wedding details").click();
  await page.getByLabel("Wedding city").fill("Mumbai");
  await button("Save changes").click();
  await expect(page.getByText("Mumbai", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Manage members" }).click();
  await button("Invite member").click();
  const email = address();
  await page.getByLabel("Email address").fill(email);
  await screenshot(page, "07A");
  await button("Send invitation").click();
  await expect(page.getByRole("status")).toContainText("local outbox");
  await expect(page.getByText("Pending invitations (1)")).toBeVisible();
  const link = await latestLink(email);
  const guest = await browser.newPage({ baseURL, viewport: { width: 390, height: 884 } });
  guest.setDefaultTimeout(6000);
  guest.on("pageerror", (err) => errors.push(err.message));
  await guest.goto(link);
  await guest.getByRole("link", { name: "Create an account" }).click();
  await guest.getByLabel("Your name").fill("Asha Rao");
  await guest.getByLabel("Email address").fill(email);
  await guest.locator("input[name=password]").fill(password);
  await guest.getByRole("button", { name: "Create account" }).click();
  await expect(guest.getByText("Sign in to continue")).toBeVisible();
  await guest.getByLabel("Email address").fill(email);
  await guest.locator("input[name=password]").fill(password);
  await guest.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect.poll(() => guest.url() === link).toBe(true);
  await guest.getByRole("button", { name: "Send verification email" }).click();
  await expect(guest.getByRole("status")).toContainText("local outbox");
  await guest.goto(await latestLink(email, "Verify"));
  await expect(guest.getByRole("button", { name: "Accept invitation" })).toBeVisible();
  await screenshot(guest, "05B");
  await guest.goto("/onboarding");
  await guest.getByRole("button", { name: "Join a wedding" }).click();
  await screenshot(guest, "05A");
  await guest.getByLabel("Wedding invitation link").fill(link);
  await guest.getByRole("button", { name: "View invitation" }).click();
  await guest.getByRole("button", { name: "Accept invitation" }).click();
  await expect(guest).toHaveURL("/dashboard");
  await expect(guest.getByRole("button", { name: "Invite family member" })).toHaveCount(0);
  await guest.goto("/settings/members");
  await expect(guest.getByText("Pending invitations")).toHaveCount(0);
  await expect(guest.getByText("Active members (2)")).toBeVisible();
  await page.reload();
  await button("Change role").click();
  await page.getByLabel(/manager/i).check();
  await button("Save changes").click();
  await expect(page.getByText(/^manager$/i)).toBeVisible();
  await button("Invite").click();
  await page.getByLabel("Email address").fill("family@example.com");
  await button("Send invitation").click();
  await expect(page.getByText("Pending invitations (1)")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Pending invitations (1)")).toBeVisible();
  await screenshot(page, "07");
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Dashboard" }).click();
  await expect(page).toHaveURL("/dashboard");
  await expect(page.getByRole("heading", { name: "Planned celebrations" })).toBeVisible();
  await screenshot(page, "06-family");
  await page.getByRole("button", { name: "IR Isha" }).or(button("Isha")).click();
  await button("Sign out").click();
  await expect(page).toHaveURL("/");
  await guest.close();
  expect(errors).toEqual([]);
});

function client(request: APIRequestContext, origin: string) {
  return async (path: string, data: unknown = {}, method = "POST") =>
    request.fetch(api + path, { headers: { origin }, data, method });
}

test("atomic creation, validation, undecided date, sign-in routing and tenant boundaries", async ({
  page,
  request,
  baseURL,
  mongo,
}) => {
  const owner = client(page.request, baseURL!);
  expect((await owner("/weddings", wedding)).status()).toBe(401);
  const email = await account(page.request);
  expect((await client(page.request, "https://elsewhere.example")("/weddings", wedding)).status()).toBe(403);
  for (const patch of [
    { events: [] },
    { events: ["Tea", " tea "] },
    { date: "2027-02-29" },
    { bride: "  " },
    { role: "admin" },
  ]) {
    expect((await owner("/weddings", { ...wedding, ...patch })).status()).toBe(400);
  }
  const results = await Promise.all([owner("/weddings", wedding), owner("/weddings", wedding)]);
  expect(results.map((r) => r.status()).sort()).toEqual([201, 409]);
  const { id } = await results.find((r) => r.ok())!.json();
  const path = "/weddings/" + id;
  const data = await (await page.request.get(api + path + "/dashboard")).json();
  expect(data.wedding.date).toBeNull();
  expect(data.countdown).toBeNull();
  expect(data.events.map((event: { name: string }) => event.name)).toEqual(wedding.events);
  const dbClient = new MongoClient(mongo.getUri());
  try {
    const db = dbClient.db("wedora_test");
    expect(await db.collection("weddings").countDocuments()).toBe(1);
    expect(await db.collection("events").countDocuments()).toBe(3);
    expect(await db.collection("wedding_members").countDocuments()).toBe(1);
    expect((await db.collection("weddings").findOne({}))?.published).toBe(false);
  } finally {
    await dbClient.close();
  }
  await page.goto("/onboarding");
  await expect(page).toHaveURL("/dashboard");
  await expect(page.getByText("Undecided", { exact: true })).toBeVisible();
  await owner("/auth/sign-out");
  await page.goto("/sign-in");
  await page.getByLabel("Email address").fill(email);
  await page.locator("input[name=password]").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("/dashboard");
  const admin = path + "/members/" + data.members[0].id;
  expect((await owner(admin, { role: "member" }, "PATCH")).status()).toBe(404);
  expect((await owner(admin, {}, "DELETE")).status()).toBe(404);
  const other = client(request, baseURL!);
  await account(request);
  const { id: otherId } = await (await other("/weddings", wedding)).json();
  for (const suffix of ["", "/members", "/events", "/dashboard"]) {
    expect((await request.get(api + path + suffix)).status()).toBe(404);
  }
  expect((await request.get(api + "/events/" + data.events[0].id)).status()).toBe(404);
  expect(
    (
      await other(
        "/events/" + data.events[0].id,
        { name: "Updated", date: null, time: null, venue: "" },
        "PATCH",
      )
    ).status(),
  ).toBe(404);
  expect((await other(path + "/members/invite", { email: address(), role: "member" })).status()).toBe(404);
  expect(
    (await other("/weddings/" + otherId + "/members/" + data.members[0].id, {}, "DELETE")).status(),
  ).toBe(404);
});

test("single-use invitations, recipient checks, expiry, role restrictions and removal", async ({
  page,
  request,
  baseURL,
  mongo,
}) => {
  test.setTimeout(60000);
  const owner = client(request, baseURL!);
  await account(request);
  const { id } = await (await owner("/weddings", wedding)).json();
  const path = "/weddings/" + id;
  const invite = (email: string, role = "manager") => owner(path + "/members/invite", { email, role });
  const recipient = client(page.request, baseURL!);
  const email = address();
  await account(page.request, email);
  const links: string[] = [];
  async function next() {
    const link = await latestLink(email, "invitation", links);
    links.push(link);
    const token = link.split("/").at(-1)!;
    return { link, token, action: (verb: string) => recipient("/member-invitations/" + token + "/" + verb) };
  }
  expect((await invite(email, "admin")).status()).toBe(400);
  const initial = await invite(email);
  expect(initial.status()).toBe(201);
  const management = path + "/members/invitations/" + (await initial.json()).id;
  expect((await invite(email)).status()).toBe(409);
  const first = await next();
  expect(
    (
      await recipient("/member-invitations/resolve", {
        url: first.link.replace(baseURL!, "https://other.example"),
      })
    ).status(),
  ).toBe(400);
  expect((await first.action("accept")).status()).toBe(403);
  const wrong = await request.get(first.link);
  expect(await wrong.text()).not.toContain(wedding.name);
  expect((await owner("/member-invitations/" + first.token + "/accept")).status()).toBe(403);
  await page.goto(first.link);
  await expect(page.getByText("Verify your email to continue")).toBeVisible();
  expect((await first.action("verify")).status()).toBe(200);
  await page.goto(await latestLink(email, "Verify"));
  await expect(page.getByRole("button", { name: "Accept invitation" })).toBeVisible();
  const dbClient = new MongoClient(mongo.getUri());
  try {
    const db = dbClient.db("wedora_test");
    const rows = db.collection("member_invitations");
    const doc = await rows.findOne({ email });
    expect(doc?.token_hash === createHash("sha256").update(first.token).digest("hex")).toBe(true);
    expect(JSON.stringify(doc).includes(first.token)).toBe(false);
    expect(doc!.expires_at - doc!.created_at).toBe(7 * 86400000);
    await rows.updateOne({ email }, { $set: { expires_at: new Date(0) } });
    expect((await first.action("accept")).status()).toBe(410);
    await page.reload();
    await expect(page.getByText("This invitation has expired")).toBeVisible();
    expect((await owner(management)).status()).toBe(200);
    const replacement = await next();
    expect((await first.action("decline")).status()).toBe(410);
    expect((await owner(management, {}, "DELETE")).status()).toBe(200);
    expect((await replacement.action("accept")).status()).toBe(410);
    await page.goto(replacement.link);
    await expect(page.getByText("Invitation unavailable")).toBeVisible();
    await page.getByRole("link", { name: "Back to home" }).click();
    await expect(page).toHaveURL("/");
    expect((await invite(email)).status()).toBe(201);
    const declined = await next();
    expect((await declined.action("decline")).status()).toBe(200);
    expect((await declined.action("accept")).status()).toBe(410);
    await page.goto(declined.link);
    await expect(page.getByText("Invitation declined")).toBeVisible();
    expect((await invite(email)).status()).toBe(201);
    const accepting = await next();
    const race = await Promise.all([accepting.action("accept"), accepting.action("accept")]);
    expect(race.map((r) => r.status()).sort()).toEqual([200, 410]);
    expect((await recipient("/weddings", wedding)).status()).toBe(409);
    expect((await accepting.action("accept")).status()).toBe(410);
    const members = (await (await page.request.get(api + path + "/members")).json()).members;
    const self = members.find((m: { self: boolean }) => m.self);
    expect(self.role).toBe("manager");
    for (const role of ["manager", "member"]) {
      expect((await owner(path + "/members/" + self.id, { role }, "PATCH")).status()).toBe(200);
      expect((await recipient(path + "/events", {})).status()).toBe(403);
      expect((await recipient(path + "/members/invite", { email: address(), role: "member" })).status()).toBe(
        403,
      );
      expect((await recipient(path + "/members/" + self.id, {}, "DELETE")).status()).toBe(403);
      expect((await recipient(path, {}, "PATCH")).status()).toBe(403);
    }
    expect((await owner(path + "/members/" + self.id, {}, "DELETE")).status()).toBe(200);
    expect((await page.request.get(api + path + "/dashboard")).status()).toBe(404);
    await page.goto("/dashboard");
    await expect(page).toHaveURL("/onboarding");
    expect((await invite(email)).status()).toBe(201);
    const final = await next();
    const concurrent = await Promise.all([recipient("/weddings", wedding), final.action("accept")]);
    expect(concurrent.filter((r) => r.ok())).toHaveLength(1);
    expect(concurrent.find((r) => !r.ok())?.status()).toBe(409);
    expect(await db.collection("wedding_members").countDocuments({ status: "active" })).toBe(2);
  } finally {
    await dbClient.close();
  }
});

test("wrong account can switch while preserving the invitation and existing members cannot join again", async ({
  request,
  page,
  baseURL,
}) => {
  const owner = client(page.request, baseURL!);
  const recipient = client(request, baseURL!);
  await account(page.request);
  const { id } = await (await owner("/weddings", wedding)).json();
  const email = await account(request);
  const created = await recipient("/weddings", { ...wedding, name: "Another family" });
  expect(created.status()).toBe(201);
  expect((await owner("/weddings/" + id + "/members/invite", { email, role: "member" })).status()).toBe(201);
  const link = await latestLink(email);
  await page.goto(link);
  await expect(page.getByRole("heading", { name: "Signed in with a different email" })).toBeVisible();
  await expect(page.getByText(email)).toHaveCount(0);
  await page.getByRole("button", { name: "Switch account" }).click();
  await page.getByLabel("Email address").fill(email);
  await page.locator("input[name=password]").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect.poll(() => page.url() === link).toBe(true);
  await expect(page.getByRole("heading", { name: "You already belong to a wedding" })).toBeVisible();
  await page.getByRole("link", { name: "Go to dashboard" }).click();
  await expect(page.getByRole("heading", { name: "Another family" })).toBeVisible();
});

test("changing admins in another tab discards open wedding and invitation forms", async ({
  request, page, context, baseURL,
}) => {
  const email = await account(request, address(), "Second Admin");
  const second = client(request, baseURL!);
  expect((await second("/weddings", { ...wedding, name: "Second wedding", city: "Goa" })).status()).toBe(201);
  await account(page.request);
  const first = client(page.request, baseURL!);
  expect((await first("/weddings", wedding)).status()).toBe(201);
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Edit wedding details" }).click();
  await page.getByLabel("Wedding city").fill("Private draft");
  const members = await context.newPage();
  await members.goto("/settings/members");
  await members.getByRole("button", { name: "Invite member" }).click();
  await members.getByLabel("Email address").fill(address());

  // End the session without a browser logout notification, as happens on expiry.
  expect((await first("/auth/sign-out")).status()).toBe(200);
  const login = await context.newPage();
  await login.goto("/sign-in");
  await login.getByLabel("Email address").fill(email);
  await login.locator("input[name=password]").fill(password);
  await login.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(login).toHaveURL("/dashboard");
  await page.bringToFront();
  await expect(page.locator("main h1")).toHaveText("Second wedding");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Edit wedding details" }).click();
  await expect(page.getByLabel("Wedding city")).toHaveValue("Goa");
  await members.bringToFront();
  await expect(members.locator("aside")).toContainText("Second wedding");
  await expect(members.getByRole("dialog")).toHaveCount(0);
  await members.getByRole("button", { name: "Invite member" }).click();
  await expect(members.getByLabel("Email address")).toHaveValue("");
});

test("Try again fetches restored wedding data on dashboard and onboarding", async ({
  page, baseURL, mongo,
}) => {
  await account(page.request);
  expect((await client(page.request, baseURL!)("/weddings", wedding)).status()).toBe(201);
  const dbClient = new MongoClient(mongo.getUri());
  try {
    const weddings = dbClient.db("wedora_test").collection("weddings");
    for (const [path, title] of [
      ["/dashboard", wedding.name],
      ["/onboarding?step=created", "Your wedding workspace is ready!"],
    ]) {
      await weddings.updateOne({}, { $set: { status: "unavailable" } });
      await page.goto(path);
      const retry = page.getByRole("button", { name: "Try again" });
      await expect(retry).toBeVisible();
      await weddings.updateOne({}, { $set: { status: "active" } });
      await retry.click();
      await expect(page.locator("main h1")).toHaveText(title);
    }
  } finally {
    await dbClient.close();
  }
});

test("verification cooldown survives reload, elapsed time and a competing request", async ({
  page, request, baseURL,
}) => {
  await account(request);
  const owner = client(request, baseURL!);
  const { id } = await (await owner("/weddings", wedding)).json();
  const email = await account(page.request);
  expect((await owner("/weddings/" + id + "/members/invite", { email, role: "member" })).status()).toBe(201);
  const link = await latestLink(email);
  await page.clock.install();
  await page.goto(link);
  const verify = "/member-invitations/" + link.split("/").at(-1) + "/verify";
  const recipient = client(page.request, baseURL!);
  expect((await recipient(verify)).status()).toBe(200);
  const limited = page.waitForResponse((r) => r.url().endsWith(verify));
  await page.getByRole("button", { name: "Send verification email" }).click();
  expect((await limited).status()).toBe(429);
  const countdown = page.getByRole("button", { name: /Resend in/ });
  await expect(countdown).toBeDisabled();
  await expect(page.locator("main [role=alert]")).toHaveCount(0);
  await page.reload();
  await expect(countdown).toBeDisabled();
  await page.clock.fastForward(180_000);
  await expect(page.getByRole("button", { name: "Resend verification email" })).toBeEnabled();
  await page.request.get(await latestLink(email, "Verify"));
  await page.getByRole("button", { name: "Resend verification email" }).click();
  await expect(page.getByRole("button", { name: "Accept invitation" })).toBeVisible();
});

test.describe("mail unavailable", () => {
  test.use({ localMail: false });
  test("failed delivery is visible on both screens and retries reuse one invitation", async ({
    page, baseURL,
  }) => {
    await account(page.request);
    const owner = client(page.request, baseURL!);
    const { id } = await (await owner("/weddings", wedding)).json();
    const path = "/weddings/" + id + "/members";
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    await page.goto("/dashboard");
    await button("Invite family member").click();
    await page.getByLabel("Email address").fill(address());
    await button("Send invitation").click();
    await expect(page.getByText(/Delivery could not be confirmed/)).toBeVisible();
    const rows = async () => (await (await page.request.get(api + path)).json()).invitations;
    const [row] = await rows();
    const retryPath = path + "/invitations/" + row.id;
    const response = page.waitForResponse((r) => r.url().endsWith(retryPath));
    await button("Retry delivery").click();
    expect((await response).status()).toBe(502);
    await button("Cancel").click();
    await expect(page.getByText(/0 pending invitations · 1 failed delivery/)).toBeVisible();
    await expect(page.getByText("Delivery failed", { exact: true }).filter({ visible: true })).toBeVisible();
    await page.setViewportSize({ width: 320, height: 800 });
    await expect(page.getByText("Delivery failed", { exact: true }).filter({ visible: true })).toBeVisible();
    await button("Retry").click();
    await expect(page.getByRole("dialog")).toContainText(row.email);
    await button("Cancel").click();
    await page.goto("/settings/members");
    await expect(page.getByText("Failed deliveries (1)")).toBeVisible();
    await expect(page.getByText("Delivery failed")).toBeVisible();
    expect(await rows()).toEqual([row]);
    // The original request and UI retry used two slots. Failures must still consume the budget.
    for (let attempt = 2; attempt < 15; attempt++) expect((await owner(retryPath)).status()).toBe(502);
    expect((await owner(retryPath)).status()).toBe(429);
  });

  test("an unsent invitation is recoverable and never reported as delivered", async ({
    request,
    baseURL,
  }) => {
    await account(request);
    const owner = client(request, baseURL!);
    const { id } = await (await owner("/weddings", wedding)).json();
    const path = "/weddings/" + id + "/members";
    const failed = await owner(path + "/invite", { email: address(), role: "member" });
    expect(failed.status()).toBe(502);
    expect((await failed.json()).error.code).toBe("MAIL_FAILED");
    const [row] = (await (await request.get(api + path)).json()).invitations;
    expect(row.delivery).toBe("failed");
    expect((await owner(path + "/invitations/" + row.id, {}, "DELETE")).status()).toBe(200);
  });
});

test("onboarding back, forward and deep links preserve the draft without skipping Continue", async ({ page }) => {
  await account(page.request);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/onboarding?step=celebrations");
  await expect(page).toHaveURL("/onboarding?step=details");
  await page.getByLabel("Bride's name").fill(wedding.bride);
  await page.getByLabel("Groom's name").fill(wedding.groom);
  await page.getByLabel("Wedding date").fill("2029-01-02");
  await page.getByLabel("Wedding city").fill(wedding.city);
  await expect(page).toHaveURL("/onboarding?step=details");
  await button("Back").click();
  await expect(page).toHaveURL("/onboarding");
  await button("Create a wedding").click();
  await expect(page.getByLabel("Wedding city")).toHaveValue(wedding.city);
  await button("Continue").click();
  const custom = page.getByLabel(/Add custom event/);
  await custom.fill("Family lunch");
  await button("Back").click();
  await expect(page).toHaveURL("/onboarding?step=details");
  await page.goBack();
  await expect(page).toHaveURL("/onboarding");
  await page.goForward();
  await button("Continue").click();
  await expect(custom).toHaveValue("Family lunch");
  await page.reload();
  await expect(custom).toHaveValue("Family lunch");
  await button("Add").click();
  await expect(custom).toHaveValue("");
  await expect(button("Remove Family lunch")).toBeVisible();
});

test("a lost creation response recovers the existing workspace on retry", async ({ page, mongo }) => {
  await account(page.request);
  await page.goto("/onboarding?step=details");
  await page.getByLabel("Bride's name").fill(wedding.bride);
  await page.getByLabel("Groom's name").fill(wedding.groom);
  await page.getByLabel(/haven’t decided/).check();
  await page.getByRole("button", { name: /Continue/ }).click();
  await page.route("**/api/v1/weddings", async (route) => {
    expect((await route.fetch()).status()).toBe(201);
    await route.abort();
  }, { times: 1 });
  const create = page.getByRole("button", { name: "Create wedding" });
  await create.click();
  await expect(page.getByText(/Couldn’t connect/)).toBeVisible();
  await create.click();
  await expect(page).toHaveURL("/dashboard");
  await expect(page.getByRole("heading", { name: wedding.name })).toBeVisible();
  expect(await page.evaluate(() => Object.keys(sessionStorage).some((k) => k.startsWith("wedora-draft-")))).toBe(false);
  const dbClient = new MongoClient(mongo.getUri());
  try {
    const db = dbClient.db("wedora_test");
    expect(await db.collection("weddings").countDocuments()).toBe(1);
    expect(await db.collection("wedding_members").countDocuments()).toBe(1);
    expect(await db.collection("events").countDocuments()).toBe(5);
  } finally {
    await dbClient.close();
  }
});

test("dashboard keeps a failed logout visible and permits retry", async ({ page, baseURL }) => {
  await account(page.request);
  await client(page.request, baseURL!)("/weddings", wedding);
  await page.goto("/dashboard");
  const menu = page.getByRole("button", { name: "Isha", exact: true });
  await menu.click();
  await page.route("**/api/v1/auth/sign-out", (route) => route.fulfill({
    status: 503, json: { message: "Temporarily unavailable" },
  }), { times: 1 });
  const logout = page.getByRole("button", { name: "Sign out" });
  await logout.click();
  await expect(page.getByText(/Couldn’t sign out/)).toBeVisible();
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await logout.click();
  await expect(page).toHaveURL("/");
  await page.goto("/dashboard");
  await expect(page).toHaveURL("/sign-in");
});

test("Up next advances in India time and event pages omit unrelated records", async ({ page, baseURL }) => {
  await account(page.request);
  const send = client(page.request, baseURL!);
  const path = "/weddings/" + (await (await send("/weddings", wedding)).json()).id;
  const email = address();
  expect((await send(path + "/members/invite", { email, role: "member" })).status()).toBe(201);
  const create = async (name: string, date: string, time: string | null) => {
    const result = await send(path + "/events", { name, date, time, venue: "" });
    expect(result.status()).toBe(201);
    return (await result.json()).id;
  };
  const date = "2030-03-01";
  const first = await create("Early lunch", date, "12:00");
  await create("Evening tea", date, "16:00");
  await create("Untimed party", date, null);
  await create("Day two", "2030-03-02", "09:00");
  const detail = await (await page.request.get("/events/" + first)).text();
  expect(detail).toContain("Early lunch");
  expect(detail).not.toContain("Evening tea");
  expect(detail).not.toContain(email);
  await page.clock.install({ time: new Date("2030-03-01T06:29:00Z") });
  await page.goto("/dashboard");
  const next = page.getByText(/Up next/);
  await expect(next).toContainText("Early lunch");
  await page.clock.fastForward(3 * 60000);
  await expect(next).toContainText("Evening tea");
  await page.clock.fastForward(4 * 3600000);
  await expect(next).toContainText("Untimed party");
  await page.clock.fastForward(8 * 3600000);
  await expect(next).toContainText("Day two");
});

test("resend cooldown preserves the link and concurrent sends share a rolling limit", async ({
  request, baseURL, mongo,
}) => {
  await account(request);
  const owner = client(request, baseURL!);
  const { id } = await (await owner("/weddings", wedding)).json();
  const path = "/weddings/" + id + "/members";
  const invite = (email = address()) => owner(path + "/invite", { email, role: "member" });
  const email = address();
  const first = await invite(email);
  const resend = path + "/invitations/" + (await first.json()).id;
  const link = await latestLink(email);
  const dbClient = new MongoClient(mongo.getUri());
  try {
    const db = dbClient.db("wedora_test");
    const rows = db.collection("member_invitations");
    expect((await owner(resend)).status()).toBe(429);
    expect((await rows.findOne({ email }))?.token_hash).toBe(
      createHash("sha256").update(link.split("/").at(-1)!).digest("hex"),
    );
    expect((await invite(email)).status()).toBe(409);
    for (let i = 1; i < 14; i++) expect((await invite()).status()).toBe(201);
    const race = await Promise.all([invite(), invite()]);
    expect(race.map((r) => r.status()).sort()).toEqual([201, 429]);
    expect(await rows.countDocuments()).toBe(15);
    expect((await invite()).status()).toBe(429);
    // Let the rolling window and the original delivery's cooldown expire.
    await db.collection("weddings").updateOne({}, { $set: { invitation_attempts: Array(15).fill(new Date(0)) } });
    await rows.updateOne({ email }, { $set: { updated_at: new Date(0) } });
    expect((await owner(resend)).status()).toBe(200);
    expect(await latestLink(email, "invitation", [link])).not.toBe(link);
    expect((await db.collection("weddings").findOne({}))?.invitation_attempts).toHaveLength(15);
  } finally {
    await dbClient.close();
  }
});

test("workspace JSON limit applies to declared and streamed UTF-8 bytes", async ({ request, baseURL }) => {
  await account(request);
  const url = baseURL + api + "/weddings";
  const cookie = (await request.storageState()).cookies.map(({ name, value }) => name + "=" + value).join("; ");
  const headers = { origin: baseURL!, cookie, "content-type": "application/json" };
  const raw = JSON.stringify(wedding);
  expect((await fetch(url, { method: "POST", headers, body: raw.padEnd(16001) })).status).toBe(413);
  const body = new ReadableStream({
    start(controller) {
      const bytes = new TextEncoder().encode(JSON.stringify({ name: "ह".repeat(6000) }));
      controller.enqueue(bytes.slice(0, 9000));
      controller.enqueue(bytes.slice(9000));
      controller.close();
    },
  });
  const streamed = { method: "POST", headers, body, duplex: "half" };
  expect((await fetch(url, streamed)).status).toBe(413);
  expect((await fetch(url, { method: "POST", headers, body: "{" })).status).toBe(400);
  expect((await fetch(url, { method: "POST", headers, body: raw.padEnd(16000) })).status).toBe(201);
});

test.describe("Resend test sender", () => {
  test.use({ localMail: false, mockEmail: true });

  test("invitation and verification email buttons lead to the correct private workspace", async ({
    page, request, baseURL,
  }, testInfo) => {
    const file = testInfo.outputPath("resend.jsonl");
    await mkdir(testInfo.outputDir, { recursive: true });
    const email = address();
    await account(request);
    const owner = client(request, baseURL!);
    const { id } = await (await owner("/weddings", wedding)).json();
    const path = "/weddings/" + id + "/members";
    const invitation = await owner(path + "/invite", { email, role: "member" });
    expect(invitation.status()).toBe(201);
    expect((await invitation.json()).message).toContain("queued for " + email);
    const [pending] = (await (await request.get(api + path)).json()).invitations;
    expect(pending.delivery).toBe("queued");

    async function emailLink(index: number, action: string) {
      const mail = JSON.parse((await readFile(file, "utf8")).trim().split("\n")[index]);
      expect(mail.to).toEqual([email]);
      expect(mail.from).toBe("Vivahly <onboarding@resend.dev>");
      expect(mail.subject).toContain("Vivahly");
      expect(mail.html).toContain(">Vivahly</div>");
      expect(mail.html).toContain(">" + action + "</a>");
      const link = mail.text.match(/http[^\s]+/)[0];
      expect(mail.html).toContain('href="' + link.replaceAll("&", "&amp;") + '"');
      expect(new URL(link).origin).toBe(baseURL);
      return link;
    }
    await account(page.request, email);
    await page.goto(await emailLink(0, "View invitation"));
    await page.getByRole("button", { name: "Send verification email" }).click();
    await expect(page.getByRole("status")).toContainText("Verification email queued");
    await expect(page.getByRole("button", { name: /Resend in/ })).toBeDisabled();
    const verification = await page.context().newPage();
    await verification.goto(await emailLink(1, "Verify email"));
    await expect(verification.getByRole("button", { name: "Accept invitation" })).toBeVisible();
    await verification.close();
    await page.bringToFront();
    // Headless browser contexts can keep both tabs focused.
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(page.getByRole("button", { name: "Accept invitation" })).toBeVisible();
    await page.getByRole("button", { name: "Accept invitation" }).click();
    await expect(page).toHaveURL("/dashboard");
    await expect(page.getByRole("heading", { name: wedding.name })).toBeVisible();
  });

  test("revocation during delivery prevents a stale send confirmation", async ({ request, baseURL }, info) => {
    await mkdir(info.outputDir, { recursive: true });
    await account(request);
    const owner = client(request, baseURL!);
    const { id } = await (await owner("/weddings", wedding)).json();
    const path = "/weddings/" + id + "/members";
    const sending = owner(path + "/invite", { email: "delayed@example.com", role: "member" });
    const rows = async () => (await (await request.get(api + path)).json()).invitations;
    await expect.poll(async () => (await rows())[0]?.delivery).toBe("processing");
    const [pending] = await rows();
    expect((await owner(path + "/invitations/" + pending.id, {}, "DELETE")).status()).toBe(200);
    await writeFile(info.outputPath("resend.jsonl.release"), "");
    const response = await sending;
    expect(response.status()).toBe(409);
    expect((await response.json()).error.code).toBe("INVITATION_CHANGED");
    expect(await rows()).toEqual([]);
  });

  test.describe("configured test recipient", () => {
    test.use({ testRecipient: "allowed@example.com" });

    test("blocks typos before reserving an invitation or exposing the configured address", async ({
      request, baseURL,
    }) => {
      await account(request);
      const owner = client(request, baseURL!);
      const { id } = await (await owner("/weddings", wedding)).json();
      const path = "/weddings/" + id + "/members";
      const wrong = await owner(path + "/invite", { email: "typo@example.com", role: "member" });
      expect(wrong.status()).toBe(400);
      expect(await wrong.text()).not.toContain("allowed@example.com");
      expect((await (await request.get(api + path)).json()).invitations).toEqual([]);
    });
  });

  test("corrects rejected recipients and keeps transient failures retryable", async ({ page, baseURL }, info) => {
    await mkdir(info.outputDir, { recursive: true });
    await account(page.request);
    const owner = client(page.request, baseURL!);
    const { id } = await (await owner("/weddings", wedding)).json();
    await page.goto("/settings/members?invite=1");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("Resend test mode");
    await dialog.getByLabel("Email address").fill("blocked@example.com");
    await dialog.getByRole("button", { name: "Send invitation" }).click();
    await expect(dialog.getByRole("alert")).toContainText("address registered with Resend");
    await expect(dialog).not.toContainText("private@example.com");
    await expect(dialog.getByLabel("Email address")).toBeEditable();
    const path = "/weddings/" + id + "/members";
    await dialog.getByLabel("Email address").fill("corrected@example.com");
    await dialog.getByRole("button", { name: "Send invitation" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByText("Pending invitations (1)")).toBeVisible();
    const malformed = await owner(path + "/invite", { email: "invalid@example.com", role: "manager" });
    expect(malformed.status()).toBe(502);
    const rows = (await (await page.request.get(api + path)).json()).invitations;
    expect(rows).toEqual([
      expect.objectContaining({ email: "invalid@example.com", delivery: "failed" }),
      expect.objectContaining({ email: "corrected@example.com", delivery: "queued" }),
    ]);
  });
});
