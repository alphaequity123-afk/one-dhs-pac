import { TeachingNote } from "@/components/teaching-note";
import Link from "next/link";
import { currentUnit } from "@/lib/unit";
import { StructuralReviewWorkspace } from "@/components/equity-toolkit/structural-review-workspace";
import { ResourceDownloads } from "@/components/resource-downloads";

export const metadata = {
  title: "Structural equity analysis",
  description: "Examine barriers in a DHS process, trace decision points, and develop an action with a responsible role and a review date.",
};

/**
 * Moved from the original One DSD app on 2026-12-07; serves both sites. Answers stay in the browser; the original
 * app's anonymous completion count (switched off there) was not moved.
 */
export default function StructuralReviewPage() {
  const unit = currentUnit();
  return <div className="shell">
    <p className="crumbs"><Link href="/learn/equity-toolkit">Equity Analysis Toolkit</Link> › Structural equity analysis</p>
    <p className="eyebrow">{unit.name}</p>
    <h1>Structural equity analysis</h1>
    <p className="reading">Look closely at a process, identify where barriers arise, and connect evidence with a practical change.</p>
    <TeachingNote subject="how-systems-and-neutral-rules-create-unequal-outcomes" />
    <p className="reading">Use these eight steps for a policy, service or workplace process anywhere in DHS. Work on your own or with colleagues, and ask an equity consultant for guidance when helpful.</p>
    <p><Link href="/learn/equity-toolkit">Equity Analysis Toolkit</Link> · <Link href="/practice/analysis-toolkit">Analysis toolkit</Link> · <Link href="/support">Support and guidance</Link></p>
    <StructuralReviewWorkspace />
    <ResourceDownloads slug="structural-equity-analysis" title="Structural equity analysis" noun="page" download="/api/downloads/page?path=%2Fequity-review%2Fstructural" share="/equity-review/structural" />
  </div>;
}
