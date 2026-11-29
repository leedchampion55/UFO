import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { after, describe, it } from "node:test";
import { NextRequest } from "next/server";
import { mapLocationFormSchema, mapLocationUpdateData } from "@/lib/map-admin";
import { encountersToGeoJson, filterMapEncounters, MAP_CLUSTER_OPTIONS, type PublicMapEncounter } from "@/lib/map-data";
import { prisma } from "@/lib/prisma";
import { isStagingPublicPreviewRequest } from "@/lib/staging-gateway";
import { proxy } from "@/proxy";

const encounters: PublicMapEncounter[] = [
  { slug: "lights", title: "Lights", category: "UFOs & UAPs", categorySlug: "ufos-uaps", latitude: 50.2, longitude: -5.4, locationLabel: "West Cornwall", date: "2025", summary: "Approved summary" },
  { slug: "mist", title: "Mist", category: "Ghosts & Hauntings", categorySlug: "ghosts-hauntings", latitude: 50.21, longitude: -5.41, locationLabel: "Near the coast", date: null, summary: "Another approved summary" },
];

after(async () => {
  await prisma.$disconnect();
});

async function withPreviewEnvironment<T>(callback: () => T | Promise<T>) {
  const keys = ["APP_ENVIRONMENT", "STAGING_ACCESS_ENABLED", "STAGING_PUBLIC_PREVIEW_ENABLED", "STAGING_ACCESS_USERNAME", "STAGING_ACCESS_PASSWORD", "NODE_ENV", "NEXT_PUBLIC_APP_URL"] as const;
  const before = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  const environment = process.env as Record<string, string | undefined>;
  Object.assign(environment, { APP_ENVIRONMENT: "staging", STAGING_ACCESS_ENABLED: "true", STAGING_PUBLIC_PREVIEW_ENABLED: "true", STAGING_ACCESS_USERNAME: "preview-operator", STAGING_ACCESS_PASSWORD: "a-secure-preview-password-of-more-than-32-characters", NODE_ENV: "production", NEXT_PUBLIC_APP_URL: "https://staging.example.test" });
  try {
    return await callback();
  } finally {
    for (const key of keys) {
      if (before[key] === undefined) delete environment[key];
      else environment[key] = before[key];
    }
  }
}

describe("Phase 5 encounters map", { concurrency: false }, () => {
  it("filters approved map records and emits a minimal GeoJSON projection", () => {
    assert.deepEqual(filterMapEncounters(encounters, "ghosts-hauntings").map((item) => item.slug), ["mist"]);
    const geoJson = encountersToGeoJson(encounters);
    assert.equal(geoJson.features.length, 2);
    assert.deepEqual(geoJson.features[0].geometry.coordinates, [-5.4, 50.2]);
    assert.deepEqual(Object.keys(geoJson.features[0].properties).sort(), ["categorySlug", "colour", "slug"]);
    assert.deepEqual(MAP_CLUSTER_OPTIONS, { cluster: true, clusterMaxZoom: 12, clusterRadius: 48 });
    assert.equal(JSON.stringify(geoJson).includes("Approved summary"), false);
  });

  it("accepts only complete, deliberately generalised Cornwall coordinates", () => {
    const valid = mapLocationFormSchema.parse({ id: crypto.randomUUID(), intent: "save", publicMapLatitude: 50.214, publicMapLongitude: -5.48, publicMapLocationLabel: "Near St Ives", publicMapVisible: true });
    assert.equal(mapLocationUpdateData(valid).publicMapVisible, true);
    assert.equal(mapLocationFormSchema.safeParse({ id: crypto.randomUUID(), intent: "save", publicMapLatitude: 91, publicMapLongitude: -5.48, publicMapLocationLabel: "Invalid", publicMapVisible: true }).success, false);
    assert.equal(mapLocationFormSchema.safeParse({ id: crypto.randomUUID(), intent: "save", publicMapLatitude: 50.2, publicMapVisible: true }).success, false);
    assert.equal(mapLocationFormSchema.safeParse({ id: crypto.randomUUID(), intent: "save", publicMapVisible: true }).success, false);
  });

  it("removes all public marker fields without deleting the encounter", () => {
    const removed = mapLocationUpdateData(mapLocationFormSchema.parse({ id: crypto.randomUUID(), intent: "remove", publicMapVisible: false }));
    assert.deepEqual(removed, { publicMapLatitude: null, publicMapLongitude: null, publicMapLocationLabel: null, publicMapVisible: false });
  });

  it("keeps the map public in preview while retaining narrow CSP and gateway controls", async () => {
    assert.equal(isStagingPublicPreviewRequest("GET", "/map"), true);
    assert.equal(isStagingPublicPreviewRequest("POST", "/map"), false);
    await withPreviewEnvironment(() => {
      const response = proxy(new NextRequest("https://staging.example.test/map", { headers: { accept: "text/html", "sec-fetch-mode": "navigate", "sec-fetch-dest": "document" } }));
      assert.equal(response.status, 200);
      const policy = response.headers.get("content-security-policy") ?? "";
      assert.match(policy, /connect-src 'self' https:\/\/tiles\.openfreemap\.org/);
      assert.match(policy, /worker-src 'self'/);
      assert.match(policy, /style-src-attr 'unsafe-inline'/);
      assert.match(policy, /style-src-elem 'self' 'unsafe-inline'/);
      assert.equal(response.headers.get("x-robots-tag"), "noindex, nofollow, noarchive");
    });
  });

  it("migration defaults all existing records to hidden and enforces public-state integrity", async () => {
    const sql = await readFile(new URL("../prisma/migrations/20261129130000_phase_5_encounters_map/migration.sql", import.meta.url), "utf8");
    assert.match(sql, /"publicMapVisible" BOOLEAN NOT NULL DEFAULT false/);
    assert.match(sql, /"status" = 'PUBLISHED'/);
    assert.match(sql, /"publishedAt" IS NOT NULL/);
    assert.match(sql, /"publicMapLocationLabel" IS NOT NULL/);
    assert.match(sql, /BETWEEN -90 AND 90/);
    assert.match(sql, /BETWEEN -180 AND 180/);
  });

  it("enforces public marker integrity at the PostgreSQL constraint boundary", async () => {
    const category = await prisma.category.findFirstOrThrow({ where: { active: true }, select: { id: true } });
    const suffix = crypto.randomUUID();
    const marker = `[phase5-constraint-${suffix}]`;
    let sequence = 0;
    const base = (overrides: Record<string, unknown> = {}) => {
      sequence += 1;
      return {
        caseReference: `MAP-CHECK-${suffix}-${sequence}`,
        slug: `phase5-map-check-${suffix}-${sequence}`,
        title: `${marker} synthetic constraint record`,
        categoryId: category.id,
        originalStoryContent: "Synthetic database constraint fixture.",
        storyContent: "Synthetic database constraint fixture.",
        publicationConsent: true,
        ...overrides,
      };
    };

    try {
      const hidden = await prisma.encounter.create({ data: base() });
      assert.equal(hidden.publicMapVisible, false);
      const preparedHidden = await prisma.encounter.create({ data: base({ publicMapLatitude: 50.214, publicMapLongitude: -5.48, publicMapLocationLabel: "Near St Ives", publicMapVisible: false }) });
      assert.equal(preparedHidden.publicMapVisible, false);
      const valid = await prisma.encounter.create({ data: base({ status: "PUBLISHED", publishedAt: new Date(), publicMapLatitude: 50.214, publicMapLongitude: -5.48, publicMapLocationLabel: "Near St Ives", publicMapVisible: true }) });
      assert.equal(valid.publicMapVisible, true);

      await assert.rejects(() => prisma.encounter.create({ data: base({ status: "PUBLISHED", publishedAt: new Date(), publicMapLatitude: 50.214, publicMapLongitude: -5.48, publicMapLocationLabel: null, publicMapVisible: true }) }));
      await assert.rejects(() => prisma.encounter.create({ data: base({ status: "PUBLISHED", publishedAt: new Date(), publicMapLatitude: 50.214, publicMapLongitude: -5.48, publicMapLocationLabel: "   ", publicMapVisible: true }) }));
      await assert.rejects(() => prisma.encounter.create({ data: base({ status: "PUBLISHED", publishedAt: new Date(), publicMapLocationLabel: "Near St Ives", publicMapVisible: true }) }));
      await assert.rejects(() => prisma.encounter.create({ data: base({ publicMapLatitude: 50.214, publicMapLocationLabel: "Near St Ives", publicMapVisible: false }) }));
      await assert.rejects(() => prisma.encounter.create({ data: base({ status: "PUBLISHED", publishedAt: new Date(), publicMapLatitude: 91, publicMapLongitude: -5.48, publicMapLocationLabel: "Near St Ives", publicMapVisible: true }) }));
      await assert.rejects(() => prisma.encounter.create({ data: base({ status: "PUBLISHED", publishedAt: new Date(), publicMapLatitude: 50.214, publicMapLongitude: -181, publicMapLocationLabel: "Near St Ives", publicMapVisible: true }) }));
      await assert.rejects(() => prisma.encounter.create({ data: base({ status: "UNPUBLISHED", publicMapLatitude: 50.214, publicMapLongitude: -5.48, publicMapLocationLabel: "Near St Ives", publicMapVisible: true }) }));
      await assert.rejects(() => prisma.encounter.create({ data: base({ status: "PENDING", publicMapLatitude: 50.214, publicMapLongitude: -5.48, publicMapLocationLabel: "Near St Ives", publicMapVisible: true }) }));
      await assert.rejects(() => prisma.encounter.create({ data: base({ status: "PUBLISHED", publicMapLatitude: 50.214, publicMapLongitude: -5.48, publicMapLocationLabel: "Near St Ives", publicMapVisible: true }) }));
      await assert.rejects(() => prisma.encounter.create({ data: base({ status: "PUBLISHED", publishedAt: new Date(), deletedAt: new Date(), publicMapLatitude: 50.214, publicMapLongitude: -5.48, publicMapLocationLabel: "Near St Ives", publicMapVisible: true }) }));
    } finally {
      await prisma.encounter.deleteMany({ where: { title: { startsWith: marker } } });
    }
  });

  it("public map code selects no contact, testimony, token or administrative fields", async () => {
    const source = await readFile(new URL("../lib/public-map.ts", import.meta.url), "utf8");
    const selection = source.slice(source.indexOf("publicMapEncounterSelect"), source.indexOf("publicMapEncounterWhere"));
    for (const privateField of ["contact", "originalStoryContent", "administrativeNotes", "removalToken", "privateName", "email"]) assert.equal(selection.includes(privateField), false, `${privateField} must not be selected`);
    assert.match(source, /status: "PUBLISHED"/);
    assert.match(source, /publicMapVisible: true/);
    assert.match(source, /deletedAt: null/);
  });

  it("requires strong administrator authentication for every map mutation", async () => {
    const source = await readFile(new URL("../app/admin/actions.ts", import.meta.url), "utf8");
    const action = source.slice(source.indexOf("export async function updateEncounterMapLocation"), source.indexOf("export async function createFounderFile"));
    assert.match(action, /requireStrongAdmin/);
    assert.match(action, /status !== "PUBLISHED"/);
    assert.match(action, /MAP_LOCATION_UPDATED/);
  });
});
