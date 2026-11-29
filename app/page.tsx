import Image from "next/image";
import Link from "next/link";
import { EncounterCard } from "@/components/EncounterCard";
import { SectionHeading } from "@/components/SectionHeading";
import { prisma } from "@/lib/prisma";
import { encounterCardData } from "@/lib/public-encounters";
import { isStagingPublicPreview } from "@/lib/public-preview";

export const dynamic = "force-dynamic";

const unknowns = [
  ["UFOs & UAPs", "ufos-uaps", "Silent lights, impossible movements and things in the sky that refuse an easy answer.", "/category-ufo.webp"],
  ["Ghosts & Hauntings", "ghosts-hauntings", "Old places, lingering presences and the feeling that you are not quite alone.", "/category-ghosts.webp"],
  ["Strange Creatures", "strange-creatures", "Unfamiliar tracks, fleeting silhouettes and Cornwall’s wilder witnesses.", "/category-creatures.webp"],
  ["Cornish Mysteries", "cornish-mysteries", "Folklore, odd histories and curious corners of the Duchy that keep their secrets.", "/category-cornish.webp"],
] as const;

export default async function Home() {
  const publicPreview = isStagingPublicPreview();
  const latest = await prisma.encounter.findMany({ where: { status: "PUBLISHED", publishedAt: { not: null }, founderFile: false, deletedAt: null }, include: { category: true }, orderBy: [{ featured: "desc" }, { publishedAt: "desc" }], take: 3 });
  const discussions = await prisma.discussion.findMany({ where: { deletedAt: null }, include: { category: true, _count: { select: { replies: { where: { deletedAt: null } } } } }, orderBy: [{ pinned: "desc" }, { lastActivityAt: "desc" }], take: 3 });
  return (
    <main>
      <section className="home-hero" aria-labelledby="home-hero-title">
        <div className="hero-art">
          <Image
            src="/reference-artwork.png"
            alt="What the UFO?! artwork: a UFO beams green light onto a Cornish tin mine above a moonlit coast"
            width={1536}
            height={1024}
            preload
            sizes="100vw"
          />
        </div>
        <div className="mobile-hero-copy">
          <p>Strange Encounters of the Cornish Kind</p>
        </div>
        <div className="container hero-intro">
          <p className="eyebrow">A curious Cornish community</p>
          <h1 id="home-hero-title">Have you seen something you can’t explain?</h1>
          <p>From strange lights over the Cornish coast to things that go bump in the night, this is your place to share experiences, explore the unexplained and decide for yourself.</p>
          <div className="hero-actions">
            {publicPreview ? <span className="button preview-disabled" aria-disabled="true">Submissions paused</span> : <Link href="/report" className="button" prefetch={false}>Share your encounter</Link>}
            <Link href="/encounters" className="button button-outline">Explore the files</Link>
          </div>
        </div>
      </section>

      <section className="section latest-section">
        <div className="container">
          <SectionHeading eyebrow="Fresh from the casebook" title="Latest encounters" copy="Approved community reports, published only after Matt has reviewed them." action={<Link className="text-link" href="/encounters">View all encounters</Link>} />
          {latest.length ? <div className="encounter-grid">{latest.map((encounter) => <EncounterCard key={encounter.slug} encounter={encounterCardData(encounter)} />)}</div> : <div className="empty-state"><span aria-hidden="true">◌</span><h3>No encounters in the archive yet</h3><p>{publicPreview ? "Encounter submissions are paused while this preview is open." : "Be the first to share something strange."}</p>{publicPreview ? <span className="button preview-disabled" aria-disabled="true">Submissions paused</span> : <Link className="button" href="/report" prefetch={false}>Share an encounter</Link>}</div>}
        </div>
      </section>

      <section className="home-map-preview">
        <div className="container home-map-grid">
          <div className="home-map-art" aria-hidden="true"><span className="cornwall-outline">CORNWALL</span><i className="map-signal signal-one" /><i className="map-signal signal-two" /><i className="map-signal signal-three" /><div className="map-grid-lines" /></div>
          <div className="home-map-copy"><p className="eyebrow">Signals across Cornwall</p><h2>Every strange story has a somewhere.</h2><p>Trace approved encounters across Cornwall and the Isles of Scilly. Every point is deliberately approximate, protecting witnesses while revealing the patterns that connect the case files.</p><Link href="/map" className="button">Explore the sightings map</Link></div>
        </div>
      </section>

      <section className="matts-preview">
        <div className="container casefile-wrap">
          <div className="casefile-photo">
            <div className="archive-emblem" role="img" aria-label="Temporary What the UFO founder archive emblem">
              <span className="emblem-orbit" aria-hidden="true" />
              <strong>WTU</strong>
              <small>Founder Archive</small>
            </div>
            <p>Temporary founder emblem</p>
          </div>
          <div className="casefile-copy">
            <p className="stamp">Founder’s archive · awaiting material</p>
            <p className="eyebrow dark">Matt’s Files</p>
            <h2>The stories that started it all.</h2>
            <p>Matt James founded What the UFO?! as a home for strange experiences told without ridicule. His own introduction and personal case files will live here once supplied—carefully presented in his words, never invented on his behalf.</p>
            <Link href="/matts-files" className="ink-link">Enter Matt’s archive</Link>
          </div>
        </div>
      </section>

      <section className="section unknown-section">
        <div className="container">
          <SectionHeading eyebrow="Choose your rabbit hole" title="Explore the unknown" copy="Begin with the question that keeps you looking up—or makes you hurry home." />
          <div className="unknown-grid">
            {unknowns.map(([title, slug, copy, image], index) => (
              <Link href={`/encounters?category=${slug}`} className="unknown-tile" key={title}>
                <Image src={image} alt={`Illustrative atmospheric scene for ${title}; not encounter evidence`} fill sizes="(max-width: 700px) 100vw, 50vw" />
                <span className="unknown-index">0{index + 1}</span>
                <div><h3>{title}</h3><p>{copy}</p><span>Browse files</span></div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section mothership-preview">
        <div className="container mothership-grid">
          <div className="mothership-copy">
            <p className="eyebrow">The Mothership</p>
            <h2>Pull up a chair. Keep an open mind.</h2>
            <p>A discussion space for thoughtful theories, local knowledge and the occasional spirited debate. Reading is open to all; posting requires a verified member account.</p>
            <Link className="button button-outline" href="/mothership">Enter the community</Link>
          </div>
          <div className="topic-stack">{discussions.length ? discussions.map((topic) => <Link href={`/mothership/${topic.slug}`} className="topic-row" key={topic.slug}><i className="topic-icon" aria-hidden="true">{topic.category.icon}</i><div><span>{topic.category.name}</span><h3>{topic.title}</h3></div><p>{topic._count.replies}<small>replies</small></p></Link>) : <div className="empty-state compact"><h3>No community transmissions yet</h3><p>{publicPreview ? "Community posting is paused during this read-only preview." : "Verified members can start the first discussion."}</p>{publicPreview ? <span className="button button-small preview-disabled" aria-disabled="true">Posting paused</span> : <Link className="button button-small" href="/mothership/new" prefetch={false}>Start a discussion</Link>}</div>}</div>
        </div>
      </section>

      <section className="final-cta">
        <div className="cta-saucer" aria-hidden="true"><span /></div>
        <div className="container">
          <p className="marker">No ridicule. Just curiosity.</p>
          <h2>Got a story nobody believes?</h2>
          <p>We’d love to hear it. No ridicule, just curiosity.</p>
          {publicPreview ? <span className="button preview-disabled" aria-disabled="true">Submissions paused</span> : <Link className="button" href="/report" prefetch={false}>Beam it in</Link>}
        </div>
      </section>
    </main>
  );
}
