import Link from "next/link";
import { PageBand } from "@/components/page-band";
import { currentUnit } from "@/lib/unit";
import {
  EXISTING_ONBOARDING_RESOURCES,
  SUPERVISOR_PHASES,
  newEmployeeSteps,
  onboardingConfig,
  type UnitKey,
} from "@/lib/onboarding/content";
import "../one-dsd/workplace/workplace.css";

export function generateMetadata() {
  const unit = currentUnit();
  return {
    title: "New employee onboarding and orientation",
    description: `A welcoming start for new employees and an orientation to ${unit.name}.`,
  };
}

export default function OnboardingPage() {
  const unit = currentUnit();
  const key: UnitKey = unit.id === "dsd" ? "dsd" : "dhs";
  const cfg = onboardingConfig(key);
  const steps = newEmployeeSteps(key);

  const handoutPath = "/onboarding/day-1-handout";
  const supervisorPath = "/onboarding/supervisor-guide";

  return (
    <div className="shell workplace-page">
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link> › Onboarding and orientation
      </nav>

      <PageBand
        title="New employee onboarding and orientation"
        lead={cfg.lead}
        image="/images/water/02.webp"
      >
        <p className="workplace-lede">{cfg.equityIntro}</p>
        <p>{cfg.missionAnchor}</p>
      </PageBand>

      <section aria-labelledby="onboarding-handouts">
        <h2 id="onboarding-handouts">Printable guides to use right away</h2>
        <p>
          Everything here is voluntary, open to all staff with no sign-in, and ready to print or download in Word and PDF—nothing is tracked or saved in your browser.
        </p>
        <div className="workplace-option-cards">
          <div className="workplace-option">
            <p className="workplace-paragraph-card">
              <Link href={handoutPath}>Day-1 orientation handout (1 page)</Link>: A clean welcome sheet with the {cfg.shortName} QR code and five practical ways to use the application during the first two weeks.
              {" "}
              <a href={`/api/downloads/page?path=${encodeURIComponent(handoutPath)}&format=docx`} download>Download Word</a>
              {" · "}
              <a href={`/api/downloads/page?path=${encodeURIComponent(handoutPath)}&format=pdf`} download>Download PDF</a>
            </p>
          </div>
          <div className="workplace-option">
            <p className="workplace-paragraph-card">
              <Link href={supervisorPath}>Supervisor Day-1 to Day-90 onboarding guide</Link>: Practical steps before Day 1, a 15-minute Week 1 walkthrough script, team welcome habits, and Day 30 and Day 90 check-in prompts.
              {" "}
              <a href={`/api/downloads/page?path=${encodeURIComponent(supervisorPath)}&format=docx`} download>Download Word</a>
              {" · "}
              <a href={`/api/downloads/page?path=${encodeURIComponent(supervisorPath)}&format=pdf`} download>Download PDF</a>
            </p>
          </div>
        </div>
      </section>

      <section aria-labelledby="track-new-employee">
        <h2 id="track-new-employee">1. For new employees: your first two weeks</h2>
        <p>
          Move at your own pace—about 25 minutes total across your first couple of weeks. Start with why equity matters to the people we serve, then see how {cfg.shortName} supports real questions in your role.
        </p>
        <ul className="workplace-resources">
          {steps.map(step => (
            <li key={step.number}>
              <p className="meta">Step {step.number} · {step.time}</p>
              <h3><Link href={step.actionHref}>{step.title}</Link></h3>
              <p>{step.summary}</p>
              <p className="meta"><Link href={step.actionHref}>{step.actionLabel}</Link></p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="track-supervisor">
        <h2 id="track-supervisor">2. For supervisors and hiring managers: Day 1 to Day 90</h2>
        <p>
          New employees take their cue from how their supervisor introduces this work. Opening {cfg.shortName} together for 15 minutes in Week 1—and protecting time for team conversations—matters far more than assigning links by email.
        </p>
        <ul className="workplace-resources">
          {SUPERVISOR_PHASES.map(phase => (
            <li key={phase.timing}>
              <p className="meta">{phase.timing}</p>
              <h3>{phase.title}</h3>
              <p>{phase.goal}</p>
            </li>
          ))}
        </ul>
        <p>
          <Link href={supervisorPath}>Open the full printable Supervisor Day-1 to Day-90 guide</Link>
        </p>
      </section>

      <section aria-labelledby="track-team">
        <h2 id="track-team">3. For the workgroup: welcoming someone new together</h2>
        <p>
          Research on sustainable inclusion highlights strengths-based welcoming: helping each new member share what they bring while learning how the team actually operates.
        </p>
        <ul className="workplace-resources">
          {cfg.teamLinks.map(item => (
            <li key={item.href}>
              <h3><Link href={item.href}>{item.label}</Link></h3>
              <p>{item.note}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="onboarding-role-doors">
        <h2 id="onboarding-role-doors">Explore {cfg.shortName} by role and community</h2>
        <ul className="workplace-resources">
          {cfg.roleLinks.map(item => (
            <li key={item.href}>
              <h3><Link href={item.href}>{item.label}</Link></h3>
              <p>{item.note}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="onboarding-existing">
        <h2 id="onboarding-existing">More onboarding courses and guides in the Library</h2>
        <ul className="workplace-resources">
          {EXISTING_ONBOARDING_RESOURCES.map(item => (
            <li key={item.href}>
              <h3><Link href={item.href}>{item.title}</Link></h3>
              <p>{item.note}</p>
            </li>
          ))}
        </ul>
        <p>
          <Link href="/research-and-evidence/inclusive-interactions">Read the research companion: How working together builds inclusion</Link>
          {" · "}
          <Link href="/work">Return to Your work</Link>
        </p>
      </section>
    </div>
  );
}
