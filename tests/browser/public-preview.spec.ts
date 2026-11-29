import { expect, test } from "@playwright/test";
import { Pool } from "pg";

const origin = "http://127.0.0.1:3100";
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });

test.afterAll(async () => {
  await pool.end();
});

test("public preview exposes only read-only public content without gateway credentials", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  const backgroundDenials: Array<{ pathname: string; resourceType: string; challenge: boolean }> = [];
  const authenticationChallenges: string[] = [];
  const mapRequestFailures: string[] = [];
  const contentSecurityPolicyErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" && message.text().includes("Content Security Policy")) contentSecurityPolicyErrors.push(message.text());
  });
  context.on("requestfailed", (request) => {
    if (new URL(request.url()).hostname === "tiles.openfreemap.org") mapRequestFailures.push(request.url());
  });
  context.on("response", (response) => {
    if (response.headers()["www-authenticate"]) authenticationChallenges.push(new URL(response.url()).pathname);
    if (response.status() !== 401) return;
    backgroundDenials.push({
      pathname: new URL(response.url()).pathname,
      resourceType: response.request().resourceType(),
      challenge: Boolean(response.headers()["www-authenticate"]),
    });
  });
  for (const pathname of ["/", "/about", "/encounters", "/map", "/matts-files", "/mothership", "/privacy"]) {
    const response = await page.goto(pathname);
    expect(response?.status(), `${pathname} should be public`).toBe(200);
    expect(response?.headers()["x-robots-tag"]).toBe("noindex, nofollow, noarchive");
    if (pathname === "/") {
      await expect(page.getByText("Read-only preview", { exact: true })).toBeVisible();
    }
    await expect(page.locator('a[href="/report"], a[href="/register"], a[href="/sign-in"], a[href="/mothership/new"], a[href="/removal-request"]')).toHaveCount(0);
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
    await page.waitForTimeout(250);
  }
  mapRequestFailures.length = 0;
  contentSecurityPolicyErrors.length = 0;
  await page.goto("/map");
  await expect(page.getByRole("heading", { name: "The Encounters Map" })).toBeVisible();
  await expect(page.locator(".encounters-map")).toBeVisible();
  await expect(page.locator('.encounters-map[data-map-state="ready"]')).toBeVisible();
  await expect(page.locator(".maplibregl-ctrl-zoom-in")).toBeVisible();
  await expect(page.locator(".maplibregl-ctrl-attrib")).toBeVisible();
  await expect(page.locator(".map-list-grid article")).toHaveCount(2);
  await expect(page.getByText("Synthetic unpublished map record")).toHaveCount(0);
  await expect(page.getByText("PRIVATE_FIXTURE_SUMMARY_MUST_NOT_LEAK")).toHaveCount(0);
  await page.getByRole("button", { name: "Strange Creatures" }).click();
  await expect(page.getByRole("heading", { name: "Nothing mapped in this category" })).toBeVisible();
  await page.getByRole("button", { name: "All", exact: true }).click();
  await page.getByRole("button", { name: "Show on map" }).first().click();
  await expect(page.locator(".map-preview")).toBeVisible();
  await expect(page.locator(".map-preview").getByRole("link", { name: "Read the full encounter" })).toHaveAttribute("href", /\/encounters\/browser-map-/);
  await page.goto("/mothership");
  const publicTopic = page.locator("a.topic-list-row").first();
  await expect(publicTopic).toBeVisible();
  await page.goto((await publicTopic.getAttribute("href"))!);
  await expect(page.getByRole("heading", { name: "Read-only preview" })).toBeVisible();
  await expect(page.locator('a[href="/register"], a[href="/sign-in"], a[href="/account"]')).toHaveCount(0);
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
  await page.waitForTimeout(250);
  expect(backgroundDenials, `background 401 responses: ${JSON.stringify(backgroundDenials)}`).toEqual([]);
  expect(authenticationChallenges, `unexpected Basic challenges: ${JSON.stringify(authenticationChallenges)}`).toEqual([]);
  expect(mapRequestFailures, `failed OpenFreeMap requests: ${JSON.stringify(mapRequestFailures)}`).toEqual([]);
  expect(contentSecurityPolicyErrors, `map CSP errors: ${JSON.stringify(contentSecurityPolicyErrors)}`).toEqual([]);

  expect((await fetch(`${origin}/reference-artwork.png`)).status).toBe(200);
  expect((await fetch(`${origin}/health/live`)).status).toBe(200);
  expect((await fetch(`${origin}/health/ready`)).status).toBe(200);
  expect((await fetch(`${origin}/api/media/nonexistent-preview-object`)).status).toBe(404);

  for (const pathname of [
    "/account",
    "/admin",
    "/admin/login",
    "/mothership/new",
    "/register",
    "/report",
    "/sign-in",
    "/api/encounters",
  ]) expect((await fetch(`${origin}${pathname}`)).status, `${pathname} should require the staging gateway`).toBe(401);

  const protectedPrefetch = await fetch(`${origin}/report`, { headers: { purpose: "prefetch", "next-router-prefetch": "1", accept: "text/x-component" } });
  expect(protectedPrefetch.status).toBe(401);
  expect(protectedPrefetch.headers.get("www-authenticate")).toBeNull();
  const protectedApi = await fetch(`${origin}/api/encounters`);
  expect(protectedApi.status).toBe(401);
  expect(protectedApi.headers.get("www-authenticate")).toBeNull();
  const sessionApi = await fetch(`${origin}/api/auth/get-session`);
  expect(sessionApi.status).toBe(401);
  expect(sessionApi.headers.get("www-authenticate")).toBeNull();
  const unavailablePage = await fetch(`${origin}/report`);
  expect(unavailablePage.status).toBe(401);
  expect(unavailablePage.headers.get("www-authenticate")).toBeNull();
  const administratorEntry = await fetch(`${origin}/admin`);
  expect(administratorEntry.status).toBe(401);
  expect(administratorEntry.headers.get("www-authenticate")).toBeNull();

  for (const pathname of ["/", "/encounters", "/mothership", "/api/auth/sign-up/email", "/api/encounters"]) {
    expect((await fetch(`${origin}${pathname}`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" })).status, `POST ${pathname} should require the staging gateway`).toBe(401);
  }

  expect((await fetch(`${origin}/api/webhooks/resend`)).status).toBe(401);
  expect((await fetch(`${origin}/api/webhooks/resend`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" })).status).toBe(400);
  await context.close();

  const administratorContext = await browser.newContext({
    httpCredentials: {
      username: process.env.STAGING_ACCESS_USERNAME!,
      password: process.env.STAGING_ACCESS_PASSWORD!,
    },
  });
  const administratorPage = await administratorContext.newPage();
  const administratorResponse = await administratorPage.goto("/admin/login");
  expect(administratorResponse?.status()).toBe(200);
  await expect(administratorPage.getByRole("heading", { name: "Mission Control" })).toBeVisible();
  await administratorContext.close();
});

test("public preview category cards fill their bounds on desktop Chromium and mobile WebKit", async ({ page }) => {
  const challenges: string[] = [];
  page.on("response", (response) => {
    if (response.headers()["www-authenticate"]) challenges.push(new URL(response.url()).pathname);
  });
  await page.goto("/");
  const cards = page.locator(".unknown-tile");
  await expect(cards).toHaveCount(4);
  await expect(cards.getByText("Browse files", { exact: true })).toHaveCount(4);
  const verifyGeometry = () => cards.evaluateAll((elements) => elements.map((card) => {
    const image = card.querySelector("img")!;
    const content = card.querySelector(":scope > div")!;
    const cardBox = card.getBoundingClientRect();
    const imageBox = image.getBoundingClientRect();
    const contentBox = content.getBoundingClientRect();
    return {
      widthDifference: Math.abs(cardBox.width - imageBox.width),
      heightDifference: Math.abs(cardBox.height - imageBox.height),
      leftDifference: Math.abs(cardBox.left - imageBox.left),
      topDifference: Math.abs(cardBox.top - imageBox.top),
      contentInsideCard: contentBox.bottom <= cardBox.bottom + 1,
      imagePosition: getComputedStyle(image).position,
      imageZIndex: getComputedStyle(image).zIndex,
      overlayZIndex: getComputedStyle(card, "::after").zIndex,
      contentZIndex: getComputedStyle(content).zIndex,
      inlineStyle: image.hasAttribute("style"),
    };
  }));
  for (const geometry of await verifyGeometry()) {
    expect(geometry.widthDifference).toBeLessThan(3);
    expect(geometry.heightDifference).toBeLessThan(3);
    expect(geometry.leftDifference).toBeLessThan(2);
    expect(geometry.topDifference).toBeLessThan(2);
    expect(geometry.contentInsideCard).toBe(true);
    expect(geometry.imagePosition).toBe("absolute");
    expect(geometry.imageZIndex).toBe("0");
    expect(geometry.overlayZIndex).toBe("1");
    expect(geometry.contentZIndex).toBe("2");
    expect(geometry.inlineStyle).toBe(false);
  }
  await page.reload();
  await expect(cards.getByText("Browse files", { exact: true })).toHaveCount(4);
  expect((await verifyGeometry()).every((geometry) => geometry.contentInsideCard && !geometry.inlineStyle)).toBe(true);
  expect(challenges).toEqual([]);
});

test("empty public map retains the interactive Cornwall view and accessible alternative", async ({ page }) => {
  const challenges: string[] = [];
  page.on("response", (response) => {
    if (response.headers()["www-authenticate"]) challenges.push(new URL(response.url()).pathname);
  });
  const mapped = await pool.query<{ id: string }>('SELECT id FROM "Encounter" WHERE "publicMapVisible" = true');
  expect(mapped.rowCount).toBeGreaterThan(0);
  const ids = mapped.rows.map((row) => row.id);
  await pool.query('UPDATE "Encounter" SET "publicMapVisible" = false WHERE id = ANY($1::text[])', [ids]);
  try {
    const response = await page.goto("/map");
    expect(response?.status()).toBe(200);
    expect(response?.headers()["x-robots-tag"]).toBe("noindex, nofollow, noarchive");
    await expect(page.getByRole("heading", { name: "The Encounters Map" })).toBeVisible();
    await expect(page.locator('.encounters-map[data-map-state="ready"]')).toBeVisible();
    await expect(page.locator(".maplibregl-ctrl-zoom-in")).toBeVisible();
    await expect(page.locator(".maplibregl-ctrl-attrib")).toBeVisible();
    await expect(page.getByText("No sightings plotted yet. The map is ready for its first report.", { exact: true })).toBeVisible();
    await expect(page.getByText("0 mapped encounters", { exact: true })).toBeVisible();
    await expect(page.locator(".map-list-grid article")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "No sightings plotted yet" })).toBeVisible();
    await page.getByRole("button", { name: "Ghosts & Hauntings" }).click();
    await expect(page.getByText("0 mapped encounters", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Reset View" }).click();
    expect(challenges).toEqual([]);
  } finally {
    await pool.query('UPDATE "Encounter" SET "publicMapVisible" = true WHERE id = ANY($1::text[])', [ids]);
  }
});
