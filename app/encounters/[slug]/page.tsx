import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EncounterCard } from "@/components/EncounterCard";
import { EncounterComments } from "@/components/EncounterComments";
import { prisma } from "@/lib/prisma";
import { encounterCardData } from "@/lib/public-encounters";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const encounter = await prisma.encounter.findFirst({ where: { slug, status: "PUBLISHED", deletedAt: null }, select: { title: true, summary: true } });
  return { title: encounter?.title ?? "Case not found", description: encounter?.summary ?? undefined };
}

export default async function EncounterDetail({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ comments?: string; reported?: string }> }) {
  const { slug } = await params;
  const query = await searchParams;
  const encounter = await prisma.encounter.findFirst({
    where: { slug, status: "PUBLISHED", publishedAt: { not: null }, deletedAt: null },
    include: { category: true, media: { where: { approvedAt: { not: null }, removedAt: null, storageStatus: "READY" }, orderBy: { uploadedAt: "asc" } } },
  });
  if (!encounter) notFound();
  const related = await prisma.encounter.findMany({ where: { id: { not: encounter.id }, status: "PUBLISHED", categoryId: encounter.categoryId, founderFile: encounter.founderFile, deletedAt: null }, include: { category: true }, orderBy: { publishedAt: "desc" }, take: 2 });
  const attribution = encounter.publishAnonymously || !encounter.publicDisplayName ? "Anonymous contributor" : encounter.publicDisplayName;
  return <main className="case-page"><section className="case-hero"><Image src={encounter.category.imagePath ?? "/category-cornish.webp"} alt={`Illustrative category artwork for ${encounter.category.name}; not encounter evidence`} fill priority /><div className="case-hero-shade" /><div className="container case-hero-copy"><p className="eyebrow">Case file {encounter.caseReference}</p><h1>{encounter.title}</h1></div></section><section className="case-content"><div className="container case-layout"><aside className="case-facts" aria-label="Case facts"><p className="case-tab">What we know</p><dl><div><dt>Category</dt><dd>{encounter.category.name}</dd></div><div><dt>Approx. location</dt><dd>{encounter.approximateLocation || "Withheld"}</dd></div><div><dt>Encounter date</dt><dd>{encounter.approximateDate ?? encounter.encounterDate?.toLocaleDateString("en-GB") ?? "Not supplied"}</dd></div><div><dt>Contributor</dt><dd>{attribution}</dd></div><div><dt>Published</dt><dd>{encounter.publishedAt!.toLocaleDateString("en-GB")}</dd></div>{encounter.witnessCount && <div><dt>Witnesses</dt><dd>{encounter.witnessCount}</dd></div>}</dl></aside><article className="case-story"><p className="marker case-lead">In the contributor’s words…</p>{encounter.storyContent.split(/\n{2,}/).map((paragraph) => <p key={paragraph}>{paragraph}</p>)}<div className="editorial-note"><strong>A note from the archive</strong><p>This is one person’s account of what they experienced. Publishing it doesn’t mean any particular explanation has been proved.</p></div></article></div></section>{encounter.media.length > 0 && <section className="section evidence-section"><div className="container"><p className="eyebrow">Contributor material</p><h2>Images shared with this account</h2><p className="section-copy">These images were supplied by the contributor and approved for publication. Embedded metadata is removed before they appear here.</p><div className="evidence-grid">{encounter.media.map((media) => <figure key={media.id}><div><Image src={`/api/media/${media.id}`} fill alt={media.alternativeText ?? "Contributor-supplied encounter image"} unoptimized /></div>{media.caption && <figcaption>{media.caption}</figcaption>}</figure>)}</div></div></section>}<EncounterComments encounterId={encounter.id} slug={encounter.slug} page={Math.max(1, Number(query.comments) || 1)} reported={query.reported === "true"} /><section className="section related-section"><div className="container"><p className="eyebrow">Keep looking</p><h2>Related encounters</h2>{related.length ? <div className="encounter-grid two-up">{related.map((item) => <EncounterCard encounter={encounterCardData(item)} key={item.id} />)}</div> : <p className="section-copy">Nothing related has been published yet.</p>}<Link href="/encounters" className="text-link back-link">Back to all encounters</Link></div></section></main>;
}
