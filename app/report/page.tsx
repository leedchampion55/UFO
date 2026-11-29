import type { Metadata } from "next";
import { PageHero } from "@/components/PageHero";
import { ReportForm } from "@/components/ReportForm";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Report an Encounter" };

export const dynamic = "force-dynamic";

export default async function ReportPage() {
  const submissionsEnabled = process.env.PUBLIC_SUBMISSIONS_ENABLED !== "false";
  const categories = await prisma.category.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true } });
  return (
    <main>
      <PageHero eyebrow="Report an encounter" title="Tell us what happened" copy="You don’t need an account, a theory or a tidy explanation. Share under a display name or anonymously; nothing is published automatically." />
      <section className="report-section"><div className="container report-layout"><div className="report-intro"><p className="marker">Take your time. Start where it makes sense.</p><h2>Your story, your choices.</h2><p>A town, stretch of coast or general area is enough—we don’t need an exact location. Contact details are optional and stay private. Matt reads every submission before anything appears publicly.</p><ul><li>No ridicule and no pressure to explain it.</li><li>You can be credited anonymously.</li><li>You don’t need to register.</li><li>You decide whether publication is allowed.</li></ul></div>{submissionsEnabled ? <ReportForm categories={categories} /> : <div className="submission-success" role="status"><span aria-hidden="true">✦</span><p className="eyebrow">Submissions paused</p><h2>We’re not taking new reports just now.</h2><p>The rest of the site is still open to explore. Please check back another time.</p></div>}</div></section>
    </main>
  );
}
