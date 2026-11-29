import "dotenv/config";
import { writeFile } from "node:fs/promises";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const fixturePath = process.env.BROWSER_FIXTURE_PATH;
if (!fixturePath) throw new Error("BROWSER_FIXTURE_PATH is required");
const suffix = crypto.randomUUID();
const email = `browser-admin-${suffix}@example.test`;
const password = "Browser-Admin-Password-2026!";
const created = await auth.api.createUser({ body: { email, name: "Browser Admin", password, role: "admin" } });
await prisma.administrator.create({ data: { userId: created.user.id, displayName: "Browser Admin", role: "OWNER" } });

const cookies = new Map<string, string>();
const call = async (path: string, body: object) => {
  const response = await auth.handler(new Request(`${process.env.BETTER_AUTH_URL}/api/auth${path}`, { method: "POST", headers: { origin: process.env.BETTER_AUTH_URL!, "content-type": "application/json", cookie: [...cookies].map(([name, value]) => `${name}=${value}`).join("; ") }, body: JSON.stringify(body) }));
  for (const entry of (response.headers as Headers & { getSetCookie?: () => string[] }).getSetCookie?.() ?? []) { const [pair] = entry.split(";"); const index = pair.indexOf("="); cookies.set(pair.slice(0, index), pair.slice(index + 1)); }
  return response;
};
await call("/sign-in/email", { email, password, rememberMe: false });
const enabled = await (await call("/two-factor/enable", { password, method: "totp", issuer: "What the UFO?! Mission Control" })).json() as { totpURI: string };
const secret = new URL(enabled.totpURI).searchParams.get("secret");
if (!secret) throw new Error("TOTP fixture setup failed");
await prisma.$transaction([
  prisma.user.update({ where: { id: created.user.id }, data: { twoFactorEnabled: true } }),
  prisma.twoFactor.updateMany({ where: { userId: created.user.id }, data: { verified: true } }),
  prisma.session.deleteMany({ where: { userId: created.user.id } }),
]);
const [ufoCategory, ghostCategory] = await Promise.all([
  prisma.category.findUniqueOrThrow({ where: { slug: "ufos-uaps" } }),
  prisma.category.findUniqueOrThrow({ where: { slug: "ghosts-hauntings" } }),
]);
const mapped = await Promise.all([
  prisma.encounter.create({ data: { caseReference: `MAP-${suffix.slice(0, 8)}-A`, slug: `browser-map-lights-${suffix}`, title: "Synthetic lights near St Ives", categoryId: ufoCategory.id, originalStoryContent: "Synthetic browser fixture only. No genuine sighting is represented.", storyContent: "Synthetic browser fixture only. No genuine sighting is represented.", summary: "A fictional mapped encounter used solely to verify the public map experience.", approximateDate: "Autumn 2025", approximateLocation: "Private fixture location", publicationConsent: true, status: "PUBLISHED", publishedAt: new Date(), publicMapLatitude: 50.214, publicMapLongitude: -5.48, publicMapLocationLabel: "Near St Ives, west Cornwall", publicMapVisible: true } }),
  prisma.encounter.create({ data: { caseReference: `MAP-${suffix.slice(0, 8)}-B`, slug: `browser-map-haunting-${suffix}`, title: "Synthetic mist at the engine house", categoryId: ghostCategory.id, originalStoryContent: "Synthetic browser fixture only. No genuine haunting is represented.", storyContent: "Synthetic browser fixture only. No genuine haunting is represented.", summary: "A fictional mapped case placed close by to exercise clustering and filtering.", approximateDate: "Winter 2024", publicationConsent: true, status: "PUBLISHED", publishedAt: new Date(), publicMapLatitude: 50.216, publicMapLongitude: -5.482, publicMapLocationLabel: "West Cornwall coast", publicMapVisible: true } }),
]);
await prisma.encounter.create({ data: { caseReference: `MAP-${suffix.slice(0, 8)}-H`, slug: `browser-map-hidden-${suffix}`, title: "Synthetic unpublished map record", categoryId: ufoCategory.id, originalStoryContent: "This private synthetic fixture must never appear on the map.", storyContent: "This private synthetic fixture must never appear on the map.", summary: "PRIVATE_FIXTURE_SUMMARY_MUST_NOT_LEAK", approximateLocation: "PRIVATE_FIXTURE_LOCATION_MUST_NOT_LEAK", publicationConsent: true, status: "UNPUBLISHED", publicMapLatitude: 50.3, publicMapLongitude: -5.2, publicMapLocationLabel: "Hidden fixture label", publicMapVisible: false, contact: { create: { email: "private-map-fixture@example.test", privateName: "Private Fixture" } } } });
await writeFile(fixturePath, JSON.stringify({ adminEmail: email, adminPassword: password, adminSecret: secret, mapEncounterSlugs: mapped.map((encounter) => encounter.slug) }), { mode: 0o600 });
await prisma.$disconnect();
