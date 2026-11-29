import type { Metadata } from "next";
import Link from "next/link";
import { EncounterCard } from "@/components/EncounterCard";
import { PageHero } from "@/components/PageHero";
import { prisma } from "@/lib/prisma";
import { encounterCardData } from "@/lib/public-encounters";

export const metadata: Metadata = { title: "Matt’s Files" };
export const dynamic = "force-dynamic";

export default async function MattsFilesPage() {
  const files = await prisma.encounter.findMany({ where: { founderFile: true, status: "PUBLISHED", publishedAt: { not: null }, deletedAt: null }, include: { category: true }, orderBy: { publishedAt: "desc" } });
  return <main><PageHero eyebrow="My personal archive" title="Matt’s Files" copy="These are my own experiences with the unexplained, shared in my words when I’m ready to tell them properly." /><section className="matts-archive"><div className="container archive-desk"><aside className="founder-photo"><div className="archive-emblem" role="img" aria-label="Temporary What the UFO founder archive emblem"><span className="emblem-orbit" aria-hidden="true" /><strong>WTU</strong><small>Founder Archive</small></div><p>Matt James · Founder</p></aside><article className="founder-letter"><p className="marker">From my desk</p><h2>Personal case files</h2><p>These are my own experiences. Some go back years, and some have left me with more questions than answers.</p><p>I haven’t written the full case files for the site yet. I’d rather leave the drawer empty than fill it for the sake of appearances. When they’re ready, I’ll share them here in my own words.</p><div className="signature-line">More when the files are ready — Matt</div></article><div className="file-drawer"><div className="drawer-label"><span>Personal case files</span><strong>{files.length} published</strong></div>{files.length ? <div className="encounter-grid">{files.map((file) => <EncounterCard key={file.id} encounter={encounterCardData(file)} />)}</div> : <div className="empty-file matt-empty"><span>MF-000</span><h3>The drawer is empty for now</h3><p>I’m still writing these up. They’ll appear here when they’re ready.</p></div>}<Link href="/contact" className="ink-link">Contact the project</Link></div></div></section></main>;
}
