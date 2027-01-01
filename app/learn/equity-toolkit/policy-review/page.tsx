import Link from "next/link";
import presentation from "@/data/equity-toolkit/policy-presentation.json";
import { currentUnit } from "@/lib/unit";
import { PolicyPresentationReader } from "@/components/equity-toolkit/policy-presentation-reader";
import { ResourceDownloads } from "@/components/resource-downloads";
import "@/components/equity-toolkit/equity-toolkit.css";

export const metadata = { title: "Equity analysis for policy review" };

/**
 * Moved from the original One DSD app on 2026-12-07. The slides and the PowerPoint and PDF copies are files of this
 * application (public/documents/program-evidence). The presentation is a DHS training, so it serves both sites.
 */
export default function PolicyReviewPage() {
  const dsd = currentUnit().id === "dsd";
  return <div className="shell">
    <p className="crumbs"><Link href="/learn/equity-toolkit/resources">Equity Analysis Toolkit</Link> › Policy review</p>
    <h1>Equity analysis for policy review</h1>
    <p className="reading">Explore how equity analysis informs policy development, the questions a drafting group considers, and the relationship between analysis and leadership review.</p>
    <p className="downloads">
      <a className="chip-button" href="/documents/program-evidence/one-dsd-equity-analysis-policy.pptx" download>Download editable slides (PowerPoint)</a>
      <a className="chip-button" href="/documents/program-evidence/one-dsd-equity-analysis-policy.pdf" download>Download slides (PDF)</a>
    </p>
    <aside className="notice" aria-label="About this presentation">
      <p>{dsd ? "Adapted for One DSD from" : "Adapted from the DHS training"} <cite>{presentation.sourceTitle}</cite>, dated {presentation.sourceDate}. The original training content, diagrams and speaker notes are kept in the PowerPoint. Contacts and submission steps describe that training’s process; confirm current arrangements with the person or area responsible before acting.</p>
      <p><Link href="/r/department-of-human-services-equity-policy-policy-summary">DHS Equity Policy summary</Link> · <Link href="/support">Find the person or area responsible</Link></p>
    </aside>
    <ResourceDownloads slug="equity-toolkit-policy-review" title="Equity analysis for policy review" noun="page" download="/api/downloads/page?path=%2Flearn%2Fequity-toolkit%2Fpolicy-review" share="/learn/equity-toolkit/policy-review" />
    <PolicyPresentationReader slides={presentation.slides} />
    <section className="toolkit-section" aria-labelledby="bring-title">
      <h2 id="bring-title">Bring the analysis into your work</h2>
      <p className="reading">Identify the policy decision, the people affected, and which options remain open. Use the toolkit to examine those options and agree who will follow through.</p>
      <p><Link href="/learn/equity-toolkit/practice">Practice with the toolkit</Link> · <Link href="/support">Find support for your work</Link></p>
    </section>
  </div>;
}
