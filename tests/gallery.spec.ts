import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { expect, type APIRequestContext } from "@playwright/test";
import { MongoClient, ObjectId } from "mongodb";
import sharp from "sharp";
import { test } from "./fixture";

const api = "/api/v1/gallery";
const samples = [
  "src/features/marketing/assets/wedding-couple.webp",
  "src/features/guests/assets/wedding-hands.webp",
  "src/features/marketing/assets/wedding-stationery.webp",
];
async function setup(client: APIRequestContext, origin: string) {
  const data = { name: "Priya", email: randomUUID() + "@example.com", password: "gallery-test-passphrase" };
  await client.post("/api/v1/auth/sign-up/email", { data });
  expect((await client.post("/api/v1/auth/sign-in/email", { data })).ok()).toBeTruthy();
  const wedding = await client.post("/api/v1/weddings", {
    headers: { origin },
    data: {
      name: "Priya & Dev",
      bride: "Priya",
      groom: "Dev",
      date: "2034-05-15",
      city: "Jaipur",
      events: ["Wedding", "Haldi", "Sangeet", "Mehndi", "Reception"],
    },
  });
  const { id } = await wedding.json();
  const dashboard = await (await client.get("/api/v1/weddings/" + id + "/dashboard")).json();
  return { id, member: dashboard.members[0].id, event: dashboard.events[0].id };
}
function put(
  client: APIRequestContext,
  origin: string,
  path = api,
  key = randomUUID(),
  data = readFileSync(samples[0]),
) {
  return client.put(path, {
    headers: { origin, "idempotency-key": key, "content-type": "image/webp" },
    data,
  });
}
test("a production build cannot use real development storage even with the feature flag", async ({
  page,
  baseURL,
}) => {
  await setup(page.request, baseURL!);
  await page.goto("/gallery");
  await expect(page.getByText("Gallery is paused")).toBeVisible();
  expect((await put(page.request, baseURL!)).status()).toBe(403);
});
test.describe("private gallery", () => {
  const store = new Map<string, Buffer>();
  let fail = false;
  test.use({
    galleryPort: async ({}, use) => {
      store.clear();
      fail = false;
      const server = createServer(async (req, res) => {
        const url = new URL(req.url!, "http://127.0.0.1");
        const name = url.pathname;
        if (
          req.method === "GET" &&
          url.searchParams.get("X-Amz-Expires") === "120" &&
          url.searchParams.has("X-Amz-Signature") &&
          store.has(name)
        ) {
          res.writeHead(200, { "Content-Type": "image/webp" }).end(store.get(name));
          return;
        }
        if (!req.headers.authorization?.startsWith("AWS4-HMAC-SHA256")) {
          res.writeHead(403).end();
          return;
        }
        if (req.method === "DELETE") {
          store.delete(name);
          res.writeHead(204).end();
          return;
        }
        if (req.method === "PUT") {
          const buffers: Buffer[] = [];
          for await (const b of req) buffers.push(b);
          if (fail && name.endsWith("/thumb.webp")) {
            res.writeHead(400).end();
            return;
          }
          store.set(name, Buffer.concat(buffers));
          res.writeHead(200).end();
          return;
        }
        res.writeHead(404).end();
      }).listen(0, "127.0.0.1");
      await once(server, "listening");
      const address = server.address();
      if (!address || typeof address === "string") throw Error("Missing storage port");
      try {
        await use(String(address.port));
      } finally {
        server.closeAllConnections();
        server.close();
      }
    },
  });
  test("albums, mobile viewer, editing, sharing, anonymous submissions and moderation", async ({
    page,
    request,
    baseURL,
    browser,
  }, info) => {
    test.setTimeout(60000);
    page.setDefaultTimeout(6500);
    const origin = baseURL!;
    const a = await setup(page.request, origin);
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    await page.goto("/gallery");
    await expect(button("Upload photos")).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: info.outputPath("empty.png") });
    await button("Upload photos").click();
    await page.getByRole("combobox", { name: "Celebration" }).selectOption(a.event);
    await page.locator("input[type=file]").setInputFiles(samples);
    await page.screenshot({ path: info.outputPath("upload.png") });
    await button("Upload 3 photos").click();
    await expect(button("Done")).toBeVisible({ timeout: 15000 });
    await expect(page.getByText("3 of 3 uploaded")).toBeVisible({ timeout: 15000 });
    await button("Done").click();
    await expect(button("Open photo 1")).toBeVisible();
    await page.reload();
    await expect(page.getByRole("button", { name: /Open photo/ })).toHaveCount(3);
    await expect
      .poll(() =>
        page
          .locator("main button img")
          .evaluateAll((images) => images.every((i) => (i as HTMLImageElement).naturalWidth > 0)),
      )
      .toBe(true);
    await page.screenshot({ path: info.outputPath("grid.png") });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload();
    await expect(button("Open photo 1")).toBeVisible();
    await expect(page.getByRole("banner")).toHaveCount(1);
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(
        Array.from(document.querySelectorAll("main button img"), (img) => (img as HTMLImageElement).decode()),
      );
    });
    await page.screenshot({ path: info.outputPath("mobile.png"), fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await button("Open photo 1").click();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByText("2 / 3")).toBeVisible();
    await button("Zoom in").click();
    await button("Zoom out").click();
    await page.keyboard.press("Escape");
    await expect(button("Open photo 1")).toBeFocused();
    await button("Open photo 1").click();
    await button("Edit photo").click();
    await page.getByLabel("Caption").fill("Dancing together");
    await button("Save changes").click();
    await expect(page.getByText("Dancing together")).toBeVisible();
    await button("Select photos").click();
    await page.getByRole("button", { name: /Select photo 1/ }).click();
    await button("Share selected").click();
    await button("Create viewing link").click();
    const view = await page
      .getByRole("link", { name: /Open shared gallery/ })
      .getAttribute("href", { timeout: 6000 });
    const guest = await browser.newPage();
    await guest.goto(view!);
    await expect(guest.getByRole("button", { name: /Open photo/ })).toHaveCount(1);
    const viewToken = view!.split("/").pop()!;
    const shared = "/api/v1/public/gallery/" + viewToken;
    expect((await put(request, origin, "/api/v1/public/photo-upload/" + viewToken)).status()).toBe(404);
    const privatePhotos = (await (await page.request.get(api)).json()).photos;
    expect((await request.get(shared + "/" + privatePhotos[1].id)).status()).toBe(404);
    await button("Revoke link").click();
    await button("Confirm revocation").click();
    await expect(page.getByText("Link revoked.")).toBeVisible();
    expect((await request.get(shared)).status()).toBe(404);
    await button("Create upload link").click();
    const upload = await page.getByRole("link", { name: /Open upload page/ }).getAttribute("href");
    const token = upload!.split("/").pop()!;
    expect((await request.get("/api/v1/public/gallery/" + token)).status()).toBe(404);
    await guest.goto(upload!);
    await guest.locator("input[type=file]").setInputFiles(samples[1]);
    await guest.getByRole("button", { name: "Upload 1 photo" }).click();
    await guest.getByRole("button", { name: "Done" }).click();
    await expect(guest.getByText("Thank you!")).toBeVisible();
    await guest.close();
    await page.reload();
    await page.getByRole("link", { name: /Needs review/ }).click();
    await button("Open photo 1").click();
    await button("Approve").click();
    await expect(page.getByText("All caught up")).toBeVisible();
    expect(await (await request.get(shared)).status()).toBe(404);
    expect((await (await page.request.get(api)).json()).photos).toHaveLength(4);
  });
  test("guest album restrictions, rotation, expiry and storage quota", async ({
    page,
    request,
    baseURL,
    mongo,
  }) => {
    const origin = baseURL!;
    const a = await setup(page.request, origin);
    await page.goto("/gallery?event=" + a.event);
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    await button("Guest links").click();
    await expect(button("Select photos to share")).toHaveCount(0);
    await button("Create upload link").click();
    const entry = page.getByRole("link", { name: /Open upload page/ });
    const url = (await entry.getAttribute("href"))!;
    const path = (href: string) => "/api/v1/public" + new URL(href).pathname;
    expect((await put(request, origin, path(url) + "?event=" + a.event)).status()).toBe(404);
    await button("Replace link").click();
    await button("Confirm replacement").click();
    await expect(entry).not.toHaveAttribute("href", url);
    const replacement = path((await entry.getAttribute("href"))!);
    expect((await put(request, origin, path(url))).status()).toBe(404);
    expect((await put(request, origin, replacement)).status()).toBe(201);
    const db = await MongoClient.connect(mongo.getUri());
    try {
      const testDb = db.db("wedora_test");
      const wedding = { wedding_id: new ObjectId(a.id) };
      const photos = testDb.collection("photos");
      const pending = await photos.findOne({ ...wedding, state: "review" });
      expect(pending?.event_id.toString()).toBe(a.event);
      await testDb
        .collection("events")
        .updateOne({ ...wedding, _id: new ObjectId(a.event) }, { $set: { status: "archived" } });
      expect((await put(request, origin, replacement)).status()).toBe(404);
      await testDb
        .collection("events")
        .updateOne({ ...wedding, _id: new ObjectId(a.event) }, { $set: { status: "active" } });
      await testDb.collection("gallery_links").updateOne(wedding, { $set: { expires_at: new Date(0) } });
      expect((await put(request, origin, replacement)).status()).toBe(404);
      await photos.updateOne(wedding, { $set: { bytes: 1_000_000_000 } });
      const blocked = await put(page.request, origin);
      expect(blocked.status()).toBe(409);
      expect((await blocked.json()).error.code).toBe("QUOTA");
      expect(store.size).toBe(3);
    } finally {
      await db.close();
    }
  });
  test("scope, validation, recovery, retries and deletion", async ({ page, request, baseURL, mongo }) => {
    const origin = baseURL!,
      client = page.request;
    const a = await setup(client, origin),
      b = await setup(request, origin);
    const key = randomUUID();
    const post = (data: object) => client.post(api, { data, headers: { origin } });
    expect((await put(client, "https://example.com")).status()).toBe(403);
    expect((await put(client, origin, api + "?event=" + b.event)).status()).toBe(400);
    expect((await put(client, origin, api, key, Buffer.from("bad"))).status()).toBe(400);
    expect(store.size).toBe(0);
    fail = true;
    expect((await put(client, origin, api, key)).status()).toBe(502);
    await expect.poll(() => store.size).toBe(0);
    fail = false;
    for (let i = 0; i < 2; i++) expect((await put(client, origin, api, key)).status()).toBe(201);
    expect(store.size).toBe(3);
    const [{ id }] = (await (await client.get(api)).json()).photos;
    expect((await request.get(api + "/" + id)).status()).toBe(404);
    const preview = await client.get(api + "/" + id + "?size=preview");
    expect(preview.ok()).toBeTruthy();
    const meta = await sharp(await preview.body()).metadata();
    expect(meta.format).toBe("webp");
    expect(meta.exif).toBeUndefined();
    const db = await MongoClient.connect(mongo.getUri());
    try {
      const members = db.db("wedora_test").collection("wedding_members");
      await members.updateOne(
        { _id: new ObjectId(b.member) },
        { $set: { wedding_id: new ObjectId(a.id), role: "member" } },
      );
      expect((await request.get(api + "/" + id)).status()).toBe(200);
      expect(
        (
          await request.post(api, { headers: { origin }, data: { action: "delete", id, version: 0 } })
        ).status(),
      ).toBe(403);
      expect((await request.get(api + "?event=review")).status()).toBe(404);
      expect((await post({ action: "delete", id, version: 1 })).status()).toBe(409);
      expect((await post({ action: "delete", id, version: 0 })).ok()).toBeTruthy();
      expect((await client.get(api + "/" + id)).status()).toBe(404);
      await expect.poll(() => store.size).toBe(0);
    } finally {
      await db.close();
    }
  });
});
