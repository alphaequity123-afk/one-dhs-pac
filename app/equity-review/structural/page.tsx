import Link from "next/link";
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
  return <div className="shell">
    <p className="crumbs"><Link href="/learn/equity-toolkit">Equity Analysis Toolkit</Link> › Structural equity analysis</p>
    <h1>Structural equity analysis</h1>
    <p className="reading">Where does a policy, service or workplace process make things harder for some people? Start with one step you’d like to understand better.</p>
    <p className="reading">These eight steps can help you check the evidence and decide what to change. Work on your own, invite colleagues or ask an equity consultant to think it through with you.</p>
    <ResourceDownloads slug="structural-equity-analysis" title="Structural equity analysis" noun="page" download="/api/downloads/page?path=%2Fequity-review%2Fstructural" share="/equity-review/structural" />
    <p><Link href="/practice/analysis-toolkit">Analysis toolkit</Link> · <Link href="/support">Support and guidance</Link></p>
    <StructuralReviewWorkspace />
  </div>;
}
