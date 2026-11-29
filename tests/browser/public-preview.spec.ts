import { expect, test } from "@playwright/test";

const origin = "http://127.0.0.1:3100";

test("public preview exposes only read-only public content without gateway credentials", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  for (const pathname of ["/", "/about", "/encounters", "/matts-files", "/mothership", "/privacy"]) {
    const response = await page.goto(pathname);
    expect(response?.status(), `${pathname} should be public`).toBe(200);
    expect(response?.headers()["x-robots-tag"]).toBe("noindex, nofollow, noarchive");
  }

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

  for (const pathname of ["/", "/encounters", "/mothership", "/api/auth/sign-up/email", "/api/encounters"]) {
    expect((await fetch(`${origin}${pathname}`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" })).status, `POST ${pathname} should require the staging gateway`).toBe(401);
  }

  expect((await fetch(`${origin}/api/webhooks/resend`)).status).toBe(401);
  expect((await fetch(`${origin}/api/webhooks/resend`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" })).status).toBe(400);
  await context.close();
});
