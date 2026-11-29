import type { Metadata } from "next";
import { EncounterMap } from "@/components/EncounterMap";
import { PageHero } from "@/components/PageHero";
import { getPublicMapEncounters } from "@/lib/public-map";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "The Encounters Map",
  description: "Explore approximate locations for published encounters across Cornwall and the Isles of Scilly.",
};

export default async function MapPage() {
  const encounters = await getPublicMapEncounters();
  return <>
    <PageHero eyebrow="Across Cornwall and Scilly" title="The Encounters Map" copy="See where people have reported something out of the ordinary. Every marker shows a general area, never a witness’s exact position." />
    <main className="map-page">
      <div className="container">
        <EncounterMap encounters={encounters} />
        <aside className="map-privacy-note"><strong>Approximate on purpose</strong><p>Locations are chosen for public display and deliberately generalised—we’re curious, not nosy. They never come from private contact details, photographs or hidden GPS metadata.</p></aside>
      </div>
    </main>
  </>;
}
