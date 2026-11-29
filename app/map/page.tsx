import type { Metadata } from "next";
import Link from "next/link";
import { EncounterMap } from "@/components/EncounterMap";
import { PageHero } from "@/components/PageHero";
import { getPublicMapEncounters } from "@/lib/public-map";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "The Encounters Map",
  description: "Explore approved, deliberately generalised locations for strange encounters across Cornwall and the Isles of Scilly.",
};

export default async function MapPage() {
  const encounters = await getPublicMapEncounters();
  return <>
    <PageHero eyebrow="Signals across the Duchy" title="The Encounters Map" copy="Explore published case files by their deliberately approximate Cornish locations. Markers identify a general area—not a witness’s exact position." />
    <main className="map-page">
      <div className="container">
        {encounters.length
          ? <EncounterMap encounters={encounters} />
          : <section className="map-empty empty-state"><span aria-hidden="true">◎</span><h2>No approved map locations yet</h2><p>Matt has not approved any generalised public markers. Published stories remain available in the encounter archive.</p><Link href="/encounters" className="button">Explore the case files</Link></section>}
        <aside className="map-privacy-note"><strong>Privacy by design</strong><p>Map points are selected by an administrator for public display and intentionally generalised. They are never extracted from private contact details, photographs or hidden GPS metadata.</p></aside>
      </div>
    </main>
  </>;
}
