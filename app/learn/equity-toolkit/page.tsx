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
    ...(dsd ? [{ href: "/document-review", title: "Draft an equity analysis", text: "Review a document against the scan, full toolkit, policy or program questions. Bring the editable findings to your reviewer." }] : []),
    dsd
      ? { href: "/equity-review/toolkit", title: "Analyze a decision with the toolkit", text: "Bring your own evidence or explore a service-scheduling example." }
      : { href: "/practice/analysis-toolkit", title: "Choose an analysis tool", text: "Policy, program and data analysis tools arranged by the stage of your work." },
    { href: "/learn/equity-toolkit/practice#worked-example", title: "Watch the worked example", text: "Follow a practice CFSS notice revision, see the completed notes, and try a different decision." },
    { href: DHS_EQUITY_TOOLKIT, title: "Take the toolkit course", text: "Follow one DHS team through preparation and all six steps of the toolkit." },
    { href: "/learn/equity-toolkit/practice#try-a-practice-decision", title: "Try a practice decision", text: "Choose an approach at each step and see what it brings into view." },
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
    <p className="reading">Examine how a decision may affect people differently, consider alternatives, and prepare for a conversation about what should happen next.</p>
    {dsd ? null : <p className="reading">The DHS Equity Policy asks every staff member to apply the Equity Analysis Toolkit to their work. These pages help you learn and practice it; equity professionals can help you work through a real decision.</p>}
    <nav className="toolkit-starts" aria-label="Start with the toolkit">
      {starts.map(start => <div key={start.href}><Link href={start.href}>{start.title}</Link><p>{start.text}</p></div>)}
    </nav>
    <p>Follow one decision through eight connected lessons. <Link href="/learn/equity-toolkit/curriculum">Explore equity in everyday decisions</Link></p>
    {dsd ? <p>Have a policy, notice or plan in hand? <Link href="/equity-review/analyze">Analyze a document</Link></p> : null}

    <section id="analysis-in-practice" className="toolkit-section" aria-labelledby="analysis-in-practice-title">
      <p className="eyebrow">A practice example</p>
      <h2 id="analysis-in-practice-title">A completed task is only part of the story</h2>
      <p className="reading">A team revising a service notice needs to know whether people can understand it and act on it. The toolkit helps connect that question to evidence, possible barriers and a better-supported choice.</p>
      <div className="toolkit-contrast">
        <div><h3>What the record shows</h3><p>“The notice was sent.” This records an activity. It does not establish understanding or accessibility.</p></div>
        <div><h3>What the analysis still needs</h3><p>Whose next step is unclear? Which language or format barriers need attention? What do the people receiving the notice say would help?</p></div>
      </div>
      <details className="toolkit-supporting"><summary>Why the choice matters</summary>
        <p className="reading">A shorter notice can reduce reading effort, but removing an explanation may create confusion. Compare options against required content and people’s experience, state what the evidence does and does not establish, and identify what would show improvement after an authorized change.</p>
      </details>
      <p><Link href="/learn/equity-toolkit/practice#worked-example">See the reasoning in the worked example</Link></p>
    </section>

    <section id="supporting-tools" className="toolkit-section" aria-labelledby="supporting-tools-title">
      <h2 id="supporting-tools-title">Choose the support your work needs</h2>
      <p className="reading">Use these resources alongside an analysis. Begin with the question you are working on; you can return to the others as needed.</p>
      <ul className="toolkit-resources">{resources.map(resource => <li key={resource.href}><h3><Link href={resource.href}>{resource.title}</Link></h3><p>{resource.text}</p></li>)}</ul>
    </section>

    <section id="toolkit-podcast" className="toolkit-section" aria-labelledby="toolkit-podcast-title">
      <h2 id="toolkit-podcast-title">Listen to the companion</h2>
      <p className="reading">A conversation about the DHS Equity Policy and the toolkit, with a full transcript. It plays in the audio library.</p>
      <p><Link href="/audio-library#podcast-equity-toolkit">Listen to the companion podcast</Link></p>
    </section>

    <section id="toolkit-context" className="toolkit-section" aria-labelledby="toolkit-context-title">
      <h2 id="toolkit-context-title">Connect the analysis with your wider work</h2>
      {dsd
        ? <p className="reading">The ADSA goals and work plan provide context for applying an analysis. They are available whenever useful; you can start the example or your own work directly.</p>
        : <p className="reading">The Aging and Disability Services Administration set six equity goals for its own work. They are one administration’s goals, not department-wide DHS goals, and can be a useful example for other areas.</p>}
      <p><Link href="/learn/equity-toolkit/goals">{dsd ? "Aging and Disability Services Administration six goals and work plan" : "ADSA’s six equity goals"}</Link></p>
      <p><Link href="/r/department-of-human-services-equity-policy-policy-summary">Read a summary of the DHS Equity Policy</Link></p>
      <details className="toolkit-supporting"><summary>About this companion</summary>
        <p className="reading">These pages are companion learning, not the official toolkit sequence. Optional practice does not replace the toolkit, required review, or engagement with affected people.</p>
      </details>
    </section>

    <section id="toolkit-downloads" className="toolkit-section" aria-labelledby="toolkit-downloads-title">
      <h2 id="toolkit-downloads-title">Download or share the toolkit</h2>
      <p className="reading">Word, Excel, PowerPoint and PDF copies of the DHS Equity Analysis Toolkit course, and a link you can send to a colleague.</p>
      <ResourceDownloads slug="dhs-equity-analysis-toolkit" title="DHS Equity Analysis Toolkit" noun="toolkit" share="/learn/equity-toolkit" />
    </section>
    <p><Link href="/learn/equity-toolkit/practice">Continue to practice and resources</Link></p>
  </div>;
}
