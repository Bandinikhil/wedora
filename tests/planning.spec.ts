import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, type APIRequestContext } from "@playwright/test";
import { MongoClient, ObjectId } from "mongodb";
import { test } from "./fixture";

const api = "/api/v1";
const wedding = {
  name: "Priya & Dev",
  bride: "Priya",
  groom: "Dev",
  date: "2034-05-15",
  city: "Jaipur",
  events: ["Wedding", "Haldi"],
};
async function setup(request: APIRequestContext, origin: string) {
  const data = { email: randomUUID() + "@example.com", name: "Priya", password: "planning-test-passphrase" };
  await request.post(api + "/auth/sign-up/email", { data });
  expect((await request.post(api + "/auth/sign-in/email", { data })).ok()).toBeTruthy();
  const write = (path: string, data: unknown, method = "POST") =>
    request.fetch(api + path, { method, data, headers: { origin } });
  const { id } = await (await write("/weddings", wedding)).json();
  const path = "/weddings/" + id;
  const dashboard = await (await request.get(api + path + "/dashboard")).json();
  return {
    id,
    write,
    path,
    event: dashboard.events[0].id,
    slug: dashboard.wedding.slug,
    member: dashboard.members[0].id,
  };
}

test("planning isolation, optimistic writes, finance, PDF privacy and publication", async ({
  page,
  request,
  baseURL,
  mongo,
}) => {
  const a = await setup(page.request, baseURL!);
  const b = await setup(request, baseURL!);
  const { write, path, event } = a;
  expect((await write(path + "/tasks", { name: "Invalid", eventId: b.event })).status()).toBe(400);
  expect((await write(path + "/shopping", { name: "Invalid", assignee: b.member })).status()).toBe(400);
  const task = await (
    await write(path + "/tasks", { name: "Collect flowers", assignee: a.member, eventId: event })
  ).json();
  expect((await b.write("/tasks/" + task.id, { version: 0, status: "Completed" }, "PATCH")).status()).toBe(
    404,
  );
  expect((await write("/tasks/" + task.id, { version: 0, status: "Completed" }, "PATCH")).status()).toBe(200);
  expect((await write("/tasks/" + task.id, { version: 0, status: "In progress" }, "PATCH")).status()).toBe(
    409,
  );
  const v = await (
    await write(path + "/vendors", { name: "Vendor", category: "Decor", eventIds: [event] })
  ).json();
  expect(
    (
      await b.write(b.path + "/expenses", { name: "Invalid", amount: 500, category: "Decor", vendorId: v.id })
    ).status(),
  ).toBe(400);
  const expense = {
    name: "Flowers",
    amount: 12500,
    category: "Decor",
    vendorId: v.id,
    eventId: event,
    paid: 2500,
  };
  expect((await write(path + "/expenses", { ...expense, paid: 12501 })).status()).toBe(400);
  const key = randomUUID();
  const submitExpense = () =>
    page.request.post(api + path + "/expenses", {
      data: expense,
      headers: { origin: baseURL!, "Idempotency-Key": key },
    });
  const bill = await (await submitExpense()).json();
  expect(await (await submitExpense()).json()).toEqual(bill);
  for (const scope of [{}, { category: "Decor" }, { eventId: event }]) {
    expect((await write(path + "/budgets", { ...scope, amount: 20000 })).status()).toBe(201);
    expect((await write(path + "/budgets", { ...scope, amount: 10000 })).status()).toBe(400);
  }
  const summary = await (await page.request.get(api + path + "/budget/summary")).json();
  expect(summary).toMatchObject({
    remaining: 7500,
    due: 10000,
    paid: 2500,
    category: [{ label: "Decor", limit: 20000, total: 12500 }],
    eventId: [{ label: event, total: 12500 }],
  });
  expect((await write("/vendors/" + v.id + "?version=0", {}, "DELETE")).status()).toBe(409);
  const file = Buffer.from("%PDF-1.7\nTest\n%%EOF");
  const doc = { name: "Receipt", expenseId: bill.id, category: "Receipt", pdf: file.toString("base64") };
  expect((await write(path + "/documents", { ...doc, pdf: "YQ==" })).status()).toBe(400);
  const saved = await (await write(path + "/documents", doc)).json();
  const download = api + "/documents/" + saved.id + "/download";
  expect((await request.get(download)).status()).toBe(404);
  expect(await (await page.request.get(download)).body()).toEqual(file);
  expect((await write("/documents/" + saved.id + "?version=0", {}, "DELETE")).status()).toBe(200);
  expect((await page.request.get(download)).status()).toBe(404);
  for (const retired of ["/website", "/w/" + a.slug, api + path + "/website", api + "/public/weddings/" + a.slug]) {
    expect((await page.request.get(retired)).status()).toBe(404);
  }
  const streamUrl = "https://www.youtube.com/watch?v=abcdefghijk";
  expect(
    (
      await write(
        "/events/" + event,
        { version: 0, streamUrl: "https://example.com/watch?v=abcdefghijk" },
        "PATCH",
      )
    ).status(),
  ).toBe(400);
  expect(
    (
      await write(
        "/events/" + event,
        { version: 0, streamUrl, streamState: "Recording", notes: "Private note", venue: "Secret hall" },
        "PATCH",
      )
    ).status(),
  ).toBe(200);
  const settings = {
    theme: "Rose",
    message: "Welcome",
    family: "Family",
    venues: false,
    dressCode: false,
    streams: true,
    eventIds: [event],
    published: true,
    version: 0,
  };
  expect((await write(path + "/website", settings, "PATCH")).status()).toBe(404);
  expect((await write(path + "/invitations", { ...settings, eventIds: [b.event] }, "PATCH")).status()).toBe(400);
  expect((await write(path + "/invitations", settings, "PATCH")).status()).toBe(200);
  const link = async () => (await (await page.request.get(api + path + "/invitations")).json()).url;
  const old = await link();
  const invite = await (await request.get(api + "/public/invitation/" + old.split("/").at(-1))).json();
  expect(invite.events).toMatchObject([{ name: "Wedding", streamUrl, venue: "" }]);
  expect(JSON.stringify(invite)).not.toMatch(/Private note|Secret hall|Haldi|Flowers/);
  expect(await (await request.get(old)).text()).toContain("Watch recording");
  expect(
    (await write(path + "/invitations", { ...settings, version: 1, published: false }, "PATCH")).status(),
  ).toBe(200);
  expect((await request.get(api + "/public/invitation/" + old.split("/").at(-1))).status()).toBe(404);
  await write(path + "/invitations", { ...settings, version: 2 }, "PATCH");
  expect(await link()).not.toBe(old);
  const client = new MongoClient(mongo.getUri());
  try {
    const members = client.db("wedora_test").collection("wedding_members");
    await members.updateOne({ _id: new ObjectId(a.member) }, { $set: { role: "manager" } });
    expect((await write(path + "/expenses", expense)).status()).toBe(403);
    expect((await write(path + "/invitations", settings, "PATCH")).status()).toBe(403);
    const other = await (await write(path + "/tasks", { name: "Unassigned" })).json();
    await members.updateOne({ _id: new ObjectId(a.member) }, { $set: { role: "member" } });
    expect((await write(path + "/tasks", { name: "Denied" })).status()).toBe(403);
    expect((await write("/tasks/" + other.id, { version: 0, status: "Completed" }, "PATCH")).status()).toBe(
      403,
    );
    expect((await write("/tasks/" + task.id, { version: 1, name: "No" }, "PATCH")).status()).toBe(403);
    expect((await write("/tasks/" + task.id, { version: 1, status: "To do" }, "PATCH")).status()).toBe(200);
  } finally {
    await client.close();
  }
});

test("RSVP stays off the public URL and archived events cannot block unpublishing", async ({
  browser, page, baseURL,
}) => {
  const { path, write, event } = await setup(page.request, baseURL!);
  const settings = {
    theme: "Rose", message: "Welcome", family: "", venues: true, dressCode: false,
    streams: false, eventIds: [event], published: true, version: 0,
  };
  expect((await write(path + "/invitations", settings, "PATCH")).status()).toBe(200);
  const invitation = (await (await page.request.get(api + path + "/invitations")).json()).url;
  const link = baseURL + "/rsvp/" + "a".repeat(43);
  const noJs = await browser.newPage({ javaScriptEnabled: false });
  try {
    await noJs.goto(invitation);
    await noJs.locator("summary").click();
    await noJs.getByLabel("Personal RSVP link").fill(link);
    await noJs.getByText("Open my RSVP").click();
    await noJs.getByLabel("Personal RSVP link").press("Enter");
    await expect(noJs).toHaveURL(invitation);
  } finally {
    await noJs.close();
  }
  await page.goto(invitation);
  await page.locator("summary").click();
  await page.getByLabel("Personal RSVP link").fill("https://example.com/rsvp/" + "a".repeat(43));
  await page.getByText("Open my RSVP").click();
  await expect(page.getByText(/Paste the personal RSVP link/)).toBeVisible();
  await page.getByLabel("Personal RSVP link").fill(link);
  await page.getByLabel("Personal RSVP link").press("Enter");
  await expect(page).toHaveURL(link);

  await page.goto("/invitations");
  await page.getByRole("button", { name: "Unpublish", exact: true }).click();
  expect((await write("/events/" + event + "/status", { status: "archived" }, "PATCH")).status()).toBe(200);
  await page.getByText("Confirm unpublish").click();
  await expect(page.getByText("Private draft")).toBeVisible();
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect
    .poll(async () => (await (await page.request.get(api + path + "/invitations")).json()).settings.version)
    .toBe(3);
  const publicInvitation = api + "/public/invitation/" + invitation.split("/").at(-1);
  expect((await page.request.get(publicInvitation)).status()).toBe(404);
  expect((await write(path + "/invitations", { ...settings, version: 3 }, "PATCH")).status()).toBe(400);
});

test("settings lock pending edits, category limits reject blanks and new rows remain visible", async ({
  page, baseURL,
}) => {
  const { path, event, write } = await setup(page.request, baseURL!);
  await page.goto("/settings");
  const city = page.getByLabel("Wedding city");
  await city.fill("Delhi");
  const hold = Promise.withResolvers<void>();
  await page.route("**" + api + path, async (route) => {
    await hold.promise;
    await route.continue();
  });
  await page.getByRole("button", { name: "Save changes" }).click();
  try {
    await expect(city).toBeDisabled();
    await expect(page.getByLabel("Wedding date", { exact: true })).toBeDisabled();
    await expect(page.getByRole("checkbox")).toBeDisabled();
  } finally {
    hold.resolve();
  }
  await expect(page.getByText("Wedding details saved.")).toBeVisible();
  await expect(city).toBeEnabled();
  await expect(city).toHaveValue("Delhi");

  await page.goto("/tasks?event=" + event);
  const dialog = page.getByRole("dialog");
  const filter = page.getByLabel("Filter by celebration");
  await page.getByText("Use checklist").click();
  await dialog.getByRole("button", { name: /Add selected/ }).click();
  await expect(page.getByText("Book the photographer", { exact: true })).toBeVisible();
  await expect(filter).toHaveValue("");
  await expect(page).toHaveURL("/tasks");

  await page.goto("/expenses?event=" + event);
  await page.getByRole("button", { name: "Add expense", exact: true }).click();
  await dialog.getByLabel("Expense name").fill("Tent");
  await dialog.getByLabel("Total amount").fill("230");
  await dialog.getByLabel("Category").fill("Venue");
  await dialog.getByLabel("Celebration").selectOption({ label: "Haldi" });
  await dialog.getByRole("button", { name: "Add expense", exact: true }).click();
  await expect(page.getByText("Tent", { exact: true })).toBeVisible();
  await expect(filter).toHaveValue("");
  await expect(page).toHaveURL("/expenses");

  await page.getByRole("button", { name: "Set budget" }).click();
  await dialog.getByLabel("Budget for").selectOption("Category");
  await dialog.getByLabel("Category").fill("   ");
  await dialog.getByLabel("Spending limit").fill("999");
  await dialog.getByRole("button", { name: "Add budget" }).click();
  await expect(dialog.getByText("Enter a budget category.")).toBeVisible();
  expect((await write(path + "/budgets", { category: "   ", amount: 99900 })).status()).toBe(400);
  expect(await (await page.request.get(api + path + "/budgets")).json()).toEqual([]);
});

test.describe("cloud document recovery", () => {
  const bytes = Buffer.from("%PDF-1.7\nContract\n%%EOF");
  test.use({ mockStorage: true });
  test("lost commits preserve PDFs and failed deletions retry", async ({
    request, baseURL, mongo,
  }, testInfo) => {
    const log = () => readFileSync(testInfo.outputPath("storage.log"), "utf8").trim().split("\n");
    const deletions = () => log().filter((line) => line.startsWith("delete "));
    const { path, write, id } = await setup(request, baseURL!);
    const client = new MongoClient(mongo.getUri());
    const jobs = client.db("wedora_test").collection("pdf_cleanup");
    const doc = { name: "Contract", category: "Contract", pdf: bytes.toString("base64") };
    try {
      const upload = await write(path + "/documents", doc);
      expect(upload.status()).toBe(201);
      const saved = await upload.json();
      const scope = { wedding_id: new ObjectId(id), _id: new ObjectId(saved.id) };
      expect(await jobs.findOne(scope)).toBeNull();
      expect(await (await request.get(api + path + "/documents")).json()).toMatchObject([{ id: saved.id }]);
      expect(log()).toEqual(["save weddings/" + id + "/documents/" + saved.id + ".pdf", "lost " + saved.id]);
      expect((await write("/documents/" + saved.id + "?version=0", {}, "DELETE")).status()).toBe(200);
      await expect.poll(() => deletions().length).toBe(1);
      expect(deletions()[0]).toContain("weddings/" + id + "/documents/" + saved.id + ".pdf");
      expect((await request.get(api + "/documents/" + saved.id + "/download")).status()).toBe(404);
      expect(await jobs.findOne(scope)).toMatchObject({ state: "deleting" });
      await jobs.updateOne(scope, { $set: { retry_at: new Date(0) } });
      await request.get(api + path + "/documents");
      await expect.poll(() => jobs.findOne(scope)).toBeNull();
      expect(deletions()[1]).toEqual(deletions()[0]);

      // A rolled-back upload still needs its object removed.
      const failed = await write(path + "/documents", { ...doc, expenseId: new ObjectId().toHexString() });
      expect(failed.status()).toBe(400);
      await expect.poll(() => deletions().length).toBe(3);
      expect(deletions()[2]).not.toContain(saved.id);
      await expect.poll(() => jobs.countDocuments({ wedding_id: scope.wedding_id })).toBe(0);

      // A later visit can reclaim interrupted uploads, but only expired ones in this wedding.
      const staged = { wedding_id: scope.wedding_id, state: "staged", retry_at: new Date(0) };
      const expired = new ObjectId();
      await jobs.insertMany([
        { ...staged, _id: expired },
        { ...staged, retry_at: new Date(Date.now() + 60_000) },
        { ...staged, wedding_id: new ObjectId() },
      ]);
      await request.get(api + path + "/documents");
      await expect.poll(() => jobs.findOne({ wedding_id: scope.wedding_id, _id: expired })).toBeNull();
      expect(deletions()[3]).toContain(expired.toHexString());
      expect(await jobs.countDocuments({ state: "staged" })).toBe(2);
    } finally {
      await client.close();
    }
  });
});

test("planning screens, mobile forms, guest preview and demo", async ({ page, baseURL }) => {
  test.setTimeout(90000);
  page.setDefaultTimeout(7000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const a = await setup(page.request, baseURL!);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const dialog = page.getByRole("dialog");
  async function layout(name: string) {
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), name).toBeLessThanOrEqual(
      page.viewportSize()!.width,
    );
    if (process.env.WEDORA_SCREENSHOTS)
      await page.screenshot({ path: process.env.WEDORA_SCREENSHOTS + "/" + name + ".png", fullPage: true });
  }
  await page.goto("/tasks");
  await button("Use checklist").click();
  await dialog.getByRole("button", { name: /Add selected/ }).click();
  await expect(page.getByText("Book the photographer", { exact: true })).toBeVisible();
  await page.getByLabel("Status for Book the photographer").selectOption("Completed");
  await expect(page.getByLabel("Status for Book the photographer")).toHaveValue("Completed");
  await layout("tasks");
  await page.setViewportSize({ width: 375, height: 812 });
  for (const [path, label, field, name] of [
    ["shopping", "item", "Item name", "Flowers"],
    ["vendors", "vendor", "Business name", "Varsha Events"],
    ["expenses", "expense", "Expense name", "Mandap"],
  ]) {
    await page.goto("/" + path);
    await button("Add " + label).click();
    await dialog.getByLabel(field).fill(name);
    await dialog.getByLabel("Category").fill("Decor");
    if (path === "expenses") {
      await dialog.getByLabel("Total amount").fill("5000.25");
      await dialog.getByLabel("Paid so far").fill("1000");
      await dialog.getByLabel("Vendor").selectOption({ label: "Varsha Events" });
    }
    if (path === "vendors") await dialog.getByLabel("Haldi").check();
    await layout(path + "-editor");
    await dialog.getByRole("button", { name: "Add " + label, exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.locator("main")).toContainText(name);
    await layout(path);
  }
  await button("Set budget").click();
  await dialog.getByLabel("Spending limit").fill("10000");
  await dialog.getByRole("button", { name: "Add budget" }).click();
  await expect(page.getByText("₹4,999.75 remaining")).toBeVisible();
  await page.getByRole("link", { name: /Varsha Events/ }).click();
  await expect(page.getByText("Update payment")).toBeVisible();
  await expect(page.getByText("₹4,000.25", { exact: true })).toBeVisible();
  await layout("vendor");
  await button("Add document").click();
  await dialog.getByLabel("Document name").fill("Decoration contract");
  await dialog.getByLabel("PDF file").setInputFiles({
    name: "contract.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.7\nTest contract\n%%EOF"),
  });
  await dialog.getByRole("button", { name: "Add document", exact: true }).click();
  await expect(page.getByRole("link", { name: /Decoration contract/ })).toBeVisible();
  await page.goto("/documents");
  await button("Edit Decoration contract").click();
  await button("Delete").click();
  await button("Delete").click();
  await expect(page.getByText("No documents yet")).toBeVisible();
  await page.goto("/invitations");
  await button("Rose").click();
  await page.getByLabel("Haldi").uncheck();
  await button("Publish").click();
  await button("Confirm publish").click();
  await expect(button("Unpublish")).toBeVisible();
  await layout("invitation");
  const download = page.waitForEvent("download");
  await button("Save QR code").click();
  expect((await download).suggestedFilename()).toBe("invitation-qr.svg");
  await page.setViewportSize({ width: 1440, height: 1000 });
  await layout("invitation-desktop");
  await page.setViewportSize({ width: 375, height: 812 });
  await expect(page.getByText("Email preview")).toBeVisible();
  const { url } = await (await page.request.get(api + a.path + "/invitations")).json();
  await page.goto(url);
  await expect(page.locator("h1")).toContainText("Priya");
  await expect(page.getByText("Haldi", { exact: true })).toHaveCount(0);
  await layout("guest");
  for (const route of ["invitations", "settings", "documents", "vendors/discover", "dashboard", "demo"]) {
    await page.goto("/" + route);
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(page.getByText("Wedding Website", { exact: true })).toHaveCount(0);
    await expect(page.locator('a[href="/website"]')).toHaveCount(0);
    await layout(route.replace("/", "-"));
  }
  await button("Shopping").click();
  await page.getByLabel("Dance props").check();
  await button("Overview").click();
  await expect(page.getByText("3 of 5", { exact: true }).first()).toBeVisible();
  expect(errors).toEqual([]);
});

test.describe("inline discovery", () => {
  test.use({ mockPlaces: true });
  test("searches via the server and saves a map reference with planner-entered information", async ({
    page,
    baseURL,
  }) => {
    const { path } = await setup(page.request, baseURL!);
    await page.goto("/vendors/discover");
    await page.getByRole("button", { name: "Florists" }).click();
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await expect(page.getByText("Garden Flowers")).toBeVisible();
    expect(await page.content()).not.toContain("places_test_key");
    await page.getByRole("button", { name: "Add with map link" }).click();
    await page.getByLabel("Business name").fill("Our florist");
    await page.getByLabel("Category").fill("Flowers");
    await page.getByRole("dialog").getByRole("button", { name: "Add vendor" }).click();
    await expect(page).toHaveURL("/vendors");
    const list = await (await page.request.get(api + path + "/vendors")).json();
    expect(list).toMatchObject([{ name: "Our florist", address: "", phone: "", placeId: "demo_place_1" }]);
    await page.getByRole("link", { name: /Our florist/ }).click();
    await expect(page.getByRole("link", { name: /Google Maps/ })).toHaveAttribute(
      "href",
      /query_place_id=demo_place_1/,
    );
  });
});
