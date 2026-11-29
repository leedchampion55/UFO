import type { Metadata } from "next";
import { PageHero } from "@/components/PageHero";
import { isStagingPublicPreview } from "@/lib/public-preview";

export const metadata: Metadata = { title: "Contact" };
export default function ContactPage() {
  const publicPreview = isStagingPublicPreview();
  return <main><PageHero eyebrow="Contact" title="Get in touch" copy="The general inbox isn’t open yet, but contributors can securely manage encounters they’ve already shared." /><section className="section contact-section"><div className="container contact-grid"><div><p className="eyebrow">Already shared a story?</p><h2>Change the name or remove the encounter</h2><p>{publicPreview ? "Contributor recovery tools are paused during this read-only preview." : "Use the case reference and private recovery token you received after submitting. You can remove your public name, or take the encounter out of public view and erase your contact details."}</p>{publicPreview ? <span className="button preview-disabled" aria-disabled="true">Management paused</span> : <a className="button" href="/removal-request">Manage my encounter</a>}</div><div><p className="eyebrow">General enquiries</p><h2>The inbox isn’t open just yet</h2><p>We still need to confirm the project’s public email address. Rather than give you a contact form that goes nowhere—a surprisingly popular internet tradition—we’ll leave this clearly marked until it’s ready.</p><div className="contact-status"><span>Not yet open</span><p>General contact details will appear here when confirmed</p></div></div></div></section></main>;
}
