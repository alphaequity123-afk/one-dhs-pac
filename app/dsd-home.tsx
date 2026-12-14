import Image from "next/image";
import Link from "next/link";
import "./home.css";
import { upcomingObservances, observanceDate } from "@/lib/calendar";
import { currentUnit } from "@/lib/unit";
import { getStyle, styleHref } from "@/lib/leadership/styles";
import { EQUITY_ZONES } from "@/lib/leadership/styles/equity";
import { LandingActions } from "@/components/landing-actions";
import { finderTasks } from "@/lib/task-finder";
import { DsdWelcomeVideo } from "@/components/dsd-welcome-video";

import { StaffScenarioLinks } from "@/components/staff-scenario-links";
import { DecisionLinks } from "@/components/decision-links";

const pathways = [
  { image: "learn", alt: "State staff of different ages and backgrounds talk around a table in a sunlit meeting room.", title: "Learn", description: "Find courses and learning pathways connected to your role, responsibilities and interests.", href: "/learn", action: "Open Learn" },
  { image: "apply-a-tool", alt: "Four colleagues planning together around a table and arranging ideas on a board.", title: "Apply a tool", description: "Use guided tools to plan a meeting, examine a decision or improve a service.", href: "/practice/disability", action: "Open Practice" },
  { image: "communities", alt: "Neighbors of different ages share food at a community meal.", title: "Communities", description: "Learn about Minnesota communities, their histories and perspectives, and considerations for working together.", href: "/minnesota-communities", action: "Open Communities" },
  { image: "research", alt: "Five colleagues around a table sorting colored note cards beside a laptop, with the State Capitol outside the window.", title: "Research", description: "Find studies, data, laws and community background, and see what kind of evidence each one is.", href: "/research-and-evidence", action: "Open Research" },
] as const;

export function DsdHome() {
  const unit = currentUnit();
  const upcoming = upcomingObservances();
  return <div className="dsd-home od" data-unit="dsd">
    <section className="home-hero pac-fullhero" aria-labelledby="home-title">
      <div className="pac-fullhero-photo">
        <DsdWelcomeVideo />
        <div className="pac-fullhero-title">
          <h1 id="home-title">People, Access and Culture</h1>
          <p className="home-tagline">A place to learn, plan and act.</p>
        </div>
      </div>
      <div className="pac-fullhero-lead">
        <p>Learning, guidance and practical tools to support equity in how we work together and serve Minnesotans.</p>
      </div>
    </section>

    <LandingActions tasks={finderTasks(unit)} />
    <div className="pilot-wrap">
      <div className="home-first"><ul className="home-doors">
        <li><Link href="/work"><strong>Your work</strong><span>Learning and resources for your role.</span></Link></li>
        <li><Link href={"/start"}><strong>Begin with equity</strong><span>A starting point for equity in everyday practice.</span></Link></li>
        <li><Link href="/program-introduction"><strong>Start with the introduction</strong><span>What this program is, who it is for, and why it exists.</span></Link></li>
        <li><Link href="/walkthrough"><strong>Take the tour</strong><span>Explore One DSD with Gary and Kelly in three minutes.</span></Link></li>
      </ul></div>
      <section className="pilot-section home-framework" aria-labelledby="inside-dsd-home"><h2 id="inside-dsd-home">Inside DSD</h2><p>Stories, ideas and connections from across our division.</p><Link className="pilot-secondary" href="/one-dsd/amplify/inside-dsd">Explore Inside DSD</Link></section>
      <section className="pilot-section home-framework" aria-labelledby="framework-home"><h2 id="framework-home">Understanding into Action</h2><p>Use cultural understanding to listen, adapt, and follow through in everyday work.</p><Link className="pilot-secondary" href="/understanding-into-action">Explore the seven principles</Link></section>
      <p><Link href="/culture-navigator">Practice a conversation in Culture Navigator</Link></p>
      <p className="home-approaches landing-approaches"><Link className="home-approaches-button" href="/approaches-and-impact">Approaches to equity and their impact</Link></p>

      <section className="pilot-section" aria-labelledby="pilot-pathways">
        <h2 id="pilot-pathways">Explore learning, tools, communities and research</h2>
        <ul className="pilot-pathways">{pathways.map(item => <li key={item.title}>
          <Image src={`/images/home/${item.image}.jpg`} alt={item.alt} width={900} height={600} sizes="(min-width: 1100px) 25vw, (min-width: 760px) 50vw, 100vw" />
          <div>
            <h3>{item.title}</h3>
            <p>{item.description}</p>
            <Link className="pilot-secondary" href={item.href}>{item.action}</Link>
          </div>
        </li>)}</ul>
      </section>

      <StaffScenarioLinks />
      <details className="combined-extra"><summary>More guided tasks</summary><DecisionLinks /></details>

      <section className="pilot-section home-leadership-clean" aria-label={`${unit.short} leadership`}>
        <Link className="leadership-continue" href="/learn/leadership"><span>{`Explore ${unit.short} Leadership`}</span><span className="leadership-continue-arrow" aria-hidden="true">&#8250;</span></Link>
        <div className="home-equity-bar" aria-labelledby="home-equity-title">
          <h3 id="home-equity-title">How the styles relate to advancing equity</h3>
          <div className="home-equity-scale" aria-hidden="true"><span>Works against equity</span><span>Most directly advances equity</span></div>
          <ol>{EQUITY_ZONES.map(zone => <li key={zone.id} className={`home-zone home-zone-${zone.id}`}>
            <strong>{zone.label}</strong>
            <ul>{zone.styles.map(slug => { const style = getStyle(slug)!; return <li key={slug}><Link href={styleHref(slug)}>{style.name.replace(/ leadership$/, "")}</Link></li>; })}</ul>
          </li>)}</ol>
        </div>
      </section>

      <section className="pilot-section" aria-labelledby="pilot-more">
        <div className="pilot-section-heading"><h2 id="pilot-more">Coming up and keep learning</h2><Link href="/calendar">Open the {unit.calendar}</Link></div>
        <div className="home-row">
          <ul className="pilot-list">{upcoming.slice(0, 3).map(entry => <li key={`${entry.id}-${entry.start}`}>
            <Link className="pilot-calendar-row" href={`/calendar#${entry.id}-${entry.start}`}>
              <span className="pilot-date" aria-hidden="true"><span>{new Date(`${entry.start}T12:00:00Z`).toLocaleString("en-US", { month: "short", timeZone: "UTC" })}</span><strong>{Number(entry.start.slice(-2))}</strong></span>
              <span><strong>{entry.name}</strong><span>{observanceDate(entry.start)}{!entry.confirmed ? " · Date to confirm" : ""}</span></span>
            </Link>
          </li>)}</ul>
          <ul className="pilot-list">
            <li><Link href="/one-dsd/workplace/explore"><strong>Explore at your own pace</strong><span>Choose a reflection for your work or personal growth. Participation is optional; start wherever it helps.</span></Link></li>
            <li><Link href="/work"><strong>Your work</strong><span>Find learning and resources for your responsibilities, with room to explore other roles.</span></Link></li>
            <li><Link href="/minnesota-communities/prepare"><strong>Prepare for a conversation</strong><span>Plan a community meeting or a conversation about services, with questions and access arrangements ready.</span></Link></li>
            <li><Link href="/trainings/cultural-humility"><strong>Cultural Humility</strong><span>Interactive training with a version for each job family.</span></Link></li>
            <li><Link href="/r/disability-rights-identity-and-belonging"><strong>Disability, Rights, Identity, and Belonging</strong><span>See disability as part of a person&apos;s identity and culture.</span></Link></li>
          </ul>
        </div>
      </section>
    </div>
  </div>;
}
