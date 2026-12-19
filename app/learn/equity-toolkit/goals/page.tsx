import Link from "next/link";
import { byUnit, currentUnit } from "@/lib/unit";
import goalModel from "@/data/equity-toolkit/equity-goals.json";
import { publishedLibraryLinks } from "@/lib/equity-toolkit/library-links";
import { EquityGoalExperience } from "@/components/equity-toolkit/equity-goal-experience";
import { ResourceDownloads } from "@/components/resource-downloads";
import "@/components/equity-toolkit/equity-toolkit.css";

export const dynamic = "force-dynamic";
export function generateMetadata() { return { title: byUnit({ dsd: "Six equity goals and work plan", dhs: "ADSA’s six equity goals" }) }; }

/**
 * Moved from the original One DSD app on 2026-12-07. The six goals belong to the Aging and Disability Services
 * Administration; One DHS presents them as one administration's goals, not DHS-wide goals. The work plan keeps its
 * #equity-work-plan anchor.
 */
export default async function ToolkitGoalsPage() {
  const unit = currentUnit();
  const dsd = unit.id === "dsd";
  const resourceLinks = await publishedLibraryLinks(goalModel.goals.flatMap(goal => goal.resources.map(resource => resource.id)));
  return <div className="shell">
    <p className="crumbs"><Link href="/learn/equity-toolkit">Equity Analysis Toolkit</Link> › {dsd ? "Six goals and work plan" : "ADSA’s six equity goals"}</p>
    <h1>{dsd ? "Aging and Disability Services Administration six goals and work plan" : "ADSA’s six equity goals"}</h1>
    {dsd
      ? <p className="reading">Explore the Aging and Disability Services Administration’s six equity goals, find related resources, and prepare a three-goal work plan where this implementation plan applies.</p>
      : <p className="reading">The Aging and Disability Services Administration (ADSA) set six equity goals in its Equity and Inclusion Implementation Plan. They are one administration’s goals, not department-wide DHS goals or an agency-wide requirement to choose three. Staff elsewhere in DHS can use them as an example while confirming their own priorities, requirements and decision authority.</p>}
    {dsd ? <p className="reading">These are ADSA goals, not an agency-wide requirement to choose three goals. This resource does not replace applicable policy, assigned responsibilities or decision authority.</p> : null}
    {dsd&&<p><a href="/pathways/goals?role=leader">Connect each goal to a decision, practice exercise and working draft</a></p>}
    <ResourceDownloads slug="equity-toolkit-goals" title={dsd ? "Six equity goals and work plan" : "ADSA’s six equity goals"} noun="page" download="/api/downloads/page?path=%2Flearn%2Fequity-toolkit%2Fgoals" share="/learn/equity-toolkit/goals" />
    {dsd && <p className="reading">
      <strong><Link href="/learn/adsa-goals">The six ADSA equity goals in practice</Link></strong>
      {" · "}Choose a video or go straight to the <a href="/learn/adsa-goals#resources">companion resources</a> for your goal.
    </p>}
    <p><Link href="/learn/equity-in-practice#put-it-into-practice">See the goals in a Disability Services Division video example</Link></p>
    <EquityGoalExperience unit={unit.id} siteName={unit.name} resourceLinks={resourceLinks} />
    <nav aria-label="Continue the toolkit" className="toolkit-section">
      {dsd ? <p><Link className="button" href="/learn/equity-toolkit/apply">Apply this to your work</Link></p> : null}
      <p><Link href="/learn/equity-toolkit/practice">Continue to practice with the toolkit</Link></p>
    </nav>
  </div>;
}
