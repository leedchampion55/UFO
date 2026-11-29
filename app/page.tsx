import Image from "next/image";
import Link from "next/link";
import { EncounterCard } from "@/components/EncounterCard";
import { SectionHeading } from "@/components/SectionHeading";
import { prisma } from "@/lib/prisma";
import { encounterCardData } from "@/lib/public-encounters";
import { isStagingPublicPreview } from "@/lib/public-preview";

export const dynamic = "force-dynamic";

const unknowns = [
  ["UFOs & UAPs", "ufos-uaps", "Silent lights, unexpected movements and things in the sky that refuse an easy answer.", "/category-ufo.webp"],
  ["Ghosts & Hauntings", "ghosts-hauntings", "Unexplained sounds, uneasy rooms and the feeling that you are not quite alone.", "/category-ghosts.webp"],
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
          <p className="eyebrow">A home for Cornwall’s stranger stories</p>
          <h1 id="home-hero-title">Have you seen something you can’t explain?</h1>
          <p>Perhaps it was a light over the coast, an odd figure on a quiet lane or something you still can’t quite put into words. Read other people’s accounts, share your own and make up your own mind.</p>
          <div className="hero-actions">
            {publicPreview ? <span className="button preview-disabled" aria-disabled="true">Submissions paused</span> : <Link href="/report" className="button" prefetch={false}>Share your encounter</Link>}
            <Link href="/encounters" className="button button-outline">Explore the files</Link>
          </div>
        </div>
      </section>

      <section className="section latest-section">
        <div className="container">
          <SectionHeading eyebrow="Fresh from the casebook" title="Latest encounters" copy="Recent accounts from the community, each reviewed before it reaches the archive." action={<Link className="text-link" href="/encounters">View all encounters</Link>} />
          {latest.length ? <div className="encounter-grid">{latest.map((encounter) => <EncounterCard key={encounter.slug} encounter={encounterCardData(encounter)} />)}</div> : <div className="empty-state"><span aria-hidden="true">◌</span><h3>The casebook is empty—for now</h3><p>{publicPreview ? "Submissions are paused during this read-only preview." : "If something unusual has stayed with you, you’re welcome to share it."}</p>{publicPreview ? <span className="button preview-disabled" aria-disabled="true">Submissions paused</span> : <Link className="button" href="/report" prefetch={false}>Share an encounter</Link>}</div>}
        </div>
      </section>

      <section className="home-map-preview">
        <div className="container home-map-grid">
          <div className="home-map-art" aria-hidden="true"><span className="cornwall-outline">CORNWALL</span><i className="map-signal signal-one" /><i className="map-signal signal-two" /><i className="map-signal signal-three" /><div className="map-grid-lines" /></div>
          <div className="home-map-copy"><p className="eyebrow">Across Cornwall and Scilly</p><h2>Every strange story happened somewhere.</h2><p>From lonely moorland roads to the Cornish coastline, explore where people have reported something out of the ordinary. Locations are approximate—we’re curious, not nosy.</p><Link href="/map" className="button">Explore the sightings map</Link></div>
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
            <p className="stamp">Founder’s archive · more to come</p>
            <p className="eyebrow dark">Matt’s Files</p>
            <h2>A few files of my own.</h2>
            <p>I’m Matt James. I grew up in St Agnes, and I’ve always believed there may be someone else out there. I’ve had unusual experiences of my own, too. I’ll share them here properly when they’re ready—no dramatic reconstruction required.</p>
            <Link href="/matts-files" className="ink-link">Open Matt’s Files</Link>
          </div>
        </div>
      </section>

      <section className="section unknown-section">
        <div className="container">
          <SectionHeading eyebrow="Choose your rabbit hole" title="Explore the unknown" copy="Start with whatever keeps you looking up—or makes you walk a little faster on the way home." />
          <div className="unknown-grid">
            {unknowns.map(([title, slug, copy, image], index) => (
              <Link href={`/encounters?category=${slug}`} className="unknown-tile" key={title}>
                {/* These small WebP illustrations use class-based geometry because the strict CSP intentionally blocks inline styles. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={image} alt={`Illustrative atmospheric scene for ${title}; not encounter evidence`} width="768" height="512" loading="lazy" decoding="async" />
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
            <p>Bring a theory, some local knowledge or a perfectly reasonable doubt. Reading is open to everyone; verified members can join in.</p>
            <Link className="button button-outline" href="/mothership">Enter the community</Link>
          </div>
          <div className="topic-stack">{discussions.length ? discussions.map((topic) => <Link href={`/mothership/${topic.slug}`} className="topic-row" key={topic.slug}><i className="topic-icon" aria-hidden="true">{topic.category.icon}</i><div><span>{topic.category.name}</span><h3>{topic.title}</h3></div><p>{topic._count.replies}<small>replies</small></p></Link>) : <div className="empty-state compact"><h3>It’s quiet in here—for now</h3><p>{publicPreview ? "You can look around during this read-only preview, but posting is paused." : "Verified members can start the first discussion."}</p>{publicPreview ? <span className="button button-small preview-disabled" aria-disabled="true">Posting paused</span> : <Link className="button button-small" href="/mothership/new" prefetch={false}>Start a discussion</Link>}</div>}</div>
        </div>
      </section>

      <section className="final-cta">
        <div className="cta-saucer" aria-hidden="true"><span /></div>
        <div className="container">
          <p className="marker">No ridicule. No rush to explain.</p>
          <h2>Still thinking about what happened?</h2>
          <p>Tell us what you remember. A strange story doesn’t need a neat answer to be worth hearing.</p>
          {publicPreview ? <span className="button preview-disabled" aria-disabled="true">Submissions paused</span> : <Link className="button" href="/report" prefetch={false}>Share your encounter</Link>}
        </div>
      </section>
    </main>
  );
}
