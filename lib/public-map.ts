import "server-only";
import { prisma } from "@/lib/prisma";
import type { PublicMapEncounter } from "@/lib/map-data";

export const publicMapEncounterSelect = {
  slug: true,
  title: true,
  summary: true,
  storyContent: true,
  encounterDate: true,
  approximateDate: true,
  publicMapLatitude: true,
  publicMapLongitude: true,
  publicMapLocationLabel: true,
  category: { select: { name: true, slug: true } },
} as const;

export const publicMapEncounterWhere = {
  status: "PUBLISHED" as const,
  publishedAt: { not: null },
  deletedAt: null,
  publicMapVisible: true,
  publicMapLatitude: { not: null },
  publicMapLongitude: { not: null },
  publicMapLocationLabel: { not: null },
};

export async function getPublicMapEncounters(): Promise<PublicMapEncounter[]> {
  const records = await prisma.encounter.findMany({
    where: publicMapEncounterWhere,
    select: publicMapEncounterSelect,
    orderBy: [{ encounterDate: "desc" }, { publishedAt: "desc" }],
  });
  return records.map((encounter) => ({
    slug: encounter.slug,
    title: encounter.title,
    category: encounter.category.name,
    categorySlug: encounter.category.slug,
    latitude: encounter.publicMapLatitude!,
    longitude: encounter.publicMapLongitude!,
    locationLabel: encounter.publicMapLocationLabel!,
    date: encounter.approximateDate
      ?? encounter.encounterDate?.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
      ?? null,
    summary: encounter.summary
      ?? `${encounter.storyContent.slice(0, 180).trim()}${encounter.storyContent.length > 180 ? "…" : ""}`,
  }));
}
