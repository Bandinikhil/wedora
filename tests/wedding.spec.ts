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
  await page.getByLabel("Venue name").fill("Garden hall");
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
  await page.getByRole("dialog").getByRole("link", { name: "Overview" }).click();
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
  expect((await other("/events/" + data.events[0].id + "/status", { status: "archived" }, "PATCH")).status()).toBe(404);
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
    const [event] = await (await page.request.get(api + path + "/events")).json();
    for (const role of ["manager", "member"]) {
      expect((await owner(path + "/members/" + self.id, { role }, "PATCH")).status()).toBe(200);
      if (role === "member") {
        const eventPath = "/events/" + event.id;
        expect((await recipient(path + "/events", {})).status()).toBe(403);
        expect((await recipient(eventPath, {}, "PATCH")).status()).toBe(403);
        for (const status of ["active", "archived"]) {
          expect((await recipient(eventPath + "/status", { status }, "PATCH")).status()).toBe(403);
        }
        await page.goto(eventPath + "?edit=1");
        await expect(page.locator("main h1")).toHaveText(event.name);
        await expect(page.getByRole("dialog")).toHaveCount(0);
        await expect(page.getByRole("button", { name: "Edit celebration" })).toHaveCount(0);
      }
      expect((await recipient(path + "/members/" + self.id, { role: "manager" }, "PATCH")).status()).toBe(403);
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

test("celebration editor, timeline, grid, archive and restore work across screen sizes", async ({
  page,
  baseURL,
}) => {
  test.setTimeout(90000);
  page.setDefaultTimeout(7000);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/events");
  await expect(page).toHaveURL("/sign-in");
  await account(page.request);
  const send = client(page.request, baseURL!);
  const id = (await (await send("/weddings", { ...wedding, events: ["Sangeet"] })).json()).id;
  const list = "/weddings/" + id + "/events";
  const [event] = await (await page.request.get(api + list)).json();
  const path = "/events/" + event.id;
  const input = { name: "Sangeet", date: "2035-02-13", time: "18:30", venue: "Courtyard" };
  for (const patch of [
    { endTime: "18:30" },
    { endTime: "17:30" },
    { date: null },
    { mapsLink: "javascript:alert(1)" },
    { mapsLink: "https://www.google.com.evil.test/maps/" },
    { status: "archived" },
  ]) {
    expect((await send(path, { version: 0, ...input, ...patch }, "PATCH")).status()).toBe(400);
  }
  await page.goto("/dashboard");
  await page.getByRole("link", { name: "Choose a date for Sangeet" }).click();
  await expect(page.getByLabel("Date", { exact: true })).toBeFocused();
  await page.getByLabel("Date", { exact: true }).fill(input.date);
  await page.keyboard.press("Escape");
  await button("Keep editing").click();
  await expect(page.getByLabel("Date", { exact: true })).toHaveValue(input.date);
  await button("Cancel").click();
  await button("Discard").click();
  await screenshot(page, "10A");
  await button("Add venue").click();
  await expect(page.getByLabel("Venue name")).toBeFocused();
  await page.getByLabel("Date", { exact: true }).fill(input.date);
  await page.getByLabel("Start time").fill(input.time);
  await page.getByLabel("End time").fill("17:00");
  await button("Save changes").click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("End time must be after");
  await page.getByLabel("End time").fill("22:00");
  await expect(page.getByRole("dialog").getByRole("alert")).toHaveCount(0);
  await page.getByLabel("Venue name").fill(input.venue);
  await page.getByLabel("Venue address").fill("Bengaluru");
  await page.getByLabel("Google Maps link").fill("https://maps.app.goo.gl/example");
  await page.getByLabel("Description").fill("Dinner and dancing");
  await page.getByLabel("Dress code").fill("Festive");
  const notes = "Private rehearsal reminder";
  await page.getByLabel("Private planning notes").fill(notes);
  await screenshot(page, "11A");
  await button("Save changes").click();
  await expect(page.getByText(notes)).toBeVisible();
  await page.reload();
  await expect(page.getByRole("link", { name: "Open in Google Maps" })).toHaveAttribute(
    "href",
    "https://maps.app.goo.gl/example",
  );
  await expect(page.getByText("Festive")).toBeVisible();
  await screenshot(page, "10");
  await page.getByRole("link", { name: "Celebrations", exact: true }).click();
  await expect(page).toHaveURL("/events");
  await screenshot(page, "09");
  await button("Grid").click();
  await expect(button("Grid")).toHaveAttribute("aria-pressed", "true");
  await screenshot(page, "09A");
  await button("More actions for Sangeet").click();
  await button("Archive celebration").click();
  await screenshot(page, "12");
  await page.getByRole("dialog").getByRole("button", { name: "Archive celebration" }).click();
  await expect(button("Add your first celebration")).toBeVisible();
  await screenshot(page, "13");
  expect((await page.request.get(api + path)).status()).toBe(404);
  expect((await send(path, input, "PATCH")).status()).toBe(404);
  expect((await send(list, input)).status()).toBe(409);
  expect(await (await page.request.get(api + list)).json()).toEqual([]);
  await button("View archived celebrations (1)").click();
  await screenshot(page, "12A");
  await button("Restore celebration").click();
  await page.getByRole("dialog").getByRole("button", { name: "Restore celebration" }).click();
  await expect(page.getByRole("status")).toContainText("restored");
  await button("Upcoming").click();
  await expect(page.getByRole("link", { name: "Sangeet" })).toBeVisible();
  expect(await (await page.request.get(api + path)).json()).toMatchObject({
    ...input,
    notes,
    endTime: "22:00",
  });
  expect(await (await page.request.get(api + list)).text()).not.toContain(notes);
  await button("Add celebration").click();
  await screenshot(page, "11");
  await page.getByLabel("Celebration name").fill("Sangeet");
  await page.getByRole("dialog").getByRole("button", { name: "Add celebration" }).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("already exists");
  await page.getByLabel("Celebration name").fill("Family prayers");
  await page.getByRole("dialog").getByRole("button", { name: "Add celebration" }).click();
  await expect(page.locator("main h1")).toHaveText("Family prayers");
  await page.getByRole("link", { name: "Previous" }).click();
  await expect(page.locator("main h1")).toHaveText("Sangeet");
});

test("schedule groups same-day events and filters completed, active and undecided dates", async ({
  page,
  baseURL,
}) => {
  await account(page.request, address(), "Nikhil Sharma");
  const send = client(page.request, baseURL!);
  const data = {
    ...wedding,
    bride: "Priya",
    groom: "Nikhil",
    name: "Nikhil & Priya’s Wedding",
    date: "2035-02-14",
    city: "Bengaluru",
    events: ["Satyanarayana Pooja"],
  };
  const { id } = await (await send("/weddings", data)).json();
  const path = "/weddings/" + id + "/events";
  for (const [name, date, time, venue] of [
    ["Reception", "2035-02-14", "19:00", ""],
    ["Wedding", "2035-02-14", "09:30", "Palace Grounds"],
    ["Sangeet", "2035-02-13", "18:30", "The Leela Palace"],
    ["Mehndi", "2035-02-12", "16:00", "Bride’s Residence"],
    ["Haldi", "2035-02-12", "10:00", "The Courtyard, Bengaluru"],
    ["Engagement", "2020-01-10", "12:00", "Taj West End"],
  ]) {
    expect(
      (await send(path, { name, date, time, venue, endTime: name === "Haldi" ? "11:00" : null })).status(),
    ).toBe(201);
  }
  await page.clock.install({ time: new Date("2035-02-12T05:00:00Z") });
  await page.goto("/dashboard");
  await expect(page.getByText(/Up next/)).toContainText("Haldi");
  await screenshot(page, "08");
  await page.getByRole("button", { name: "Open menu" }).click();
  const drawer = page.getByRole("dialog");
  await expect(drawer.getByText("Nikhil Sharma")).toBeVisible();
  if (process.env.WEDORA_SCREENSHOTS)
    await page.screenshot({ path: process.env.WEDORA_SCREENSHOTS + "/08AM.png" });
  await drawer.getByRole("link", { name: "Celebrations" }).click();
  const names = page.locator("main article h3");
  await expect(names).toHaveText([
    "Engagement",
    "Haldi",
    "Mehndi",
    "Sangeet",
    "Wedding",
    "Reception",
    "Satyanarayana Pooja",
  ]);
  await expect(page.getByRole("heading", { name: /12 February 2035/ })).toHaveCount(1);
  await screenshot(page, "09-full");
  await page.getByRole("button", { name: "Grid" }).click();
  await screenshot(page, "09A-full");
  await page.setViewportSize({ width: 320, height: 700 });
  await page.getByRole("button", { name: "Completed" }).click();
  await expect(names).toHaveText(["Engagement"]);
  await page.getByRole("button", { name: "Upcoming" }).click();
  await expect(names).toHaveText(["Haldi", "Mehndi", "Sangeet", "Wedding", "Reception"]);
  await page.clock.fastForward(31 * 60000);
  await expect(names).toHaveText(["Mehndi", "Sangeet", "Wedding", "Reception"]);
  await page.reload();
  await expect(page.getByRole("button", { name: "Grid" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Upcoming" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "More actions for Reception" }).click();
  await page.getByRole("link", { name: "Edit celebration" }).click();
  await expect(page.getByLabel("Celebration name")).toHaveValue("Reception");
  await page.getByRole("button", { name: "Cancel" }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole("button", { name: "More actions for Reception" }).click();
  await page.getByRole("button", { name: "Archive celebration" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Archive celebration" }).click();
  await expect(page.getByRole("status")).toContainText("archived");
  await expect(names).not.toContainText(["Reception"]);
});

test("Managers manage shared celebrations and lose write access on demotion", async ({
  request, page, baseURL,
}) => {
  const owner = client(request, baseURL!);
  await account(request);
  const { id } = await (await owner("/weddings", wedding)).json();
  const path = "/weddings/" + id;
  const email = await account(page.request, address(), "Mira");
  expect((await owner(path + "/members/invite", { email, role: "manager" })).status()).toBe(201);
  const manager = client(page.request, baseURL!);
  const invitation = "/member-invitations/" + (await latestLink(email)).split("/").at(-1);
  expect((await manager(invitation + "/verify")).status()).toBe(200);
  await page.goto(await latestLink(email, "Verify"));
  await expect(page.getByText(/As a manager, you can create/)).toBeVisible();
  await page.getByRole("button", { name: "Accept invitation" }).click();
  await expect(page).toHaveURL("/dashboard");

  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const dialog = page.getByRole("dialog");
  await expect(button("Edit wedding details")).toHaveCount(0);
  await expect(button("Invite family member")).toHaveCount(0);
  await button("Add celebration").click();
  await page.getByLabel("Celebration name").fill("Family brunch");
  await dialog.getByRole("button", { name: "Add celebration" }).click();
  await expect(page.locator("main h1")).toHaveText("Family brunch");

  // Managers can also edit an event created by the Admin.
  await page.goto("/dashboard");
  await page.getByRole("link", { name: "Choose a date for Haldi" }).click();
  await page.getByLabel("Date", { exact: true }).fill("2035-02-12");
  await button("Save changes").click();
  await expect(page.getByRole("status")).toContainText("updated");
  const [haldi] = await (await request.get(api + path + "/events")).json();
  expect(haldi).toMatchObject({ name: "Haldi", date: "2035-02-12" });
  const eventPath = "/events/" + haldi.id;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/events");
  await button("More actions for Haldi").click();
  await button("Archive celebration").click();
  await dialog.getByRole("button", { name: "Archive celebration" }).click();
  await expect(page.getByRole("status")).toContainText("archived");
  expect((await request.get(api + eventPath)).status()).toBe(404);
  await button("Archived").click();
  await button("Restore celebration").click();
  await dialog.getByRole("button", { name: "Restore celebration" }).click();
  await expect(page.getByRole("status")).toContainText("restored");
  expect((await request.get(api + eventPath)).status()).toBe(200);

  const guest = await manager(path + "/guests", {name: "Mira’s family", eventIds:[haldi.id]});
  expect(guest.status()).toBe(201);
  const guestPath = "/guests/" + (await guest.json()).id;

  // Check server authorization even if an editor is still open in the old session.
  await page.goto(eventPath);
  await button("Edit celebration").click();
  await page.getByLabel("Venue name").fill("New venue");
  const { members } = await (await page.request.get(api + path + "/members")).json();
  const self = members.find((m: { self: boolean }) => m.self);
  expect((await owner(path + "/members/" + self.id, { role: "member" }, "PATCH")).status()).toBe(200);
  await button("Save changes").click();
  await expect(dialog.getByRole("alert")).toContainText("Admin or a Manager");
  expect((await (await request.get(api + eventPath)).json()).venue).toBe("");
  await page.goto("/events");
  await expect(page.getByRole("link", { name: "Haldi" })).toBeVisible();
  await expect(button("Add celebration")).toHaveCount(0);
  await expect(button("More actions for Haldi")).toHaveCount(0);
  await page.goto("/guests");
  await expect(button("View Mira’s family")).toBeVisible();
  await expect(button("Import contacts")).toHaveCount(0);
  await expect(button("WhatsApp")).toHaveCount(0);
  await expect(button("Assign celebrations")).toHaveCount(0);
  await expect(button("Add guest")).toHaveCount(0);
  await expect(button("RSVP link")).toHaveCount(0);
  for (const [target, method] of [
    [path + "/guests", "POST"], [guestPath, "PATCH"], [guestPath + "?version=0", "DELETE"],
    [guestPath + "/rsvp-link", "POST"], [guestPath + "/whatsapp","POST"],
    [path + "/guests/import", "POST"], [path + "/guests/assign", "POST"],
  ]) {
    expect((await manager(target, {}, method)).status()).toBe(403);
  }
});

async function scheduledEvent(page: Page, origin: string) {
  await account(page.request);
  const send = client(page.request, origin);
  const { id } = await (await send("/weddings", wedding)).json();
  const list = "/weddings/" + id + "/events";
  const input = {
    name: "Lunch", venue: "Courtyard", address: "Pune", date: "2035-02-13",
    time: "10:30", endTime: "13:00", notes: "Private reminder",
  };
  const created = await send(list, input);
  expect(created.status()).toBe(201);
  const path = "/events/" + (await created.json()).id;
  const read = async () => (await page.request.get(api + path)).json();
  const patch = (data: unknown) => send(path, data, "PATCH");
  return { input, path, send, read, patch };
}

test("event PATCH preserves omitted fields, validates the merged schedule and rejects stale writes", async ({
  page, baseURL, mongo,
}) => {
  const { input, path, send, read, patch } = await scheduledEvent(page, baseURL!);
  // Simulate an existing celebration with no version field.
  const dbClient = new MongoClient(mongo.getUri());
  try {
    await dbClient.db("wedora_test").collection("events").updateOne(
      { name: input.name }, { $unset: { version: "" } },
    );
  } finally {
    await dbClient.close();
  }
  expect(await read()).toMatchObject({ ...input, version: 0 });
  for (const data of [
    { venue: "Missing version" }, { version: 0 }, { version: -1, venue: "Invalid" },
    { version: 0, time: "14:00" }, { version: 0, date: null }, { version: 0, time: null },
    { version: 0, endTime: "09:00" }, { version: 0, status: "archived" },
  ]) {
    expect((await patch(data)).status()).toBe(400);
  }
  expect((await patch({ version: 0, venue: "Hall" })).status()).toBe(200);
  expect(await read()).toMatchObject({ ...input, version: 1, venue: "Hall" });
  const race = await Promise.all(["A", "B"].map((notes) => patch({ version: 1, notes })));
  expect(race.map((r) => r.status()).sort()).toEqual([200, 409]);
  expect(await race.find((r) => !r.ok())!.json()).toMatchObject({ error: { code: "EVENT_CHANGED" } });
  expect(await read()).toMatchObject({ version: 2, notes: race[0].ok() ? "A" : "B", endTime: input.endTime });
  expect((await patch({ version: 2, endTime: null })).status()).toBe(200);
  expect(await read()).toMatchObject({ version: 3, endTime: null, time: input.time });
  for (const status of ["archived", "active"]) {
    expect((await send(path + "/status", { status }, "PATCH")).status()).toBe(200);
  }
  expect((await patch({ version: 3, venue: "Stale" })).status()).toBe(409);
  expect(await read()).toMatchObject({ version: 5, venue: "Hall" });
});

test("a stale editor keeps the draft for review and retries only changed fields", async ({ page, baseURL }) => {
  const { path, patch, read } = await scheduledEvent(page, baseURL!);
  await page.goto(path + "?edit=1");
  const dialog = page.getByRole("dialog");
  const save = dialog.getByRole("button", { name: "Save changes" });
  const venue = dialog.getByLabel("Venue name");
  await venue.fill("New hall");
  expect((await patch({ version: 0, notes: "Changed in another tab" })).status()).toBe(200);
  const writes: unknown[] = [];
  page.on("request", (r) => {
    if (r.method() === "PATCH" && r.url().endsWith(api + path)) writes.push(r.postDataJSON());
  });
  await save.click();
  await expect(dialog.getByRole("alert")).toContainText("Changed in another tab");
  await expect(venue).toHaveValue("New hall");
  expect(await read()).toMatchObject({ version: 1, venue: "Courtyard", notes: "Changed in another tab" });
  await dialog.getByRole("button", { name: "Review combined changes" }).click();
  await expect(dialog.getByLabel("Private planning notes")).toHaveValue("Changed in another tab");
  await expect(venue).toHaveValue("New hall");
  await save.click();
  await expect(dialog).toHaveCount(0);
  expect(writes).toEqual([{ version: 0, venue: "New hall" }, { version: 1, venue: "New hall" }]);
  expect(await read()).toMatchObject({ version: 2, venue: "New hall", notes: "Changed in another tab" });
});

test("incomplete native controls cannot erase saved dates or times, including in landscape", async ({
  page, baseURL,
}) => {
  const { path, input, read } = await scheduledEvent(page, baseURL!);
  await page.setViewportSize({ width: 568, height: 320 });
  await page.goto(path + "?edit=1");
  const dialog = page.getByRole("dialog");
  const save = dialog.getByRole("button", { name: "Save changes" });
  for (const field of ["endTime", "time", "date"] as const) {
    const control = dialog.locator('[name="' + field + '"]');
    await control.focus();
    await page.keyboard.press("Backspace");
    expect(await control.evaluate((el: HTMLInputElement) => el.validity.badInput)).toBe(true);
    await save.click();
    await expect(dialog.getByRole("alert")).toContainText("Complete the");
    await expect(control).toBeFocused();
    await expect(control).toBeInViewport({ ratio: 0.9 });
    await expect(dialog.getByRole("alert")).toBeInViewport();
    expect(await read()).toMatchObject({ ...input, version: 0 });
    await control.fill(input[field]);
  }
  await dialog.getByLabel("End time").fill("");
  await save.click();
  await expect(dialog).toHaveCount(0);
  expect(await read()).toMatchObject({ ...input, endTime: null, version: 1 });
});

test("browser Back asks before leaving a dirty editor and preserves the draft on Keep editing", async ({
  page, baseURL,
}) => {
  const { path, input, read } = await scheduledEvent(page, baseURL!);
  await page.goto("/events");
  await page.getByRole("button", { name: "More actions for Lunch" }).click();
  await page.getByRole("link", { name: "Edit celebration" }).click();
  const dialog = page.getByRole("dialog");
  const notes = dialog.getByLabel("Private planning notes");
  await notes.fill("Unfinished change");
  await page.goBack();
  await dialog.getByRole("button", { name: "Keep editing" }).click();
  await expect(page).toHaveURL(path + "?edit=1");
  await expect(notes).toHaveValue("Unfinished change");
  await page.goBack();
  await dialog.getByRole("button", { name: "Discard" }).click();
  await expect(page).toHaveURL("/events");
  await expect(dialog).toHaveCount(0);
  expect(await read()).toMatchObject(input);
  await page.goForward();
  await expect(notes).toHaveValue(input.notes);
  await page.goBack();
  await expect(page).toHaveURL("/events");
  await expect(dialog).toHaveCount(0);
});

test("overlapping edits require a choice for each field before another save", async ({ page, baseURL }) => {
  const { path, patch, read } = await scheduledEvent(page, baseURL!);
  await page.goto(path + "?edit=1");
  const dialog = page.getByRole("dialog");
  const save = dialog.getByRole("button", { name: "Save changes" });
  const notes = dialog.getByLabel("Private planning notes");
  const venue = dialog.getByLabel("Venue name");
  await notes.fill("My note");
  await venue.fill("My hall");
  expect((await patch({ version: 0, notes: "Family note", venue: "Family hall" })).status()).toBe(200);
  await save.click();
  const review = dialog.getByRole("button", { name: "Review combined changes" });
  await expect(review).toBeDisabled();
  const venueChoice = dialog.getByLabel("Choose venue name");
  const notesChoice = dialog.getByLabel("Choose private planning notes");
  await venueChoice.selectOption("saved");
  await expect(review).toBeDisabled();
  await notesChoice.selectOption("mine");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(review).toBeHidden();
  await dialog.getByRole("button", { name: "Keep editing" }).click();
  await expect(notesChoice).toHaveValue("mine");
  await expect(venueChoice).toHaveValue("saved");
  await expect(review).toBeEnabled();
  await review.click();
  await expect(venue).toHaveValue("Family hall");
  await expect(notes).toHaveValue("My note");
  expect(await read()).toMatchObject({ version: 1, notes: "Family note", venue: "Family hall" });
  await save.click();
  await expect(dialog).toHaveCount(0);
  expect(await read()).toMatchObject({ version: 2, notes: "My note", venue: "Family hall" });
});

test("a new celebration warns before reload and allows navigation after saving", async ({ page, baseURL }) => {
  await scheduledEvent(page, baseURL!);
  await page.goto("/events");
  await page.getByRole("button", { name: "Add celebration", exact: true }).click();
  const dialog = page.getByRole("dialog");
  const name = dialog.getByLabel("Celebration name");
  await name.fill("Welcome dinner");
  const warning = page.waitForEvent("dialog");
  await page.evaluate(() => { window.setTimeout(() => location.reload(), 0); });
  const prompt = await warning;
  expect(prompt.type()).toBe("beforeunload");
  await prompt.dismiss();
  await expect(name).toHaveValue("Welcome dinner");
  await dialog.getByRole("button", { name: "Add celebration" }).click();
  await expect(page.locator("main h1")).toHaveText("Welcome dinner");
});

test("guest list, household replies and private RSVP links across screen sizes", async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(65000);
  page.setDefaultTimeout(6000);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/guests");
  await expect(page).toHaveURL("/sign-in");
  await page.goto("/rsvp");
  await expect(page).toHaveURL("/sign-in");
  await account(page.request);
  const owner = client(page.request, baseURL!);
  const { id } = await (await owner("/weddings", { ...wedding, date: "2030-02-14" })).json();
  const events = await (await page.request.get(api + "/weddings/" + id + "/events")).json();
  for (const [index, date] of ["2030-02-13", "2030-02-14"].entries()) {
    await owner(
      "/events/" + events[index].id,
      { version: 0, date, time: index ? "17:30" : "10:00" },
      "PATCH",
    );
  }
  await page.goto("/dashboard");
  await page.getByRole("link", { name: "Guests & RSVP" }).click();
  await expect(page.getByText("Your guest list is empty")).toBeVisible();
  await page.locator("main").getByRole("button", { name: "Add guest" }).click();
  await page.getByLabel("Guest or family name").fill("Mokshith");
  await expect(page.getByRole("spinbutton")).toHaveCount(0);
  await page.getByLabel("Private notes").fill("Secret pickup details");
  await page.getByLabel("Phone").fill("9876543210");
  await page.getByLabel("Group").fill("Cousins");
  await page.getByLabel("Haldi").check();
  await page.getByRole("checkbox", { name: "Wedding", exact: true }).check();
  await screenshot(page, "guest-editor");
  await button("Save guest").click();
  await expect(button("Haldi · Pending")).toBeVisible();
  await screenshot(page, "guest-list");
  await page.getByLabel("Search guests").fill("unknown");
  await expect(page.getByText("No guests match these filters.")).toBeVisible();
  await button("Clear filters").click();
  await button("Wedding · Pending").click();
  await expect(page.getByRole("dialog")).toContainText("Waiting for a reply");
  await expect(page.getByRole("spinbutton")).toHaveCount(0);
  await button("Close").click();
  await button("RSVP link").click();
  await expect(page.getByRole("dialog").getByText("Mokshith and family", { exact: true })).toBeVisible();
  await screenshot(page, "guest-link");
  await button("Create link").click();
  const link = await page.getByLabel("RSVP URL").inputValue();
  await expect(page.getByRole("link", { name: "Open invitation and RSVP" })).toHaveAttribute("href", link);
  // Keep the test out of the system clipboard.
  await page.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (value: string) => {
          document.body.dataset.testCopy = value;
        },
      },
    }),
  );
  await button("Copy invitation and link").click();
  const invitation = await page.locator("body").getAttribute("data-test-copy");
  expect(invitation).toContain("Dear Mokshith and family,");
  expect(invitation).toContain("Isha & Arjun");
  expect(invitation?.split("\n").at(-1)).toBe(link);
  await button("Close").click();
  const visitor = await browser.newPage({ viewport: { width: 390, height: 850 } });
  try {
    const response = await visitor.goto(link);
    const html = await response!.text();
    expect(html).not.toContain("Secret pickup details");
    expect(html).not.toContain("9876543210");
    await expect(visitor.getByRole("heading", { name: "Tea" })).toHaveCount(0);
    await expect(visitor.getByRole("heading", { name: "Dear Mokshith and family," })).toBeVisible();
    await expect(visitor.getByRole("heading", { name: "Isha & Arjun" })).toBeVisible();
    await expect(visitor.getByText(/invitation covers/i)).toHaveCount(0);
    await screenshot(visitor, "guest-invitation");
    const haldi = visitor.getByRole("group", { name: "Haldi", exact: true });
    const ceremony = visitor.getByRole("group", { name: "Wedding", exact: true });
    await haldi.getByLabel("Will attend").check();
    await haldi.getByLabel("How many people?").fill("4");
    await haldi.locator("summary").click();
    await haldi.getByLabel("Guest message").fill("We will be there!");
    await ceremony.getByLabel("Will attend").check();
    await ceremony.getByRole("button", { name: "One more person" }).click();
    await expect(ceremony.getByLabel("How many people?")).toHaveValue("2");
    await screenshot(visitor, "guest-reply");
    await visitor.getByRole("button", { name: "Send my RSVP" }).click();
    await expect(visitor.getByRole("status")).toContainText("Thank you");
    await visitor.reload();
    await expect(visitor.getByText("4 attending")).toBeVisible();
    await expect(visitor.getByText("2 attending")).toBeVisible();
    await visitor.getByRole("button", { name: "Edit replies" }).click();
    await expect(haldi.getByLabel("Guest message")).toHaveValue("");
    await haldi.getByLabel("How many people?").fill("3");
    await visitor.getByRole("button", { name: "Save my replies" }).click();
    await expect(visitor.getByText("3 attending")).toBeVisible();
  } finally {
    await visitor.close();
  }
  await page.goto("/guests");
  await expect(button("Haldi · Accepted (3)")).toBeVisible();
  await screenshot(page, "guest-accepted");
  await page.goto("/rsvp");
  await expect(page.getByRole("heading", { name: "Replies by celebration" })).toBeVisible();
  await screenshot(page, "guest-summary");
  await page.getByRole("link", { name: "Haldi · 1 Accepted" }).click();
  await button("Haldi · Accepted (3)").click();
  await expect(page.getByRole("dialog")).toContainText("We will be there!");
  await button("Close").click();
  await button("Edit Mokshith").click();
  await expect(page.getByLabel("Guest or family name")).toHaveValue("Mokshith");
  await page.getByLabel("Guest or family name").fill("Rao household");
  await button("Save changes").click();
  await expect(button("Edit Rao household")).toBeVisible();
  await expect(page.getByText(/previous RSVP link has been disabled/)).toBeVisible();
  await page.goto(link);
  await expect(page.getByText("This RSVP link is unavailable")).toBeVisible();
  await page.goto("/dashboard");
  await expect(page.getByText("2 attending · 0 pending")).toBeVisible();
  await expect(page.getByText("3 attending · 0 pending")).toBeVisible();
  await page.goto("/guests");
  await button("Edit Rao household").click();
  await button("Remove").click();
  await button("Remove guest").click();
  await expect(page.getByText("Your guest list is empty")).toBeVisible();
  const summary = await (await page.request.get(api + "/weddings/" + id + "/rsvp/summary")).json();
  expect(summary.events[0]).toMatchObject({ accepted: 0, attending: 0 });
});

test("guest list aligns across households and filters by event reply", async ({ page, baseURL }) => {
  await account(page.request);
  const owner = client(page.request, baseURL!);
  const { id } = await (
    await owner("/weddings", {
      ...wedding,
      date: "2030-02-14",
      events: ["Haldi", "Sangeet", "Wedding", "Reception"],
    })
  ).json();
  const path = "/weddings/" + id;
  const events: { id: string }[] = await (await page.request.get(api + path + "/events")).json();
  for (const [i, date] of ["2030-02-12", "2030-02-13", "2030-02-14", "2030-02-15"].entries()) {
    await owner("/events/" + events[i].id, { version: 0, date }, "PATCH");
  }
  const rows = [
    ["Aarav & Neha Rao", "bride", "Friends", [2, 2, 2, 0]],
    ["Devika Patel", "groom", "Colleagues", [-1, -1, 1, 1]],
    ["Kavya and family", "bride", "Cousins", [3, 0, 3, 3]],
    ["Mokshith and family", "both", "Family", [3, -1, 4, -1]],
    ["Rohan Subramanian and family", "groom", "Family", [0, 2, 2, 2]],
    ["Tara Mehta", "both", "Friends", [-1, -1, 0, 0]],
  ] as const;
  for (const [name, side, group, counts] of rows) {
    const eventIds = events.filter((_, i) => counts[i] >= 0).map((e) => e.id);
    const guest = await (await owner(path + "/guests", { name, side, group, eventIds })).json();
    const { url } = await (
      await owner("/guests/" + guest.id + "/rsvp-link", { action: "issue", version: 0 })
    ).json();
    if (name === "Mokshith and family") {
      await page.goto(url);
      await expect(page.getByRole("heading", { name: "Dear Mokshith and family,", exact: true })).toBeVisible();
    }
    const replies = events.flatMap((e, i) =>
      counts[i] > 0 || (i === 3 && counts[i] === 0)
        ? [{ eventId: e.id, attendeeCount: counts[i], status: counts[i] ? "accepted" : "declined" }]
        : [],
    );
    expect((await owner("/public" + new URL(url).pathname, { version: 1, replies })).ok()).toBe(true);
  }
  await page.goto("/guests");
  await expect(page.getByRole("button", { name: "RSVP link" })).toHaveCount(rows.length);
  await screenshot(page, "guest-households");
  await page.getByRole("link", { name: "RSVP summary" }).click();
  await expect(page.getByRole("link", { name: "Reception · 2 Declined" })).toBeVisible();
  await screenshot(page, "guest-progress");
  await page.getByRole("link", { name: "Reception · 2 Declined" }).click();
  await expect(page.getByRole("button", { name: "RSVP link" })).toHaveCount(2);
  await expect(page.getByText("Tara Mehta")).toBeVisible();
  await expect(page.getByText("Devika Patel")).toHaveCount(0);
});

test("guest access, scoped links, concurrent replies and archived celebrations", async ({
  page,
  request,
  baseURL,
  mongo,
}) => {
  const owner = client(page.request, baseURL!);
  const visitor = client(request, baseURL!);
  await account(page.request);
  const { id } = await (await owner("/weddings", wedding)).json();
  const path = "/weddings/" + id;
  const list = path + "/guests";
  const [haldi, tea] = await (await page.request.get(api + path + "/events")).json();
  const event = "/events/" + haldi.id;
  expect((await request.get(api + list)).status()).toBe(401);
  for (const input of [
    { name: " " },
    { name: "A", adults: 2 },
    { name: "A", eventIds: [haldi.id, haldi.id] },
    { name: "A", email: "invalid" },
  ]) {
    expect((await owner(list, input)).status()).toBe(400);
  }
  const guest = await (await owner(list, { name: "Asha" })).json();
  const target = "/guests/" + guest.id;
  const issue = (version: number) => owner(target + "/rsvp-link", { version, action: "issue" });
  expect((await issue(0)).status()).toBe(400);
  const assign = { guestId: guest.id, version: 0 };
  expect((await owner(event + "/guests", assign)).status()).toBe(201);
  expect((await owner(event + "/guests", assign)).status()).toBe(409);
  const link = (await (await issue(1)).json()).url;
  const accepted = { eventId: haldi.id, status: "accepted", attendeeCount: 1001 };
  const reply = { version: 2, replies: [accepted] };
  const submit = "/public" + new URL(link).pathname;
  const token = submit.split("/").at(-1)!;
  expect(
    (await visitor(submit, { ...reply, replies: [accepted, { ...accepted, eventId: tea.id }] })).status(),
  ).toBe(404);
  for (const change of [
    { attendeeCount: 0 },
    { attendeeCount: -1 },
    { attendeeCount: 1.5 },
    { status: "declined" },
    { status: "pending", attendeeCount: 0 },
    { notes: "private" },
  ]) {
    expect((await visitor(submit, { ...reply, replies: [{ ...accepted, ...change }] })).status()).toBe(400);
  }
  expect((await visitor(submit, { ...reply, replies: [accepted, accepted] })).status()).toBe(400);
  expect((await owner(event + target, { ...accepted, version: 2 }, "PATCH")).status()).toBe(404);
  const results = await Promise.all([visitor(submit, reply), visitor(submit, reply)]);
  expect(results.map((r) => r.status()).sort()).toEqual([200, 409]);
  expect((await owner(target, { version: 3, adults: 1 }, "PATCH")).status()).toBe(400);
  expect((await owner(target + "?version=2", {}, "DELETE")).status()).toBe(409);
  const status = (status: string) => owner(event + "/status", { status }, "PATCH");
  expect((await status("archived")).ok()).toBe(true);
  expect((await visitor(submit, { ...reply, version: 3 })).status()).toBe(404);
  expect((await page.request.get(api + event + "/guests")).status()).toBe(404);
  const [row] = await (await page.request.get(api + list)).json();
  expect(row.attendance).toEqual([]);
  expect((await status("active")).ok()).toBe(true);
  const [restored] = await (await page.request.get(api + event + "/guests")).json();
  expect(restored.attendance[0]).toMatchObject({ attendeeCount: 1001, status: "accepted" });
  expect((await page.request.get(api + list + "?q=Other")).ok()).toBe(true);
  expect(await (await page.request.get(api + list + "?q=Other")).json()).toEqual([]);
  const rotated = "/public" + new URL((await (await issue(3)).json()).url).pathname;
  expect((await visitor(submit, { ...reply, version: 4 })).status()).toBe(404);
  expect((await owner(target + "/rsvp-link", { version: 4, action: "revoke" })).ok()).toBe(true);
  expect((await visitor(rotated, { ...reply, version: 5 })).status()).toBe(404);
  const expiring = "/public" + new URL((await (await issue(5)).json()).url).pathname;
  const dbClient = new MongoClient(mongo.getUri());
  try {
    const db = dbClient.db("wedora_test");
    const stored = await db.collection("guests").findOne({});
    expect(stored?.rsvp.token_hash).toHaveLength(64);
    expect(JSON.stringify(stored)).not.toContain(expiring.split("/").at(-1)!);
    expect(JSON.stringify(stored)).not.toContain(token);
    const declined = { version: 6, replies: [{ ...accepted, status: "declined", attendeeCount: 0 }] };
    expect((await visitor(expiring, declined)).ok()).toBe(true);
    const totals = await (await page.request.get(api + path + "/rsvp/summary")).json();
    expect(totals.events[0]).toMatchObject({ accepted: 0, declined: 1, attending: 0 });
    await db.collection("guests").updateOne({}, { $set: { "rsvp.attempts": Array(10).fill(new Date()) } });
    expect((await visitor(expiring, { ...reply, version: 7 })).status()).toBe(429);
    await db.collection("guests").updateOne({}, { $set: { "rsvp.expires_at": new Date(0) } });
    expect((await visitor(expiring, { ...reply, version: 7 })).status()).toBe(404);
    await account(request);
    const { id: other } = await (await visitor("/weddings", wedding)).json();
    for (const suffix of [list, path + "/rsvp/summary", event + "/guests"]) {
      expect((await request.get(api + suffix)).status()).toBe(404);
    }
    expect((await visitor(target, { version: 7, name: "Other" }, "PATCH")).status()).toBe(404);
    expect(
      (await visitor("/weddings/" + other + "/guests", { name: "Other", eventIds: [haldi.id] })).status(),
    ).toBe(404);
    expect(await db.collection("guests").countDocuments()).toBe(1);
    expect((await owner(target, { version: 7, remove: [haldi.id], add: [tea.id] }, "PATCH")).ok()).toBe(true);
    expect(await (await page.request.get(api + event + "/guests")).json()).toEqual([]);
    expect((await owner(target + "?version=8", {}, "DELETE")).ok()).toBe(true);
    expect(await db.collection("event_attendance").countDocuments()).toBe(0);
  } finally {
    await dbClient.close();
  }
});

async function loseCommittedResponse(page: Page, pattern: string) {
  await page.route(
    pattern,
    async (route) => {
      const response = await route.fetch();
      expect(response.ok()).toBeTruthy();
      await route.abort();
    },
    { times: 1 },
  );
}

test("contact import reviews vCards locally and bulk assignment preserves guest replies", async ({
  page,
  baseURL,
}) => {
  await account(page.request);
  const send = client(page.request, baseURL!);
  const { id } = await (await send("/weddings", wedding)).json();
  const path = "/weddings/" + id + "/guests";
  const list = async () => (await page.request.get(api + path)).json();
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/guests");
  await button("Import contacts").click();
  await expect(button("Connect Google Contacts")).toHaveCount(0);
  await screenshot(page, "guest-source");
  await page
    .getByLabel("vCard files")
    .setInputFiles({ name: "empty.vcf", mimeType: "text/vcard", buffer: Buffer.from("broken") });
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("No contacts");
  await page.getByLabel("vCard files").setInputFiles("tests/fixtures/sample-contacts.vcf");
  await expect(page.getByText("Duplicate of Asha Rao")).toBeVisible();
  await expect(page.getByLabel("Select Priya Sharma")).toBeDisabled();
  await page.getByLabel("Select all 4 available contacts").check();
  await screenshot(page, "guest-contacts");
  await page.getByLabel("Select Kabir Singh").uncheck();
  await page.getByLabel("Saved numbers for Asha Rao").selectOption("+91 00000 00002");
  await page.getByLabel("Name 1", { exact: true }).fill("Asha");
  await button("Continue").click();
  await button("Wedding for everyone").click();
  await page.getByLabel("Haldi for Asha").check();
  await page.getByLabel("Side for everyone").selectOption("bride");
  await page.getByLabel("Group (optional)").fill("Close friends");
  await screenshot(page, "guest-assign");
  expect(await list()).toEqual([]);
  await button("Import 3 guests").click();
  await expect(page.getByRole("status")).toContainText("3 guests added.");
  const [asha, meera, nikhil] = await list();
  expect(asha).toMatchObject({
    name: "Asha",
    phone: "+91 00000 00002",
    side: "bride",
    group: "Close friends",
  });
  expect(asha.attendance).toHaveLength(2);
  expect(meera.phone).toBe("+910000000004");
  expect(nikhil.name).toBe("Nikhil Menon");
  expect(nikhil.attendance).toHaveLength(1);
  const link = (
    await (await send("/guests/" + meera.id + "/rsvp-link", { version: 0, action: "issue" })).json()
  ).url;
  const submit = "/public" + new URL(link).pathname;
  const reply = {
    version: 1,
    replies: [{ eventId: meera.attendance[0].eventId, status: "accepted", attendeeCount: 4 }],
  };
  expect((await send(submit, reply)).ok()).toBeTruthy();
  await page.reload();
  await button("Assign celebrations").click();
  await page.getByLabel("Select all 3 guests").check();
  await button("Continue").click();
  await expect(page.getByLabel("Wedding for Meera Iyer")).toBeDisabled();
  await button("Haldi for everyone").click();
  await expect(page.getByText(/1 existing RSVP link/)).toBeVisible();
  await loseCommittedResponse(page, "**/guests/assign");
  await button("Update 2 guests").click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("connect");
  await button("Update 2 guests").click();
  await expect(page.getByRole("status")).toContainText("2 guests updated.");
  const updated = await list();
  expect(updated[0].version).toBe(0);
  expect(updated[1].attendance).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ status: "accepted", attendeeCount: 4 }),
      expect.objectContaining({ status: "pending" }),
    ]),
  );
  expect((await send(submit, reply)).status()).toBe(404);
  await button("Import contacts").click();
  await page.getByLabel("vCard files").setInputFiles("tests/fixtures/sample-contacts.vcf");
  await expect(page.getByText("Already listed · Meera Iyer")).toBeVisible();
});

test.describe("Google contact import", () => {
  test.use({ googleContactsId: "test.apps.googleusercontent.com" });
  test("uses read-only consent, pagination and sends only approved fields", async ({ page, baseURL }) => {
    await account(page.request);
    const send = client(page.request, baseURL!);
    await send("/weddings", wedding);
    await page.route("https://accounts.google.com/gsi/client", (route) =>
      route.fulfill({
        contentType: "application/javascript",
        body: `
      window.google={accounts:{oauth2:{initTokenClient(options){
        return {requestAccessToken(){
          if(options.client_id==="test.apps.googleusercontent.com" && options.scope==="https://www.googleapis.com/auth/contacts.readonly" && !options.include_granted_scopes)
            options.callback({access_token:"test-only",scope:options.scope});
          else options.error_callback();
        }}
      }}}};`,
      }),
    );
    let calls = 0;
    await page.route("https://people.googleapis.com/**", (route) => {
      const url = new URL(route.request().url());
      expect(url.pathname).toBe("/v1/people/me/connections");
      expect(url.searchParams.get("personFields")).toBe("names,phoneNumbers");
      expect(route.request().headers().authorization).toBe("Bearer test-only");
      const next = url.searchParams.get("pageToken") === "more";
      calls++;
      return route.fulfill({
        headers: { "access-control-allow-origin": "*" },
        json: {
          connections: [
            {
              names: [{ displayName: next ? "Kavya" : "Unselected" }],
              phoneNumbers: [{ value: next ? "9888888801" : "9888888802" }],
            },
          ],
          nextPageToken: next ? undefined : "more",
        },
      });
    });
    await page.goto("/guests");
    await page.getByText("Import contacts", { exact: true }).click();
    await page.getByText("Connect Google Contacts", { exact: true }).click();
    await page.getByLabel("Select Kavya").check();
    expect(calls).toBe(2);
    await page.getByText("Continue", { exact: true }).click();
    const sent = page.waitForRequest((request) => request.url().endsWith("/guests/import"));
    await page.getByText("Import 1 guest", { exact: true }).click();
    expect((await sent).postDataJSON()).toEqual([
      { name: "Kavya", phone: "9888888801", side: "both", group: "", eventIds: [] },
    ]);
    await expect(page.getByRole("status")).toContainText("1 guest added.");
  });
});

test("phone contact import retries only unfinished batches across hundreds of contacts", async ({
  page,
  baseURL,
}) => {
  await account(page.request);
  const send = client(page.request, baseURL!);
  const { id } = await (await send("/weddings", wedding)).json();
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "contacts", {
      value: {
        select: async () =>
          Array.from({ length: 205 }, (_, i) => ({ name: ["Guest " + i], tel: ["+91" + (9000000000 + i)] })),
      },
    }),
  );
  let requests = 0;
  await page.route("**/guests/import", async (route) => {
    if (++requests === 2) {
      expect((await route.fetch()).ok()).toBeTruthy();
      return route.abort();
    }
    return route.continue();
  });
  await page.goto("/guests");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("Import contacts").click();
  await button("Choose from phone").click();
  await page.getByLabel("Select all 205 available contacts").check();
  await button("Next").click();
  await expect(page.getByLabel("Select Guest 25", { exact: true })).toBeChecked();
  await button("Continue").click();
  await button("Wedding for everyone").click();
  await page.getByLabel("Search selected").fill("Guest 204");
  await page.getByLabel("Haldi for Guest 204").check();
  await page.getByLabel("Search selected").clear();
  await button("Import 205 guests").click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("connect");
  await expect(page.getByRole("status")).toContainText("40 guests added");
  await button("Import 165 guests").click();
  await expect(page.getByRole("status")).toContainText("205 guests added");
  const guests = await (await page.request.get(api + "/weddings/" + id + "/guests")).json();
  expect(guests).toHaveLength(205);
  expect(guests.find((g: { name: string }) => g.name === "Guest 204").attendance).toHaveLength(2);
  expect(requests).toBe(7);
});

test("contact import validates wedding scope and concurrent duplicates, bulk assignment checks versions", async ({
  page,
  request,
  baseURL,
}) => {
  await account(page.request);
  await account(request);
  const owner = client(page.request, baseURL!);
  const other = client(request, baseURL!);
  const path = "/weddings/" + (await (await owner("/weddings", wedding)).json()).id;
  const second = "/weddings/" + (await (await other("/weddings", wedding)).json()).id;
  const [event] = await (await page.request.get(api + path + "/events")).json();
  const [foreign] = await (await request.get(api + second + "/events")).json();
  const imp = path + "/guests/import";
  const assign = path + "/guests/assign";
  const entry = { name: "Family", phone: "98765 43210", eventIds: [event.id] };
  for (const bad of [
    { phone: "" },
    { notes: "private" },
    { eventIds: [event.id, event.id] },
    { phone: "broken" },
  ]) {
    expect((await owner(imp, [{ ...entry, ...bad }])).status()).toBe(400);
  }
  expect((await owner(imp, [{ ...entry, eventIds: [foreign.id] }])).status()).toBe(404);
  const responses = await Promise.all([
    owner(imp, [entry, { ...entry, phone: "0091 98765-43210" }]),
    owner(imp, [{ ...entry, phone: "+91 (98765) 43210" }]),
  ]);
  expect((await Promise.all(responses.map((r) => r.json()))).map((r) => r.saved).sort()).toEqual([0, 1]);
  const { id } = await (await other(second + "/guests", { name: "Other", phone: entry.phone })).json();
  const [local] = await (await page.request.get(api + path + "/guests")).json();
  const change = { id: local.id, version: local.version, eventIds: [event.id] };
  expect((await owner(assign, [change, { ...change, id }])).status()).toBe(404);
  expect((await owner(assign, [{ ...change, version: 5 }])).status()).toBe(409);
  expect(await (await owner(assign, [change])).json()).toMatchObject({ saved: 0 });
  expect((await owner(assign, [{ ...change, eventIds: [foreign.id] }])).status()).toBe(404);
});

function indiaDate(offset: number) {
  return new Date(Date.now() + 5.5 * 3600000 + offset * 86400000).toISOString().slice(0, 10);
}

test("WhatsApp invitation queue, private replies, pending and three-day reminders", async ({
  page,
  baseURL,
}) => {
  test.setTimeout(45000);
  await account(page.request);
  const send = client(page.request, baseURL!);
  const date = indiaDate(3);
  const { id } = await (await send("/weddings", { ...wedding, date })).json();
  const path = "/weddings/" + id;
  const list = path + "/guests";
  const [a, b] = await (await page.request.get(api + path + "/events")).json();
  const data = { eventIds: [a.id, b.id] };
  const asha = await (await send(list, { ...data, name: "Asha", phone: "098765 43210" })).json();
  await send(list, { ...data, name: "Latha and family", phone: "+44 7700 900123" });
  await send(list, { ...data, name: "Meera Rao", phone: "0091-90000-00005" });
  await send(list, { ...data, name: "Vikram" });
  await send(list, { name: "Unassigned", phone: "9876543211" });
  const old = (
    await (await send("/guests/" + asha.id + "/rsvp-link", { action: "issue", version: 0 })).json()
  ).url;
  const dialog = page.getByRole("dialog");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const open = button("Open WhatsApp");
  const preview = dialog.getByRole("link", { name: "Open invitation and RSVP" });
  // Observe the actual handoff, but never send a message or contact WhatsApp.
  await page.context().route("https://wa.me/**", (route) => route.fulfill({ body: "Intercepted" }));
  async function getDraft() {
    await expect(open).toBeVisible();
    await expect(dialog.getByRole("button", { name: /Mark sent/ })).toHaveCount(0);
    const [popup] = await Promise.all([page.waitForEvent("popup"), open.click()]);
    await popup.waitForURL("https://wa.me/**");
    const url = new URL(popup.url());
    await popup.close();
    const text = url.searchParams.get("text")!;
    return { phone: url.pathname, text, link: text.match(/http[^\s]+/)?.[0] };
  }
  await page.goto("/guests");
  await button("WhatsApp").click();
  await expect(page.getByLabel("Message Vikram")).toBeDisabled();
  await expect(page.getByLabel("Message Unassigned")).toBeDisabled();
  await page.getByLabel("Select all 3 available").check();
  await screenshot(page, "guest-whatsapp");
  await button("Review messages").click();
  const first = await getDraft();
  expect(first.phone).toBe("/919876543210");
  expect(first.text).toContain("Dear Asha and family,");
  expect(first.text).toContain("Isha & Arjun");
  expect(first.text).toContain(a.name);
  expect(first.text).toContain(b.name);
  expect(first.text).not.toContain("Meera");
  expect(first.link).toBeTruthy();
  expect(first.text.split("\n").at(-1)).toBe(first.link);
  await expect(preview).toHaveAttribute("href", first.link!);
  await expect(preview).toHaveCSS("text-decoration-line", "underline");
  const [invitation] = await Promise.all([page.waitForEvent("popup"), preview.click()]);
  await expect(invitation).toHaveURL(first.link!);
  await expect(invitation.getByText("Dear Asha and family,", { exact: true })).toBeVisible();
  await invitation.close();
  await screenshot(page, "guest-wa-preview");
  await button("Mark sent & next").click();
  await expect(dialog.getByText("Latha and family", { exact: true })).toBeVisible();
  const second = await getDraft();
  expect(second.phone).toBe("/447700900123");
  expect(second.text).not.toContain("and family and family");
  expect(first.link).not.toEqual(second.link);
  await button("Pause").click();
  await expect(page.getByRole("status")).toContainText("1 of 3 messages marked sent.");
  await page.reload();
  await button("WhatsApp").click();
  await button("Only unsent (2)").click();
  await expect(page.getByLabel("Message Asha")).not.toBeChecked();
  await expect(page.getByLabel("Message Latha and family")).toBeChecked();
  await button("Close").click();
  const decline = (eventId: string) => ({ eventId, status: "declined", attendeeCount: 0 });
  const submit = (url: string, version: number, replies: unknown[]) =>
    send("/public" + new URL(url).pathname, { version, replies });
  expect((await submit(old, 1, [{ eventId: a.id, status: "accepted", attendeeCount: 7 }])).status()).toBe(
    200,
  );
  expect((await submit(second.link!, 1, [decline(a.id), decline(b.id)])).status()).toBe(200);
  await page.goto("/rsvp");
  await expect(page.getByText("1 complete · 1 partial · 2 no reply")).toBeVisible();
  await page.getByRole("link", { name: "Remind pending guests" }).click();
  await expect(dialog.getByLabel("Message Latha and family")).toHaveCount(0);
  await dialog.getByLabel("Message Asha").check();
  await button("Review messages").click();
  const reminder = await getDraft();
  expect(reminder.text).toContain(b.name);
  expect(reminder.text).not.toContain(a.name);
  expect(reminder.link).toBe(first.link);
  await expect(preview).toHaveAttribute("href", reminder.link!);
  await button("Mark sent & finish").click();
  await expect(dialog).toHaveCount(0);
  expect((await submit(first.link!, 2, [decline(b.id)])).status()).toBe(200);
  await page.goto("/dashboard");
  await page.getByRole("link", { name: "Send wedding reminders" }).click();
  await expect(dialog.getByLabel("Message Asha")).toBeEnabled();
  await dialog.getByLabel("Message Latha and family").check();
  await expect(dialog.getByLabel("Message Meera Rao")).toBeEnabled();
  await button("Review messages").click();
  const general = await getDraft();
  expect(general.text).toContain("Our wedding is just around the corner!");
  expect(general.text).toContain("Pune");
  expect(general.link).toBeUndefined();
  await expect(preview).toHaveCount(0);
  await button("Mark sent & finish").click();
  await expect(dialog).toHaveCount(0);
  const guests = await (await page.request.get(api + list)).json();
  expect(guests[0].shared).toMatchObject({ invite: expect.any(String), pending: expect.any(String) });
  expect(guests[1].shared).toMatchObject({ wedding: expect.any(String), weddingDate: date });
  expect(
    (await send("/guests/" + asha.id + "/rsvp-link", { action: "revoke", version: 3 })).ok(),
  ).toBeTruthy();
  for (const token of [old, first.link!])
    expect((await submit(token, 4, [decline(b.id)])).status()).toBe(404);
});

test("WhatsApp validates timing, changed replies, membership, scope and confirmation conflicts", async ({
  page,
  request,
  baseURL,
}) => {
  await account(page.request);
  await account(request);
  const owner = client(page.request, baseURL!);
  const visitor = client(request, baseURL!);
  const weddingDate = indiaDate(4);
  const id = (await (await owner("/weddings", { ...wedding, date: weddingDate })).json()).id;
  await visitor("/weddings", wedding);
  const path = "/weddings/" + id;
  const [event] = await (await page.request.get(api + path + "/events")).json();
  const guest = (
    await (await owner(path + "/guests", { name: "Asha", phone: "9876543210", eventIds: [event.id] })).json()
  ).id;
  const target = "/guests/" + guest + "/whatsapp";
  const prepare = { kind: "invite", action: "prepare", previous: null, version: 0, weddingDate };
  expect((await visitor(target, prepare)).status()).toBe(404);
  expect((await owner(target, { ...prepare, kind: "wedding" })).status()).toBe(400);
  expect((await owner(target, { ...prepare, kind: "wedding", weddingDate: indiaDate(2) })).status()).toBe(
    409,
  );
  expect((await owner(target, { ...prepare, phone: "9876543211" })).status()).toBe(400);
  const draft = await (await owner(target, prepare)).json();
  expect(await (await owner(target, prepare)).json()).toEqual(draft);
  const open = { ...prepare, action: "open", version: 1 };
  const { proof } = await (await owner(target, open)).json();
  const confirm = { ...open, action: "confirm", proof };
  expect((await owner(target, { ...confirm, proof: "x".repeat(43) })).status()).toBe(409);
  expect((await owner(target, confirm)).ok()).toBeTruthy();
  expect((await owner(target, confirm)).status()).toBe(409);
  const url = draft.message.match(/http[^\s]+/)[0];
  const reply = { eventId: event.id, status: "accepted", attendeeCount: 5 };
  expect(
    (await owner("/public" + new URL(url).pathname, { version: 1, replies: [reply] })).ok(),
  ).toBeTruthy();
  for (const version of [1, 2]) {
    expect((await owner(target, { ...prepare, kind: "pending", version })).status()).toBe(409);
  }
});

test("WhatsApp selects hundreds of households and checks each recipient before preview", async ({
  page,
  baseURL,
}) => {
  await account(page.request);
  const send = client(page.request, baseURL!);
  const { id } = await (await send("/weddings", wedding)).json();
  const path = "/weddings/" + id;
  const [event] = await (await page.request.get(api + path + "/events")).json();
  for (let start = 0; start < 200; start += 40) {
    const rows = Array.from({ length: 40 }, (_, i) => ({
      name: "Household " + (start + i + 100),
      phone: String(9000000000 + start + i),
      eventIds: [event.id],
    }));
    expect(await (await send(path + "/guests/import", rows)).json()).toMatchObject({ saved: 40 });
  }
  const guests = async () => (await page.request.get(api + path + "/guests")).json();
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/guests");
  await button("WhatsApp").click();
  await button("Only unsent (200)").click();
  await expect(page.getByText("200 selected")).toBeVisible();
  await button("Review messages").click();
  const link = button("Open WhatsApp");
  await expect(link).toBeVisible();
  await expect(page.getByText("+919000000000", { exact: true })).toBeVisible();
  const list = await guests();
  expect(list.filter((g: { linkExpires: string | null }) => g.linkExpires)).toHaveLength(1);
  expect((await send("/guests/" + list[1].id, { version: 0, phone: "9000101001" }, "PATCH")).ok()).toBe(true);
  await button("Skip").click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("changed");
  await expect(link).toHaveCount(0);
  await button("Skip").click();
  await expect(link).toBeVisible();
  await expect(page.getByText("+919000000002", { exact: true })).toBeVisible();
  await button("Pause").click();
  await expect(page.getByRole("status")).toContainText("0 of 200 messages marked sent.");
});

test.describe("Custom RSVP domain", () => {
  const origin = "https://weddings.example";
  test.use({ appOrigin: origin });

  test("WhatsApp and copied invitations use the configured HTTPS domain", async ({ request }) => {
    const headers = { origin };
    const data = { email: address(), password, name: "Isha Rao" };
    expect((await request.post(auth + "/sign-up/email", { headers, data })).ok()).toBeTruthy();
    const login = await request.post(auth + "/sign-in/email", { headers, data });
    // The fixture runs on HTTP loopback, so supply its HTTPS session cookie explicitly.
    const cookie = login
      .headersArray()
      .find(
        ({ name, value }) =>
          name.toLowerCase() === "set-cookie" && value.startsWith("__Secure-better-auth.session_token="),
      )!
      .value.split(";")[0];
    async function call(path: string, body?: object) {
      const response = await request.fetch(api + path, {
        headers: { origin, cookie },
        method: body ? "POST" : "GET",
        data: body,
      });
      expect(response.ok()).toBeTruthy();
      return response.json();
    }
    const { id } = await call("/weddings", wedding);
    const path = "/weddings/" + id;
    const [event] = await call(path + "/events");
    const guest = await call(path + "/guests", { name: "Asha", phone: "9876543210", eventIds: [event.id] });
    const target = "/guests/" + guest.id;
    const manual = await call(target + "/rsvp-link", { action: "issue", version: 0 });
    const draft = await call(target + "/whatsapp", {
      action: "prepare",
      kind: "invite",
      version: 1,
      previous: null,
      weddingDate: null,
    });
    for (const url of [manual.url, draft.url]) {
      expect(new URL(url).origin).toBe(origin);
      expect(new URL(url).pathname).toMatch(/^\/rsvp\/[a-zA-Z0-9_-]{43}$/);
    }
    expect(draft.message.split("\n").at(-1)).toBe(draft.url);
  });
});

test("guest saves survive lost responses and vCard review respects preference and WhatsApp warnings", async ({
  page,
  baseURL,
  mongo,
}) => {
  await account(page.request);
  const send = client(page.request, baseURL!);
  const { id } = await (await send("/weddings", wedding)).json();
  const path = "/weddings/" + id + "/guests";
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/guests");
  await page.locator("main").getByRole("button", { name: "Add guest" }).click();
  await page.getByLabel("Guest or family name").fill("Rohan");
  await page.getByLabel("Phone").fill("987654321");
  const warning = page.getByText(/For WhatsApp, check/);
  await expect(warning).toBeVisible();
  await page.getByLabel("Phone").fill("9876543210");
  await expect(warning).toHaveCount(0);
  await page.getByLabel("Haldi").check();
  await loseCommittedResponse(page, "**/guests");
  await button("Save guest").click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("connect");
  await button("Save guest").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const guests = await (await page.request.get(api + path)).json();
  expect(guests).toHaveLength(1);
  expect(guests[0].attendance).toHaveLength(1);
  await button("Import contacts").click();
  const cards = [
    "BEGIN:VCARD",
    "VERSION:4.0",
    "FN:Asha",
    "TEL;PREF=1:9000000001",
    "TEL;PREF=2:9000000002",
    "TEL;PREF=1:9000000003",
    "END:VCARD",
    "BEGIN:VCARD",
    "VERSION:3.0",
    "FN:Meera",
    "TEL:9000000004",
    "TEL;TYPE=CELL,PREF:9000000005",
    "END:VCARD",
    "BEGIN:VCARD",
    "FN:Short",
    "TEL:987654321",
    "END:VCARD",
  ].join("\n");
  await page
    .getByLabel("vCard files")
    .setInputFiles({ name: "phones.vcf", mimeType: "text/vcard", buffer: Buffer.from(cards) });
  await expect(page.getByLabel("Phone 1", { exact: true })).toHaveValue("9000000001");
  await expect(page.getByLabel("Phone 2", { exact: true })).toHaveValue("9000000005");
  await expect(warning).toBeVisible();
  await expect(page.getByLabel("Select Short")).toBeEnabled();
  const dbClient = new MongoClient(mongo.getUri());
  try {
    const db = dbClient.db("wedora_test");
    const records = db.collection("guests");
    const receipt = await db.collection("guest_operations").findOne({});
    expect(receipt?.result.id).toBe(guests[0].id);
    expect(JSON.stringify(receipt)).not.toContain("Rohan");
    const post = (key: string, name: string) =>
      page.request.post(api + path, {
        headers: { origin: baseURL!, "Idempotency-Key": key },
        data: { name, phone: "9876543210" },
      });
    expect((await post(receipt!.key, "Different")).status()).toBe(409);
    const key = randomUUID();
    const both = await Promise.all([post(key, "Same phone"), post(key, "Same phone")]);
    expect(both.map((r) => r.status())).toEqual([201, 201]);
    expect(await both[0].json()).toEqual(await both[1].json());
    expect(await records.countDocuments()).toBe(2);
    // Simulate an existing household saved before phone keys were introduced.
    await records.updateMany({}, { $unset: { phone_key: "" } });
    const upload = () =>
      send(path + "/import", [{ name: "Duplicate", phone: "+91 98765 43210", eventIds: [] }]);
    expect(await (await upload()).json()).toEqual({ saved: 0 });
    expect(await records.countDocuments({ phone_key: "919876543210" })).toBe(2);
    const keys = { wedding_id: 1, phone_key: 1 };
    for (const phone_key of [{ $exists: false }, { $in: ["919000000000"] }]) {
      const plan = await records.find({ wedding_id: receipt!.wedding_id, phone_key }).hint(keys).explain("executionStats");
      expect(plan.executionStats.totalDocsExamined).toBe(0);
    }
    expect(
      (await send("/guests/" + guests[0].id, { version: 0, phone: "9988776655" }, "PATCH")).ok(),
    ).toBeTruthy();
    expect(await records.countDocuments({ phone_key: "919988776655" })).toBe(1);
    await db.collection("wedding_members").updateOne({}, { $set: { role: "member" } });
    expect((await post(key, "Same phone")).status()).toBe(403);
  } finally {
    await dbClient.close();
  }
});

test("WhatsApp checks stale drafts at click and respects the filtered reminder list", async ({
  page,
  baseURL,
}) => {
  await account(page.request);
  const send = client(page.request, baseURL!);
  const { id } = await (await send("/weddings", { ...wedding, date: indiaDate(2) })).json();
  const path = "/weddings/" + id;
  const [event] = await (await page.request.get(api + path + "/events")).json();
  const add = async (name: string, phone: string) =>
    (await send(path + "/guests", { name, phone, eventIds: [event.id] })).json();
  const rohan = await add("Rohan", "9876543210");
  await add("Meera", "9876543211");
  const dialog = page.getByRole("dialog");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  let handoffs = 0;
  await page.context().route("https://wa.me/**", (route) => {
    handoffs++;
    return route.fulfill({ body: "Intercepted" });
  });
  await page.goto("/guests");
  await page.getByLabel("Search guests").fill("Rohan");
  await button("Review reminders").click();
  await expect(dialog.getByLabel("Message Rohan")).toBeChecked();
  await expect(dialog.getByLabel("Message Meera")).toHaveCount(0);
  await button("Close").click();
  await button("WhatsApp Rohan").click();
  await loseCommittedResponse(page, "**/whatsapp");
  await button("Review messages").click();
  await button("Try again").click();
  await expect(button("Open WhatsApp")).toBeVisible();
  const target = "/guests/" + rohan.id;
  expect((await send(target, { version: 1, phone: "9000000005" }, "PATCH")).ok()).toBeTruthy();
  await button("Open WhatsApp").click();
  await expect(dialog.getByRole("alert")).toContainText("changed");
  await expect(button("Mark sent & finish")).toHaveCount(0);
  await page.goto("/guests?whatsapp=pending");
  await dialog.getByLabel("Message Rohan").check();
  await button("Review messages").click();
  const url = await dialog.getByLabel("Open invitation and RSVP").getAttribute("href");
  const reply = { eventId: event.id, status: "accepted", attendeeCount: 5 };
  expect(
    (await send("/public" + new URL(url!).pathname, { version: 3, replies: [reply] })).ok(),
  ).toBeTruthy();
  await button("Open WhatsApp").click();
  await expect(dialog.getByRole("alert")).toContainText("changed");
  expect(handoffs).toBe(0);
  await expect(button("Mark sent & finish")).toHaveCount(0);
});

test("RSVP schedules exclude completed celebrations and a fast reply preserves confirmation", async ({
  page,
  baseURL,
}) => {
  await account(page.request);
  const send = client(page.request, baseURL!);
  const weddingDate = indiaDate(3);
  const { id } = await (await send("/weddings", { ...wedding, date: weddingDate })).json();
  const path = "/weddings/" + id;
  const [past, next] = await (await page.request.get(api + path + "/events")).json();
  const schedule = async (id: string, date: string, version = 0) =>
    expect(
      (await send("/events/" + id, { version, date, time: "16:30", venue: "Garden Hall" }, "PATCH")).ok(),
    ).toBeTruthy();
  await schedule(past.id, indiaDate(-1));
  await schedule(next.id, indiaDate(1));
  const create = async (name: string, eventIds: string[]) =>
    (await send(path + "/guests", { name, phone: "9876543210", eventIds })).json();
  const guest = await create("Asha", [past.id, next.id]);
  const closed = await create("Past family", [past.id]);
  const target = "/guests/" + guest.id + "/whatsapp";
  const input = { kind: "pending", action: "prepare", previous: null, version: 0, weddingDate };
  expect((await send("/guests/" + closed.id + "/whatsapp", input)).status()).toBe(409);
  await page.goto("/guests?whatsapp=pending");
  await expect(page.getByLabel("Message Past family")).toHaveCount(0);
  await expect(page.getByLabel("Message Asha")).toBeEnabled();
  await expect(page.getByText("1 pending", { exact: true })).toBeVisible();
  const draft = await (await send(target, input)).json();
  const formatted = (offset: number) =>
    new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(indiaDate(offset)));
  expect(draft.message).toContain(next.name + " · " + formatted(1) + " · 16:30 IST · Garden Hall");
  expect(draft.message).not.toContain(past.name);
  expect(draft.message).not.toContain(formatted(3));
  const invite = await (await send(target, { ...input, kind: "invite", version: 1 })).json();
  expect(invite.message).toContain(formatted(1));
  expect(invite.message).not.toContain(formatted(3));
  await page.goto(draft.url);
  await expect(page.getByRole("group", { name: past.name })).toHaveCount(0);
  await expect(page.getByText(/Garden Hall/)).toBeVisible();
  const reply = (eventId: string) => ({ eventId, status: "accepted", attendeeCount: 4 });
  const submit = "/public" + new URL(draft.url).pathname;
  expect((await send(submit, { version: 1, replies: [reply(next.id), reply(past.id)] })).status()).toBe(409);
  const open = { ...input, action: "open", version: 1 };
  const { proof } = await (await send(target, open)).json();
  expect(proof).toBeTruthy();
  expect((await send(submit, { version: 1, replies: [reply(next.id)] })).ok()).toBeTruthy();
  expect((await send(target, open)).status()).toBe(409);
  const confirm = { ...open, action: "confirm", proof };
  expect((await send(target, { ...confirm, kind: "invite" })).status()).toBe(409);
  expect((await send(target, confirm)).ok()).toBeTruthy();
  expect((await send(target, confirm)).status()).toBe(409);
  const [updated] = await (await page.request.get(api + path + "/guests")).json();
  expect(updated.shared.pending).toBeTruthy();
  expect(updated.version).toBe(2);
  const { proof: inviteProof } = await (await send(target, { ...open, kind: "invite", version: 2 })).json();
  expect(inviteProof).toBeTruthy();
  await schedule(next.id, indiaDate(-2), 1);
  expect((await send(target, { ...confirm, kind: "invite", version: 2, proof: inviteProof })).status()).toBe(
    409,
  );
  await page.reload();
  await expect(page.getByText("4 attending", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit replies" })).toHaveCount(0);
  await page.goto("/rsvp");
  await expect(page.getByRole("link", { name: "Remind pending guests" })).toHaveCount(0);
});

test("public RSVP accepts twelve full Kannada notes and bounds the request body", async ({
  page,
  baseURL,
}) => {
  await account(page.request);
  const send = client(page.request, baseURL!);
  const events = Array.from({ length: 12 }, (_, i) => "Celebration " + (i + 1));
  const { id } = await (await send("/weddings", { ...wedding, events })).json();
  const path = "/weddings/" + id;
  const eventIds = (await (await page.request.get(api + path + "/events")).json()).map(
    (e: { id: string }) => e.id,
  );
  const guest = await (await send(path + "/guests", { name: "Asha", eventIds })).json();
  const { url } = await (
    await send("/guests/" + guest.id + "/rsvp-link", { version: 0, action: "issue" })
  ).json();
  const submit = "/public" + new URL(url).pathname;
  expect((await send(submit, { oversize: "a".repeat(640000) })).status()).toBe(413);
  const note = "ಶುಭಾಶಯಗಳು ".repeat(50).slice(0, 499).padEnd(500, "ಕ");
  expect(Buffer.byteLength(note) * 12).toBeGreaterThan(16000);
  await page.goto(url);
  for (const name of events) {
    const group = page.getByRole("group", { name, exact: true });
    await group.getByLabel("Can’t attend").check();
    await group.locator("summary").click();
    await group.getByLabel("Guest message").fill(note);
  }
  await page.getByRole("button", { name: "Send my RSVP" }).click();
  await expect(page.getByRole("status")).toContainText("Thank you");
  const [saved] = await (await page.request.get(api + path + "/guests")).json();
  expect(saved.attendance.map((a: { message: string }) => a.message)).toEqual(Array(12).fill(note));
});

test("guest mutations recheck access on transaction retry and public reads use one snapshot", async ({
  page,
  baseURL,
  mongo,
}) => {
  await account(page.request);
  const send = client(page.request, baseURL!);
  const { id } = await (await send("/weddings", wedding)).json();
  const path = "/weddings/" + id;
  const [event] = await (await page.request.get(api + path + "/events")).json();
  const guest = await (await send(path + "/guests", { name: "Family", eventIds: [event.id] })).json();
  const { url } = await (
    await send("/guests/" + guest.id + "/rsvp-link", { action: "issue", version: 0 })
  ).json();
  const clientDb = new MongoClient(mongo.getUri());
  try {
    const db = clientDb.db("wedora_test");
    // Inspect queries only on this test's throwaway replica set.
    await db.command({ profile: 2 });
    await page.goto(url);
    await db.command({ profile: 0 });
    const reads = await db
      .collection("system.profile")
      .find({ "command.readConcern.level": "snapshot", "command.find": { $exists: true } })
      .toArray();
    expect(reads.map((r) => r.command.find)).toEqual(["guests", "event_attendance", "weddings", "events"]);
    const snapshot = reads[1].command.readConcern.atClusterTime;
    expect(snapshot).toBeTruthy();
    for (const read of reads.slice(1)) expect(read.command.readConcern.atClusterTime).toEqual(snapshot);

    // Keep a demotion uncommitted until a guest save has actually hit a
    // write conflict. The initial role check still sees the old permissions.
    const members = db.collection("wedding_members");
    await members.updateOne({}, { $set: { role: "manager" } });
    const aborts = async () => Number((await db.admin().serverStatus()).transactions.totalAborted);
    await clientDb.withSession(async (session) => {
      session.startTransaction();
      await members.updateOne({}, { $set: { role: "member" } }, { session });
      const before = await aborts();
      const save = send(path + "/guests", { name: "Too late" });
      await expect.poll(aborts).toBeGreaterThan(before);
      await session.commitTransaction();
      expect((await save).status()).toBe(403);
    });
    expect(await db.collection("guests").countDocuments()).toBe(1);
  } finally {
    await clientDb.close();
  }
});
