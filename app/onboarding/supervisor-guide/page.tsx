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
        <h1>A supervisor’s guide to the first 90 days</h1>
        <p>
          Your new colleague may have questions they’re unsure how to ask. Set aside time to show them how your team works, hear what they bring and follow up on what they need.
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
        <h2 id="sup-tracker">Your follow-up plan</h2>
        <p>You can print this sheet for your own notes. Please leave out health information and private employee details.</p>
        <div style={{ overflowX: "auto" }}>
          <table>
            <thead>
              <tr>
                <th scope="col">Milestone</th>
                <th scope="col">When</th>
                <th scope="col">Who helps</th>
                <th scope="col">What to revisit</th>
              </tr>
            </thead>
            <tbody>
              <tr><td>Access check &amp; Day-1 handout sent</td><td>Before Day 1</td><td>Supervisor</td><td>{"\u00A0"}</td></tr>
              <tr><td>15-minute live walkthrough of {cfg.shortName}</td><td>Week 1</td><td>Supervisor</td><td>{"\u00A0"}</td></tr>
              <tr><td>Introduce a teammate who can help</td><td>Week 1</td><td>Teammate</td><td>{"\u00A0"}</td></tr>
              <tr><td>15-minute Newcomer conversations scheduled</td><td>Weeks 2–4</td><td>Whole team</td><td>{"\u00A0"}</td></tr>
              <tr><td>Team norms &amp; unwritten rules revisited</td><td>First 30 days</td><td>Whole team</td><td>{"\u00A0"}</td></tr>
              <tr><td>Ask what’s clear and what’s getting in the way</td><td>Day 30</td><td>Supervisor</td><td>{"\u00A0"}</td></tr>
              <tr><td>Review workload and opportunities to grow</td><td>Day 90</td><td>Supervisor</td><td>{"\u00A0"}</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="sup-links" className="no-print">
        <h2 id="sup-links">Related resources</h2>
        <ul>
          <li><Link href="/onboarding/day-1-handout">First-day handout</Link></li>
          <li><Link href="/one-dsd/workplace/practice-together/newcomer-conversations">Newcomer conversations (printable team sheet)</Link></li>
          {EXISTING_ONBOARDING_RESOURCES.map(item => (
            <li key={item.href}><Link href={item.href}>{item.title}</Link></li>
          ))}
        </ul>
      </section>
    </article>
  );
}
