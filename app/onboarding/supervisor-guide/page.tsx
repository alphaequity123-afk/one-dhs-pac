import Link from "next/link";
import { PrintButton } from "@/components/print-button";
import { currentUnit } from "@/lib/unit";
import {
  EXISTING_ONBOARDING_RESOURCES,
  SUPERVISOR_PHASES,
  onboardingConfig,
  type UnitKey,
} from "@/lib/onboarding/content";

export function generateMetadata() {
  const unit = currentUnit();
  return {
    title: `Supervisor onboarding guide · ${unit.short}`,
    description: `A printable Day-1 to Day-90 onboarding and application orientation guide for supervisors in ${unit.name}.`,
  };
}

export default function SupervisorOnboardingGuidePage() {
  const unit = currentUnit();
  const key: UnitKey = unit.id === "dsd" ? "dsd" : "dhs";
  const cfg = onboardingConfig(key);
  const pagePath = "/onboarding/supervisor-guide";
  const docxHref = `/api/downloads/page?path=${encodeURIComponent(pagePath)}&format=docx`;
  const pdfHref = `/api/downloads/page?path=${encodeURIComponent(pagePath)}&format=pdf`;

  return (
    <article className="team-kit">
      <nav className="team-kit-back no-print" aria-label="Breadcrumb">
        <Link href="/">Home</Link> · <Link href="/onboarding">Onboarding and orientation</Link> · <Link href="/onboarding/day-1-handout">Day-1 handout</Link>
      </nav>

      <header>
        <p className="eyebrow">For supervisors and hiring managers · {cfg.unitName}</p>
        <h1>Supervisor Day-1 to Day-90 onboarding guide</h1>
        <p>
          How a new employee is welcomed sets whether equity feels like an extra compliance task or part of how we do good public service together. Use this printable sheet to guide the first 90 days—nothing is tracked or submitted.
        </p>
        <div className="downloads no-print" role="group" aria-label="Print or download Supervisor onboarding guide">
          <PrintButton />
          <a className="chip-button" href={docxHref} download>Download Word</a>
          <a className="chip-button" href={pdfHref} download>Download PDF</a>
        </div>
      </header>

      {SUPERVISOR_PHASES.map((phase, idx) => (
        <section key={phase.timing} aria-labelledby={`sup-phase-${idx}`}>
          <p className="eyebrow">{phase.timing}</p>
          <h2 id={`sup-phase-${idx}`}>{phase.title}</h2>
          <p>{phase.goal}</p>
          <ul>
            {phase.actions.map(action => <li key={action}>{action}</li>)}
          </ul>
        </section>
      ))}

      <section aria-labelledby="sup-tracker">
        <h2 id="sup-tracker">Printable milestone sheet (for your own notes)</h2>
        <p>Keep this sheet offline for your own planning—do not enter personal health or private employee information.</p>
        <div style={{ overflowX: "auto" }}>
          <table>
            <thead>
              <tr>
                <th scope="col">Milestone</th>
                <th scope="col">Target timing</th>
                <th scope="col">Who helps</th>
                <th scope="col">Notes / follow-up</th>
              </tr>
            </thead>
            <tbody>
              <tr><td>Access check &amp; Day-1 handout sent</td><td>Before Day 1</td><td>Supervisor</td><td>{"\u00A0"}</td></tr>
              <tr><td>15-minute live walkthrough of {cfg.shortName}</td><td>Week 1</td><td>Supervisor</td><td>{"\u00A0"}</td></tr>
              <tr><td>Peer buddy introduction</td><td>Week 1</td><td>Peer buddy</td><td>{"\u00A0"}</td></tr>
              <tr><td>15-minute Newcomer conversations scheduled</td><td>Weeks 2–4</td><td>Whole team</td><td>{"\u00A0"}</td></tr>
              <tr><td>Team norms &amp; unwritten rules revisited</td><td>First 30 days</td><td>Whole team</td><td>{"\u00A0"}</td></tr>
              <tr><td>Day 30 clarity &amp; access check-in</td><td>Day 30</td><td>Supervisor</td><td>{"\u00A0"}</td></tr>
              <tr><td>Day 90 growth &amp; fairness check-in</td><td>Day 90</td><td>Supervisor</td><td>{"\u00A0"}</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="sup-links" className="no-print">
        <h2 id="sup-links">Related resources</h2>
        <ul>
          <li><Link href="/onboarding/day-1-handout">Day-1 orientation handout (1 page)</Link></li>
          <li><Link href="/one-dsd/workplace/practice-together/newcomer-conversations">Newcomer conversations (printable team sheet)</Link></li>
          {EXISTING_ONBOARDING_RESOURCES.map(item => (
            <li key={item.href}><Link href={item.href}>{item.title}</Link></li>
          ))}
        </ul>
      </section>
    </article>
  );
}
