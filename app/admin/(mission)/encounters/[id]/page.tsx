import Image from "next/image";
import { notFound } from "next/navigation";
import { moderateEncounter, removeMedia, updateEncounter, updateEncounterMapLocation, uploadAdminMedia } from "@/app/admin/actions";
import { AdminMapEditor } from "@/components/AdminMapEditor";
import { ConfirmDeleteForm } from "@/components/ConfirmDeleteForm";
import { requireStrongAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export default async function AdminEncounterPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireStrongAdmin(`/admin/encounters/${id}`);
  const [encounter, categories] = await Promise.all([
    prisma.encounter.findUnique({ where: { id }, include: { category: true, contact: true, media: { where: { removedAt: null }, orderBy: { uploadedAt: "asc" } }, moderationHistory: { include: { administrator: true }, orderBy: { createdAt: "desc" } } } }),
    prisma.category.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
  ]);
  if (!encounter) notFound();
  const videoLinks = Array.isArray(encounter.videoLinks) ? encounter.videoLinks.join("\n") : "";

  return <>
    <header className="mission-heading"><div><p className="eyebrow">{encounter.caseReference}</p><h1>{encounter.title}</h1><span className={`status status-${encounter.status.toLowerCase()}`}>{encounter.status.replaceAll("_", " ")}</span></div></header>
    <div className="review-layout">
      <div>
        <form className="mission-form mission-panel" action={updateEncounter}>
          <input type="hidden" name="id" value={encounter.id} />
          <h2>Story and public details</h2>
          <div className="form-field"><label htmlFor="title">Title</label><input id="title" name="title" defaultValue={encounter.title} required /></div>
          <div className="form-field"><label htmlFor="categoryId">Category</label><select id="categoryId" name="categoryId" defaultValue={encounter.categoryId}>{categories.map((category) => <option value={category.id} key={category.id}>{category.name}</option>)}</select></div>
          <div className="form-field"><label htmlFor="storyContent">Published story copy</label><textarea id="storyContent" name="storyContent" rows={16} defaultValue={encounter.storyContent} required /></div>
          {encounter.originalStoryContent !== encounter.storyContent && <details className="original-testimony"><summary>View original contributor testimony</summary><p>{encounter.originalStoryContent}</p></details>}
          <div className="form-field"><label htmlFor="summary">Summary</label><textarea id="summary" name="summary" rows={3} defaultValue={encounter.summary ?? ""} /></div>
          <div className="form-row"><div className="form-field"><label htmlFor="approximateDate">Approximate date</label><input id="approximateDate" name="approximateDate" defaultValue={encounter.approximateDate ?? ""} /></div><div className="form-field"><label htmlFor="approximateLocation">Approximate location</label><input id="approximateLocation" name="approximateLocation" defaultValue={encounter.approximateLocation ?? ""} /></div></div>
          <div className="form-row"><div className="form-field"><label htmlFor="region">Region</label><input id="region" name="region" defaultValue={encounter.region ?? ""} /></div><div className="form-field"><label htmlFor="witnessCount">Witnesses</label><input id="witnessCount" name="witnessCount" type="number" min={1} defaultValue={encounter.witnessCount ?? ""} /></div></div>
          <div className="form-field"><label htmlFor="publicDisplayName">Public display name</label><input id="publicDisplayName" name="publicDisplayName" defaultValue={encounter.publicDisplayName ?? ""} /></div>
          <div className="form-field"><label htmlFor="videoLinks">Video links</label><textarea id="videoLinks" name="videoLinks" rows={3} defaultValue={videoLinks} /></div>
          <div className="check-row"><label className="check-field"><input type="checkbox" name="publishAnonymously" defaultChecked={encounter.publishAnonymously} /><span>Publish anonymously</span></label><label className="check-field"><input type="checkbox" name="featured" defaultChecked={encounter.featured} /><span>Featured story</span></label></div>
          <button className="button">Save editorial changes</button>
        </form>

        <form className="mission-form mission-panel" action={updateEncounterMapLocation}>
          <input type="hidden" name="id" value={encounter.id} />
          <h2>Public encounters map</h2>
          <p className="map-admin-note">This location is separate from contributor-supplied details. Select only a deliberately generalised point that is safe for public display.</p>
          <AdminMapEditor latitude={encounter.publicMapLatitude} longitude={encounter.publicMapLongitude} locationLabel={encounter.publicMapLocationLabel} visible={encounter.publicMapVisible} canPublish={encounter.status === "PUBLISHED" && !encounter.deletedAt} title={encounter.title} category={encounter.category.name} date={encounter.approximateDate ?? encounter.encounterDate?.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }) ?? null} />
          <div className="mission-actions"><button className="button" type="submit" name="intent" value="save">Save map location</button><button className="danger-button" type="submit" name="intent" value="remove">Remove marker</button></div>
        </form>

        <section className="mission-panel">
          <h2>Photographs</h2>
          {encounter.media.length ? <div className="admin-media-grid">{encounter.media.map((media) => <figure key={media.id}>{media.storageStatus === "READY" ? <Image src={`/api/media/${media.id}`} alt={media.alternativeText ?? "Submitted evidence"} width={media.width} height={media.height} unoptimized /> : <div className="admin-empty"><strong>{media.storageStatus.replaceAll("_", " ")}</strong><p>{media.lastStorageError ?? "Object storage reconciliation required."}</p></div>}<figcaption>{media.originalFileName}<form action={removeMedia}><input type="hidden" name="mediaId" value={media.id} /><button type="submit">Remove</button></form></figcaption></figure>)}</div> : <p>No photographs attached.</p>}
          <form className="upload-row" action={uploadAdminMedia}><input type="hidden" name="id" value={encounter.id} /><input name="photos" type="file" multiple accept="image/jpeg,image/png,image/webp" /><button className="button button-small">Add photographs</button></form>
        </section>
      </div>
      <aside>
        <section className="mission-panel moderation-box"><h2>Moderation</h2><form action={moderateEncounter}><input type="hidden" name="id" value={encounter.id} /><div className="form-field"><label htmlFor="reason">Internal reason or note</label><textarea id="reason" name="reason" rows={4} /></div><div className="moderation-actions"><button className="button" name="intent" value="publish">Approve and publish</button><button name="intent" value="needs-info">Needs information</button><button name="intent" value="reject">Reject</button>{encounter.status === "PUBLISHED" && <button name="intent" value="unpublish">Unpublish</button>}</div></form></section>
        <section className="mission-panel private-contact"><h2>Private contributor contact</h2><dl><dt>Email</dt><dd>{encounter.contact?.email ?? "Not supplied"}</dd><dt>Private name</dt><dd>{encounter.contact?.privateName ?? "Not supplied"}</dd></dl><p>Never included in public pages or responses.</p></section>
        <section className="mission-panel"><h2>Audit trail</h2><ul className="audit-list">{encounter.moderationHistory.map((item) => <li key={item.id}><strong>{item.action.replaceAll("_", " ")}</strong><span>{item.createdAt.toLocaleString("en-GB")}</span>{item.reason && <p>{item.reason}</p>}</li>)}</ul></section>
        <section className="mission-panel danger-zone"><h2>Danger zone</h2><p>Deletion anonymises the encounter and removes stored media while retaining the audit event.</p><ConfirmDeleteForm id={encounter.id} /></section>
      </aside>
    </div>
  </>;
}
