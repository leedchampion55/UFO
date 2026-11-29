import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { createOTP } from "@better-auth/utils/otp";
import { Pool } from "pg";

const marker = randomUUID();
let adminEmail = "";
let adminPassword = "";
const memberEmail = `browser-member-${marker}@example.test`;
const memberPassword = "Browser-Member-Password-2026!";
const encounterTitle = `Browser smoke encounter ${marker.slice(0, 8)}`;
let adminSecret = new Uint8Array();
let encounterId = "";
let mediaId = "";
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 2 });

function stagingGatewayHeaders() {
  return { authorization: `Basic ${Buffer.from(`${process.env.STAGING_ACCESS_USERNAME}:${process.env.STAGING_ACCESS_PASSWORD}`).toString("base64")}` };
}

function decodeBase32(value: string) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"; let bits = "";
  for (const character of value.replace(/=+$/, "").toUpperCase()) bits += alphabet.indexOf(character).toString(2).padStart(5, "0");
  return Uint8Array.from(bits.match(/.{8}/g)?.map((byte) => Number.parseInt(byte, 2)) ?? []);
}

async function signInAdmin(page: Page) {
  await page.goto("/admin/login");
  await page.getByLabel("Administrator email").fill(adminEmail);
  await page.getByLabel("Password").fill(adminPassword);
  await page.getByRole("button", { name: "Enter Mission Control" }).click();
  await page.waitForURL(/\/admin\/mfa\/verify/);
  await page.getByLabel("Six-digit code").fill(await createOTP(adminSecret).totp());
  await page.getByRole("button", { name: "Verify clearance" }).click();
  await page.waitForURL(/\/admin(?:\?|$)/);
}

test.beforeAll(async () => {
  const fixture = JSON.parse(await readFile(process.env.BROWSER_FIXTURE_PATH!, "utf8")) as { adminEmail: string; adminPassword: string; adminSecret: string };
  adminEmail = fixture.adminEmail; adminPassword = fixture.adminPassword; adminSecret = decodeBase32(fixture.adminSecret);
});
test.afterAll(async () => { await pool.end(); });

async function expectUncroppedHeroArtwork(page: Page) {
  const artwork = page.locator(".hero-art img");
  await expect(artwork).toBeVisible();
  await expect.poll(() => artwork.evaluate((image: HTMLImageElement) => image.complete ? image.naturalWidth : 0)).toBe(1536);
  const geometry = await artwork.evaluate((image: HTMLImageElement) => {
    const imageBox = image.getBoundingClientRect();
    const containerBox = image.parentElement!.getBoundingClientRect();
    return {
      containerWidth: containerBox.width,
      imageWidth: imageBox.width,
      imageHeight: imageBox.height,
      leftDifference: imageBox.left - containerBox.left,
      rightDifference: containerBox.right - imageBox.right,
      naturalWidth: image.naturalWidth,
      naturalHeight: image.naturalHeight,
    };
  });
  expect(geometry.naturalWidth).toBe(1536);
  expect(geometry.naturalHeight).toBe(1024);
  expect(Math.abs(geometry.imageWidth - geometry.containerWidth)).toBeLessThan(1);
  expect(Math.abs(geometry.leftDifference)).toBeLessThan(1);
  expect(Math.abs(geometry.rightDifference)).toBeLessThan(1);
  expect(Math.abs(geometry.imageWidth / geometry.imageHeight - 1.5)).toBeLessThan(0.002);
}

async function expectCategoryCardsReady(page: Page) {
  const cards = page.locator(".unknown-tile");
  await expect(cards).toHaveCount(4);
  const geometry = await cards.evaluateAll((elements) => elements.map((card) => {
    const image = card.querySelector("img")!;
    const content = card.querySelector(":scope > div")!;
    const cardBox = card.getBoundingClientRect();
    const imageBox = image.getBoundingClientRect();
    const contentBox = content.getBoundingClientRect();
    const imageStyle = getComputedStyle(image);
    const contentStyle = getComputedStyle(content);
    const overlayStyle = getComputedStyle(card, "::after");
    return {
      card: { width: cardBox.width, height: cardBox.height },
      image: { width: imageBox.width, height: imageBox.height, leftDelta: imageBox.left - cardBox.left, topDelta: imageBox.top - cardBox.top, position: imageStyle.position, zIndex: imageStyle.zIndex, objectFit: imageStyle.objectFit },
      content: { bottomGap: cardBox.bottom - contentBox.bottom, visibility: contentStyle.visibility, opacity: contentStyle.opacity, zIndex: contentStyle.zIndex },
      overlay: { zIndex: overlayStyle.zIndex, pointerEvents: overlayStyle.pointerEvents },
      hasInlineStyle: image.hasAttribute("style"),
      text: content.textContent,
    };
  }));
  for (const card of geometry) {
    expect(card.image.position).toBe("absolute");
    expect(card.image.objectFit).toBe("cover");
    expect(card.image.zIndex).toBe("0");
    expect(card.overlay.zIndex).toBe("1");
    expect(card.overlay.pointerEvents).toBe("none");
    expect(card.content.zIndex).toBe("2");
    expect(card.content.visibility).toBe("visible");
    expect(card.content.opacity).toBe("1");
    expect(card.hasInlineStyle).toBe(false);
    expect(card.text).toContain("Browse files");
    expect(Math.abs(card.image.width - card.card.width)).toBeLessThan(3);
    expect(Math.abs(card.image.height - card.card.height)).toBeLessThan(3);
    expect(Math.abs(card.image.leftDelta)).toBeLessThan(2);
    expect(Math.abs(card.image.topDelta)).toBeLessThan(2);
    expect(card.content.bottomGap).toBeGreaterThanOrEqual(0);
  }
  return geometry;
}

test("@hero @mobile homepage artwork keeps its intrinsic layout across loading and navigation", async ({ page }) => {
  for (const viewport of [
    { width: 1440, height: 1000 },
    { width: 1024, height: 900 },
    { width: 768, height: 1024 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto("/");
    await expectUncroppedHeroArtwork(page);
    await page.reload();
    await expectUncroppedHeroArtwork(page);
    await page.goto("/about");
    await page.locator(".site-header").getByRole("link", { name: "What the UFO?! home" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expectUncroppedHeroArtwork(page);
  }
});

test("@hero @mobile category cards are complete on cold load, refresh and history navigation", async ({ page }) => {
  await page.goto("/");
  const initialGeometry = await expectCategoryCardsReady(page);
  const section = page.locator(".unknown-section");
  await section.scrollIntoViewIfNeeded();
  await expect.poll(() => page.locator(".unknown-tile img").evaluateAll((images) => images.map((image) => (image as HTMLImageElement).naturalWidth))).toEqual([768, 768, 768, 768]);
  const initialScreenshot = await section.screenshot();

  await page.reload();
  expect(await expectCategoryCardsReady(page)).toEqual(initialGeometry);
  await section.scrollIntoViewIfNeeded();
  expect((await section.screenshot()).equals(initialScreenshot)).toBe(true);

  await page.goto("/about");
  await page.goBack();
  expect(await expectCategoryCardsReady(page)).toEqual(initialGeometry);
  await page.goForward();
  await page.goBack();
  expect(await expectCategoryCardsReady(page)).toEqual(initialGeometry);

  await page.goto("/encounters");
  await page.locator(".site-header").getByRole("link", { name: "What the UFO?! home" }).click();
  expect(await expectCategoryCardsReady(page)).toEqual(initialGeometry);
});

test("@hero @mobile encounters map renders responsively with a provider-failure fallback", async ({ browser, page }) => {
  await page.goto("/map");
  await expect(page.getByRole("heading", { name: "The Encounters Map" })).toBeVisible();
  await expect(page.locator(".map-list-grid article")).toHaveCount(2);
  await expect(page.locator(".encounters-map")).toBeVisible();
  const stage = await page.locator(".map-stage").boundingBox();
  expect(stage?.width).toBeGreaterThan(300);
  expect(stage?.height).toBeGreaterThan(500);

  const transientContext = await browser.newContext({ httpCredentials: { username: process.env.STAGING_ACCESS_USERNAME!, password: process.env.STAGING_ACCESS_PASSWORD! } });
  let failTiles = false;
  let failedTileCount = 0;
  await transientContext.route("https://tiles.openfreemap.org/**", (route) => {
    if (failTiles && route.request().url().endsWith(".pbf") && failedTileCount < 3) {
      failedTileCount += 1;
      return route.abort("failed");
    }
    return route.continue();
  });
  const transientPage = await transientContext.newPage();
  await transientPage.goto("/map");
  await expect(transientPage.locator('.encounters-map[data-map-state="ready"]')).toBeVisible();
  failTiles = true;
  await transientPage.locator(".maplibregl-ctrl-zoom-in").click({ clickCount: 3 });
  await expect.poll(() => failedTileCount).toBeGreaterThan(0);
  await expect(transientPage.getByText("The map hasn’t loaded.")).toHaveCount(0);
  await expect(transientPage.locator(".encounters-map")).not.toHaveAttribute("data-map-state", "failed");
  await transientContext.close();

  const failedContext = await browser.newContext({ httpCredentials: { username: process.env.STAGING_ACCESS_USERNAME!, password: process.env.STAGING_ACCESS_PASSWORD! } });
  let providerUnavailable = true;
  await failedContext.route("https://tiles.openfreemap.org/**", (route) => providerUnavailable ? route.abort("failed") : route.continue());
  const failedPage = await failedContext.newPage();
  await failedPage.goto("/map");
  await expect(failedPage.getByText("The map hasn’t loaded.")).toBeVisible();
  await expect(failedPage.locator(".map-list-grid article")).toHaveCount(2);
  await expect(failedPage.getByRole("link", { name: "Browse the encounter archive" })).toBeVisible();
  providerUnavailable = false;
  await failedPage.getByRole("button", { name: "Try the map again" }).click();
  await expect(failedPage.locator('.encounters-map[data-map-state="ready"]')).toBeVisible();
  await failedContext.close();
});

test.describe.serial("production journey smoke tests", () => {
  test("staging gateway blocks anonymous traffic but leaves exact operational exceptions", async () => {
    const origin = "http://127.0.0.1:3100";
    const navigation = await fetch(`${origin}/`);
    expect(navigation.status).toBe(401);
    expect(navigation.headers.get("www-authenticate")).toMatch(/^Basic /);
    const backgroundApi = await fetch(`${origin}/api/encounters`, { method: "POST", body: new FormData() });
    expect(backgroundApi.status).toBe(401);
    expect(backgroundApi.headers.get("www-authenticate")).toMatch(/^Basic /);
    const prefetch = await fetch(`${origin}/about`, { headers: { purpose: "prefetch", "next-router-prefetch": "1" } });
    expect(prefetch.status).toBe(401);
    expect(prefetch.headers.get("www-authenticate")).toMatch(/^Basic /);
    expect((await fetch(`${origin}/health/live`)).status).toBe(200);
    expect((await fetch(`${origin}/health/ready`)).status).toBe(200);
    expect((await fetch(`${origin}/api/webhooks/resend`)).status).toBe(401);
    expect((await fetch(`${origin}/api/webhooks/resend`, { method: "POST", body: "{}", headers: { "content-type": "application/json" } })).status).toBe(400);
  });

  test("@icons homepage, artwork, navigation, archive and health load", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator('img[src*="reference-artwork"]')).toBeVisible();
    await expect(page.locator('link[rel="icon"][href*="favicon.ico"]')).toHaveCount(1);
    await expect(page.locator('link[rel="icon"][href*="/icon"]')).toHaveCount(1);
    await expect(page.locator('link[rel="apple-touch-icon"][href*="apple-icon"]')).toHaveCount(1);
    await expect(page.locator('link[rel="manifest"]')).toHaveCount(1);
    for (const iconPath of [
      "/favicon.ico",
      "/favicon-32x32.png",
      "/favicon-48x48.png",
      "/icon-192x192.png",
      "/icon-512x512.png",
    ]) {
      const iconResponse = await page.request.get(iconPath, { headers: stagingGatewayHeaders() });
      expect(iconResponse.status(), `${iconPath} is served`).toBe(200);
      expect(iconResponse.headers()["content-type"], `${iconPath} is an image`).toMatch(/^image\//);
    }
    const manifestResponse = await page.request.get("/manifest.webmanifest", { headers: stagingGatewayHeaders() });
    expect(manifestResponse.status()).toBe(200);
    expect((await manifestResponse.json()).icons).toEqual(expect.arrayContaining([
      expect.objectContaining({ src: "/icon-192x192.png", sizes: "192x192" }),
      expect.objectContaining({ src: "/icon-512x512.png", sizes: "512x512" }),
    ]));
    await page.getByRole("link", { name: /encounters/i }).first().click();
    await expect(page).toHaveURL(/\/encounters/);
    expect((await page.request.get("/health/live")).status()).toBe(200);
    expect((await page.request.get("/health/ready")).status()).toBe(200);
  });

  test("anonymous encounter submission remains private with protected evidence", async ({ page }) => {
    await page.goto("/report");
    await page.getByLabel("Encounter category").selectOption({ index: 1 });
    await page.getByLabel("A short title").fill(encounterTitle);
    await page.getByLabel("Tell us what you experienced").fill("A wholly fictional browser smoke-test account of strange lights above the Cornish coast, written only to validate the anonymous submission and private evidence workflow.");
    await page.getByLabel("Up to five optional photographs").setInputFiles({ name: "synthetic.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64") });
    await page.getByLabel(/I confirm this is my account/).check();
    await page.getByRole("button", { name: "Send your encounter" }).click();
    await expect(page.getByText("Encounter received", { exact: true })).toBeVisible();
    const encounter = await pool.query<{ id: string; status: string; mediaId: string }>('SELECT e.id, e.status, m.id AS "mediaId" FROM "Encounter" e JOIN "EncounterMedia" m ON m."encounterId" = e.id WHERE e.title = $1', [encounterTitle]);
    encounterId = encounter.rows[0]!.id; mediaId = encounter.rows[0]!.mediaId;
    expect(encounter.rows[0]!.status).toBe("PENDING");
    expect((await fetch(`http://127.0.0.1:3100/api/media/${mediaId}`, { headers: stagingGatewayHeaders() })).status).toBe(404);
  });

  test("administrator MFA, review, publication and unpublishing revocation work", async ({ page }) => {
    await signInAdmin(page);
    await page.goto(`/admin/encounters/${encounterId}`);
    await expect(page.getByRole("heading", { name: encounterTitle, level: 1 })).toBeVisible();
    await page.getByRole("button", { name: "Approve and publish" }).click();
    await expect.poll(async () => (await pool.query<{ status: string }>('SELECT status::text FROM "Encounter" WHERE id = $1', [encounterId])).rows[0]!.status).toBe("PUBLISHED");
    await page.getByLabel("Public latitude").fill("50.300");
    await page.getByLabel("Public longitude").fill("-5.200");
    await page.getByLabel("Public location label").fill("Near the north Cornwall coast");
    await page.getByLabel(/Show this deliberately generalised marker/).check();
    await page.getByRole("button", { name: "Save map location" }).click();
    await expect.poll(async () => (await pool.query<{ publicMapVisible: boolean }>('SELECT "publicMapVisible" FROM "Encounter" WHERE id = $1', [encounterId])).rows[0]!.publicMapVisible).toBe(true);
    expect((await page.request.get(`/api/media/${mediaId}`)).status()).toBe(200);
    await page.getByRole("button", { name: "Unpublish" }).click();
    await expect.poll(async () => (await pool.query<{ status: string }>('SELECT status::text FROM "Encounter" WHERE id = $1', [encounterId])).rows[0]!.status).toBe("UNPUBLISHED");
    expect((await pool.query<{ publicMapVisible: boolean }>('SELECT "publicMapVisible" FROM "Encounter" WHERE id = $1', [encounterId])).rows[0]!.publicMapVisible).toBe(false);
    expect((await fetch(`http://127.0.0.1:3100/api/media/${mediaId}`, { headers: stagingGatewayHeaders() })).status).toBe(404);
  });

  test("member registration, local verification and Mothership publishing work", async ({ browser }) => {
    const context: BrowserContext = await browser.newContext(); const page = await context.newPage();
    await page.goto("/register");
    await page.getByLabel("Email").fill(memberEmail);
    await page.getByLabel("Public username").fill(`browser_${marker.slice(0, 8)}`);
    await page.getByLabel("Password").fill(memberPassword);
    await page.getByRole("button", { name: "Create free account" }).click();
    await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
    const mailRoot = process.env.DEV_MAIL_ROOT!;
    const messages = await Promise.all((await readdir(mailRoot)).filter((file) => file.endsWith(".json")).map(async (file) => JSON.parse(await readFile(path.join(mailRoot, file), "utf8")) as { to: string; kind: string; actionUrl?: string }));
    const message = messages.find((email) => email.to === memberEmail && email.kind === "EMAIL_VERIFICATION");
    expect(message?.actionUrl).toBeTruthy();
    const verificationUrl = new URL(message!.actionUrl!); verificationUrl.protocol = "http:"; verificationUrl.host = "127.0.0.1:3100";
    await page.goto(verificationUrl.toString());
    await expect.poll(async () => (await pool.query<{ emailVerified: boolean }>('SELECT "emailVerified" FROM "user" WHERE email = $1', [memberEmail])).rows[0]!.emailVerified).toBe(true);
    await page.goto("/sign-in");
    await page.getByLabel("Email").fill(memberEmail);
    await page.getByLabel("Password").fill(memberPassword);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL(/\/account/);
    await expect(page.getByRole("link", { name: "My account" })).toBeVisible();
    await page.goto("/mothership/new");
    await page.getByLabel("Title").fill(`Browser discussion ${marker.slice(0, 8)}`);
    await page.getByLabel("What’s on your mind?").fill("A fictional browser smoke-test discussion that validates the complete member publishing journey without contacting external services.");
    await page.getByRole("button", { name: "Publish discussion" }).click();
    await expect(page).toHaveURL(/\/mothership\//);
    await expect(page.getByText(/fictional browser smoke-test discussion/i)).toBeVisible();
    await context.close();
  });
});

test("@mobile homepage, founder copy and navigation remain usable", async ({ page }, testInfo) => {
  test.skip(!testInfo.project.name.includes("mobile"));
  for (const [pathname, heading] of [["/", "Have you seen something you can’t explain?"], ["/about", "Curiosity without the eye-roll"], ["/matts-files", "Matt’s Files"]]) {
    await page.goto(pathname);
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    await expect(page.locator("header")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
});
