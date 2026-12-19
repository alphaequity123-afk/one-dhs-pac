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
        <h2 id="onboarding-handouts">Guides for your first day</h2>
        <p>
          You can use either guide without signing in. Choose what helps, print a copy or download it in Word or PDF. There’s no required sequence or completion tracking.
        </p>
        <div className="workplace-option-cards">
          <div className="workplace-option">
            <p className="workplace-paragraph-card">
              <Link href={handoutPath}>First-day handout</Link> with a QR code for {cfg.shortName} and places to find help during your first weeks.
              {" "}
              <a href={`/api/downloads/page?path=${encodeURIComponent(handoutPath)}&format=docx`} download>Download Word</a>
              {" · "}
              <a href={`/api/downloads/page?path=${encodeURIComponent(handoutPath)}&format=pdf`} download>Download PDF</a>
            </p>
          </div>
          <div className="workplace-option">
            <p className="workplace-paragraph-card">
              <Link href={supervisorPath}>Supervisor guide</Link> with a 15-minute introduction and questions to revisit after 30 and 90 days.
              {" "}
              <a href={`/api/downloads/page?path=${encodeURIComponent(supervisorPath)}&format=docx`} download>Download Word</a>
              {" · "}
              <a href={`/api/downloads/page?path=${encodeURIComponent(supervisorPath)}&format=pdf`} download>Download PDF</a>
            </p>
          </div>
        </div>
      </section>

      <section aria-labelledby="track-new-employee">
        <h2 id="track-new-employee">Getting started in your new role</h2>
        <p>
          What would make your first few weeks easier? You can take a few minutes now and come back when a question comes up.
        </p>
        <ul className="workplace-resources">
          {steps.map(step => (
            <li key={step.number}>
              <p className="meta">{step.time}</p>
              <h3><Link href={step.actionHref}>{step.title}</Link></h3>
              <p>{step.summary}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="track-supervisor">
        <h2 id="track-supervisor">Welcoming a new colleague as a supervisor</h2>
        <p>
          As a supervisor or hiring manager, you can make time to explore {cfg.shortName} together. What’s one question you could help your new colleague answer this week?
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
          <Link href={supervisorPath}>Supervisor guide for the first 90 days</Link>
        </p>
      </section>

      <section aria-labelledby="track-team">
        <h2 id="track-team">How teammates can help</h2>
        <p>
          What did you have to figure out on your own when you joined? Offer to explain it, then invite your new colleague to share something that worked well on another team.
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
          <Link href="/research-and-evidence/inclusive-interactions">How working together builds inclusion</Link>
          {" · "}
          <Link href="/work">Return to Your work</Link>
        </p>
      </section>
    </div>
  );
}
