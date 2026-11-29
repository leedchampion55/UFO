export const CORNWALL_BOUNDS = {
  west: -6.65,
  south: 49.75,
  east: -3.8,
  north: 51.3,
} as const;

export const CORNWALL_INITIAL_BOUNDS: [[number, number], [number, number]] = [
  [-6.45, 49.82],
  [-4.1, 51.05],
];

export const MAP_STYLE_URL = "https://tiles.openfreemap.org/styles/dark";
export const MAP_CLUSTER_OPTIONS = { cluster: true, clusterMaxZoom: 12, clusterRadius: 48 } as const;

export const MAP_CATEGORIES = {
  "ufos-uaps": { label: "UFOs & UAPs", colour: "#a4ff45", symbol: "✦" },
  "ghosts-hauntings": { label: "Ghosts & Hauntings", colour: "#d7e7ff", symbol: "◌" },
  "strange-creatures": { label: "Strange Creatures", colour: "#ffca73", symbol: "◆" },
  "cornish-mysteries": { label: "Cornish Mysteries", colour: "#73e2d0", symbol: "△" },
} as const;

export type MapCategorySlug = keyof typeof MAP_CATEGORIES;

export type PublicMapEncounter = {
  slug: string;
  title: string;
  category: string;
  categorySlug: string;
  latitude: number;
  longitude: number;
  locationLabel: string;
  date: string | null;
  summary: string;
};

export function categoryMapStyle(slug: string) {
  return MAP_CATEGORIES[slug as MapCategorySlug] ?? { label: "Other encounter", colour: "#f2e9d8", symbol: "●" };
}

export function filterMapEncounters(encounters: PublicMapEncounter[], category: string) {
  return category === "all" ? encounters : encounters.filter((encounter) => encounter.categorySlug === category);
}

export function encountersToGeoJson(encounters: PublicMapEncounter[]) {
  return {
    type: "FeatureCollection" as const,
    features: encounters.map((encounter) => ({
      type: "Feature" as const,
      id: encounter.slug,
      geometry: { type: "Point" as const, coordinates: [encounter.longitude, encounter.latitude] },
      properties: {
        slug: encounter.slug,
        categorySlug: encounter.categorySlug,
        colour: categoryMapStyle(encounter.categorySlug).colour,
      },
    })),
  };
}
