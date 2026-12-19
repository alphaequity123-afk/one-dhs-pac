import Link from "next/link";
import { byUnit, currentUnit } from "@/lib/unit";
import { DHS_EQUITY_TOOLKIT } from "@/lib/unit-redirects";
import { ResourceDownloads } from "@/components/resource-downloads";
import "@/components/equity-toolkit/equity-toolkit.css";

export function generateMetadata() { return { title: byUnit({ dsd: "Equity analysis for your work", dhs: "Equity Analysis Toolkit" }) }; }

type Start = { href: string; title: string; text: string };
type Resource = { href: string; title: string; text: string };

/**
 * Moved from the original One DSD app on 2026-12-07. The DHS Equity Analysis Toolkit is agency-wide, so the page
 * serves both sites. One DSD keeps its links to division tools still served by the original app; One DHS links to
 * pages of this application only.
 */
export default function EquityToolkitHub() {
  const unit = currentUnit();
  const dsd = unit.id === "dsd";
  const starts: Start[] = [
    { href: DHS_EQUITY_TOOLKIT, title: "Take the toolkit course", text: "Follow one DHS team through preparation and all six steps." },
    { href: "/learn/equity-toolkit/practice#try-a-practice-decision", title: "Try a practice decision", text: "Should a team switch from mailed reminders to texts? Compare the effects of your choices." },
    dsd
      ? { href: "/equity-review/toolkit", title: "Analyze a decision with the toolkit", text: "Use your own evidence or try a scheduling example in the shared One DHS workspace." }
      : { href: "/practice/analysis-toolkit", title: "Choose an analysis tool", text: "Find policy, program and data tools for the stage of your work." },
  ];
  const resources: Resource[] = [
    ...(dsd ? [{ href: "/practice/requirements", title: "Connect an analysis with applicable requirements", text: "Use the requirements crosswalk to distinguish published policy, service standards and local priorities. Record what applies, what needs confirmation and who can authorize a decision." }] : []),
    { href: "/learn/equity-in-practice", title: "See the toolkit in everyday work", text: dsd ? "Follow DSD examples connecting the Equity Outcome Map and ADSA goals with a service notice, support planning, contracting, and workforce learning." : "Watch the Equity Outcome Map, then follow examples from the Disability Services Division that connect goals with everyday decisions." },
    { href: "/equity-review/structural", title: "Examine barriers in a process", text: "Use the structural analysis workspace to map decision points, examine requirements and responsibilities, and turn evidence into an action with an owner and a review date." },
    ...(dsd ? [{ href: "/practice/clas", title: "Plan cultural and language access", text: "Use the National Culturally and Linguistically Appropriate Services Standards to prepare service-specific actions and identify the people responsible." }] : []),
    { href: "/learn/equity-toolkit/policy-review", title: "Equity analysis for policy review", text: "Read the policy review presentation here or download a copy for a team discussion." },
  ];
  return <div className="shell">
    <p className="crumbs"><Link href="/learn">Learn</Link> › Equity Analysis Toolkit</p>
    <p className="eyebrow">{dsd ? "Learning and resources" : "Department of Human Services Equity Policy"}</p>
    <h1>Equity Analysis Toolkit</h1>
    <p className="reading">Who could benefit from a change, who could face a new barrier, and how would you know?</p>
    <nav className="toolkit-starts toolkit-doors" aria-label="Start with the toolkit">
      {starts.map(start => <a href={start.href} key={start.href}>
        <strong>{start.title} <span aria-hidden="true">→</span></strong>
        <span>{start.text}</span>
      </a>)}
    </nav>
    <p className="toolkit-guide-entry">
      <a href="/learn/equity-toolkit/practice?guide=reminders#try-a-practice-decision" aria-describedby="reminders-guide-description">Show me how</a>
      <span id="reminders-guide-description">Join Kelly and Gary Banks to compare mailed reminders and texts. Listen or read at your own pace.</span>
    </p>
    <div className="toolkit-shortcuts">
      {dsd&&<p>Ready to compare reminder options? <a href="/pathways/reminders/plan">Make a decision plan</a> or <a href="/pathways/reminders/act">draft an options brief</a>.</p>}
      <p><Link href="/learn/equity-toolkit/practice#worked-example">Watch the worked example</Link> to see how a team revised a CFSS notice.</p>
      {dsd && <p>Working with a policy, notice or plan? <Link href="/equity-review/analyze">Analyze a document</Link> or <Link href="/document-review">draft an equity analysis</Link> for review.</p>}
    </div>

    <details className="toolkit-supporting toolkit-fold">
      <summary id="analysis-in-practice"><span id="analysis-in-practice-title">How can we tell if a service notice works?</span></summary>
      <p className="reading">A team revising a service notice needs to know whether people can understand it and act on it. The toolkit helps connect that question to evidence, possible barriers and a better-supported choice.</p>
      <div className="toolkit-contrast">
        <div><h3>What the record shows</h3><p>“The notice was sent.” This records an activity. It does not establish understanding or accessibility.</p></div>
        <div><h3>What the analysis still needs</h3><p>Whose next step is unclear? Which language or format barriers need attention? What do the people receiving the notice say would help?</p></div>
      </div>
      <details className="toolkit-supporting"><summary>Why the choice matters</summary>
        <p className="reading">A shorter notice can reduce reading effort, but removing an explanation may create confusion. Compare options against required content and people’s experience, state what the evidence does and does not establish, and identify what would show improvement after an authorized change.</p>
      </details>
      <p><Link href="/learn/equity-toolkit/practice#worked-example">See the reasoning in the worked example</Link></p>
    </details>

    <details className="toolkit-supporting toolkit-fold">
      <summary id="supporting-tools"><span id="supporting-tools-title">Tools and examples</span></summary>
      <p className="reading">Use these resources alongside an analysis. Begin with the question you are working on; you can return to the others as needed.</p>
      <p>Follow one decision through eight connected lessons. <Link href="/learn/equity-toolkit/curriculum">Explore equity in everyday decisions</Link></p>
      <ul className="toolkit-resources">{resources.map(resource => <li key={resource.href}><h3><Link href={resource.href}>{resource.title}</Link></h3><p>{resource.text}</p></li>)}</ul>
    </details>

    <details className="toolkit-supporting toolkit-fold">
      <summary id="toolkit-podcast"><span id="toolkit-podcast-title">Listen to the companion</span></summary>
      <p className="reading">A conversation about the DHS Equity Policy and the toolkit, with a full transcript. It plays in the audio library.</p>
      <p><Link href="/audio-library#podcast-equity-toolkit">Listen to the companion podcast</Link></p>
    </details>

    <details className="toolkit-supporting toolkit-fold">
      <summary id="toolkit-context"><span id="toolkit-context-title">Equity policy and ADSA goals</span></summary>
      {!dsd && <p className="reading">The DHS Equity Policy asks every staff member to apply the Equity Analysis Toolkit to their work. Equity professionals can help you work through a real decision.</p>}
      {dsd
        ? <p className="reading">The ADSA goals and work plan provide context for applying an analysis. They are available whenever useful; you can start the example or your own work directly.</p>
        : <p className="reading">The Aging and Disability Services Administration set six equity goals for its own work. They are one administration’s goals, not department-wide DHS goals, and can be a useful example for other areas.</p>}
      <p><Link href="/learn/equity-toolkit/goals">{dsd ? "Aging and Disability Services Administration six goals and work plan" : "ADSA’s six equity goals"}</Link></p>
      <p><Link href="/r/department-of-human-services-equity-policy-policy-summary">Read a summary of the DHS Equity Policy</Link></p>
      <details className="toolkit-supporting"><summary>About this companion</summary>
        <p className="reading">These pages are companion learning, not the official toolkit sequence. Optional practice does not replace the toolkit, required review, or engagement with affected people.</p>
      </details>
    </details>

    <details className="toolkit-supporting toolkit-fold">
      <summary id="toolkit-downloads"><span id="toolkit-downloads-title">Download or share the toolkit</span></summary>
      <p className="reading">Word, Excel, PowerPoint and PDF copies of the DHS Equity Analysis Toolkit course, and a link you can send to a colleague.</p>
      <ResourceDownloads slug="dhs-equity-analysis-toolkit" title="DHS Equity Analysis Toolkit" noun="toolkit" share="/learn/equity-toolkit" />
    </details>
    <p><Link href="/learn/equity-toolkit/practice">Continue to practice and resources</Link></p>
  </div>;
}
