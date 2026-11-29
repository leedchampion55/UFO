import Link from "next/link";
import { PageHero } from "./PageHero";
import { isStagingPublicPreview } from "@/lib/public-preview";

export function LegalPlaceholder({ type }: { type: "Privacy" | "Terms" }) {
  const publicPreview = isStagingPublicPreview();
  return (
    <>
      <PageHero eyebrow="Pre-launch draft" title={type} copy={`This ${type.toLowerCase()} page describes the Phase 2 prototype and still requires legal review before launch.`} />
      <main className="paper-section">
        <article className="container prose-paper">
          <div className="legal-warning"><strong>Requires legal review before launch.</strong> The wording below indicates the topics the final policy should cover.</div>
          <h2>Purpose of this page</h2>
          <p>The finished version will explain how What the UFO?! operates, what visitors can expect, and the responsibilities that come with using the service.</p>
          <h2>Planned coverage</h2>
          <ul>
            <li>Encounter submissions, contributor choices, moderation and publication consent.</li>
            <li>Account and discussion data once member features are introduced.</li>
            <li>Contact details, retention periods, rights and complaint routes.</li>
            <li>Deliberately generalised encounter-map locations and third-party map-tile requests.</li>
            <li>Acceptable use, intellectual property, disclaimers and service availability.</li>
          </ul>
          <p>Phase 2 stores encounter details, optional contact information and private uploads for editorial review. Public pages only show approved, published material; private contact details are kept separately and are never published.</p>
          {type === "Privacy" && <p>The Encounters Map displays only coordinates and location labels deliberately approved by an administrator. It does not derive points from contributor contact details, photographs, device metadata or unapproved location text. Loading the interactive basemap requests map styles and tiles from OpenFreeMap; its infrastructure may process limited technical request information under its <a href="https://openfreemap.org/privacy/" rel="noreferrer">own privacy policy</a>. A list-based version of every mapped case remains available without using the map controls.</p>}
          <p>Every submission receives a private recovery token. Contributors can use it to {publicPreview ? <span>remove or anonymise their encounter when contributor tools reopen</span> : <Link href="/removal-request" prefetch={false}>remove or anonymise their encounter</Link>}. This prototype still needs an operator contact address and a legally reviewed retention schedule before launch.</p>
        </article>
      </main>
    </>
  );
}
