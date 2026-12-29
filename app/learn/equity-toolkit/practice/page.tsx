import Link from "next/link";
import { currentUnit } from "@/lib/unit";
import { DHS_EQUITY_TOOLKIT } from "@/lib/unit-redirects";
import { publishedLibraryLinks } from "@/lib/equity-toolkit/library-links";
import { WorkedExample } from "@/components/equity-toolkit/worked-example";
import { ToolkitPractice } from "@/components/equity-toolkit/toolkit-practice";
import { ResourceDownloads } from "@/components/resource-downloads";
import "@/components/equity-toolkit/equity-toolkit.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Practice with the Equity Analysis Toolkit" };

/**
 * Moved from the original One DSD app on 2026-12-07. Its private decision workspace was not moved; "Work through
 * your decision" opens this application's analysis toolkit instead.
 */
export default async function ToolkitPracticePage() {
  const dsd = currentUnit().id === "dsd";
  const library = await publishedLibraryLinks(["ja-plain-language", "ja-language-access-checklist"]);
  return <div className="shell">
    <p className="crumbs"><Link href="/learn/equity-toolkit">Equity Analysis Toolkit</Link> › Practice</p>
    <h1>Practice with the Equity Analysis Toolkit</h1>
      {dsd ? <p><Link href="/equity-review">Review a decision</Link> · <Link href="/learn/equity-in-practice#quarterly-reporting">Connect findings to quarterly reporting</Link></p> : null}
    <p className="reading">Explore an example, or work through a question of your own. Keep your analysis, useful resources, and next steps together.</p>
    <ResourceDownloads slug="dhs-equity-analysis-toolkit" title="DHS Equity Analysis Toolkit" noun="toolkit" share="/learn/equity-toolkit/practice" />
    <details className="toolkit-supporting" open>
      <summary>Watch the worked example</summary>
      <WorkedExample library={library} />
    </details>
    <details className="toolkit-supporting" id="try-a-practice-decision">
      <summary>Try a practice decision</summary>
      <ToolkitPractice dsd={dsd} />
    </details>
    <details className="toolkit-supporting">
      <summary>Work through your decision</summary>
      <p className="reading">When you have a real decision in hand, choose a tool for the stage your work is at, record your notes and download a copy. Use a general description of the work and leave out names, case details and other confidential information.</p>
      <p><Link className="button" href="/practice/analysis-toolkit">Open the analysis toolkit</Link></p>
    </details>
    <details className="toolkit-supporting" id="toolkit-resources">
      <summary>Toolkit and related resources</summary>
      <p className="reading">Open resources at any time. You do not need to finish a lesson or practice activity. Follow DHS instructions for access to internal materials and any required review.</p>
      <ul>
        <li><a href="https://mn.gov/dhs/assets/equity-policy_tcm1053-646921.pdf">DHS Equity Policy</a></li>
        <li><Link href={DHS_EQUITY_TOOLKIT}>DHS Equity Analysis Toolkit</Link></li>
        <li><Link href={dsd ? "/minnesota-communities" : "/library?collection=minnesota-communities"}>Minnesota community briefs</Link></li>
        <li><Link href="/learn/equity-toolkit/policy-review">Equity analysis for policy review</Link></li>
      </ul>
    </details>
  </div>;
}
