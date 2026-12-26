import Image from "next/image";
import Link from "next/link";
import "./home.css";
import { upcomingObservances, observanceDate } from "@/lib/calendar";
import { byUnit, currentUnit } from "@/lib/unit";
import { getStyle, styleHref } from "@/lib/leadership/styles";
import { EQUITY_ZONES } from "@/lib/leadership/styles/equity";
import { LandingActions } from "@/components/landing-actions";
import { finderTasks } from "@/lib/task-finder";
import { PersonalWelcome } from "@/components/personal-welcome";

export const dynamic = "force-dynamic";

/**
 * Keep the two applications' destinations and introductory copy distinct.
 * The same complete group portrait sits beside the opening on both sites.
 */
type Home = { introduction: string; secondDoor: { href: string; title: string; text: string }; practice: { href: string; action: string }; communities: string };
const HOME: Record<"dhs" | "dsd", Home> = {
  dhs: {
    introduction: "Learning, guidance and practical tools to support equity in how we work together and serve Minnesotans.",
    secondDoor: { href: "/areas", title: "Across DHS", text: "People, programs and partnerships across the agency." },
    // One DHS: the practice guides are written for the Disability Services Division, so "Apply a tool" opens the
    // agency's own Tools for your work (2026-12-07).
    practice: { href: "/learn/tools", action: "Open tools" },
    communities: "/community-briefs#directory",
  },
  dsd: {
    introduction: "Use practical tools to bring equity into your work with colleagues and Minnesotans.",
    secondDoor: { href: "/start", title: "Begin with equity", text: "A starting point for equity in everyday practice." },
    practice: { href: "/practice/disability", action: "Open Practice" },
    communities: "/minnesota-communities#directory",
  },
};

// Mirror the short labels on the compact home without replacing either unit's recommended links.
const taskLabels: Record<string, string> = {
  meeting: "Plan a community meeting",
  notice: "Write a notice",
  lead: "Support my team",
  decision: "Review a decision for equity",
  question: "Ask a question",
};

const pathways = (home: Home) => [
  { image: "learn", alt: "State staff of different ages and backgrounds talk around a table in a sunlit meeting room.", title: "Learn", description: "Find courses and learning pathways connected to your role, responsibilities and interests.", href: "/learn", action: "Open Learn" },
  { image: "apply-a-tool", alt: "Four colleagues planning together around a table and arranging ideas on a board.", title: "Apply a tool", description: "Use guided tools to plan a meeting, examine a decision or improve a service.", href: home.practice.href, action: home.practice.action },
  { image: "communities", alt: "Neighbors of different ages share food at a community meal.", title: "Communities", description: "Learn about Minnesota communities, their histories and perspectives, and considerations for working together.", href: home.communities, action: "Open Communities" },
  { image: "research", alt: "Five colleagues around a table sorting colored note cards beside a laptop, with the State Capitol outside the window.", title: "Research", description: "Find studies, data, laws and community background, and see what kind of evidence each one is.", href: "/research-and-evidence", action: "Open Research" },
] as const;

export default function HomePage() {
  const upcoming = upcomingObservances();
  const unit = currentUnit();
  const home = byUnit(HOME, unit.id);
  const tasks = finderTasks(unit).map(task => ({ ...task, label: taskLabels[task.id] ?? task.label }));
  const heroImage = <Image className="pac-fullhero-image" src="/images/home/people-access-culture-hero-team-4k.jpg"
    alt="Nine colleagues of different ages and backgrounds smile together around a conference table."
    width={3840} height={2560} preload quality={90} sizes="(max-width: 680px) 100vw, (max-width: 1470px) 49vw, 720px" />;
  return <div className="dsd-home od" data-unit={unit.id}>
    <section className="home-hero pac-fullhero" aria-labelledby="home-title">
      <div className="pac-fullhero-copy">
        <h1 id="home-title">People, Access and Culture</h1>
        <p className="home-tagline">A place to learn, practice and act.</p>
        <p className="home-introduction">{home.introduction}</p>
        <div className="home-start">
          <a className="home-task-link" href="#tasks">Find help by task</a>
          <Link href="/program-introduction">Read the introduction</Link>
        </div>
      </div>
      {heroImage}
    </section>
    <div className="home-tasks">
      <h2 id="tasks" tabIndex={-1}>What are you working on?</h2>
      <LandingActions tasks={tasks} />
    </div>
    <PersonalWelcome unit={unit.id} />
    <div className="pilot-wrap">
      <div className="home-first"><ul className="home-doors">
        <li><Link href="/work"><strong>Your work</strong><span>Learning and resources for your role.</span></Link></li>
        <li><Link href={home.secondDoor.href}><strong>{home.secondDoor.title}</strong><span>{home.secondDoor.text}</span></Link></li>
        <li><Link href="/program-introduction"><strong>Start with the introduction</strong><span>What this program is, who it is for, and why it exists.</span></Link></li>
        {unit.id === "dsd" ? <li><Link href="/walkthrough"><strong>Read the tour</strong><span>What each part of the site offers, and where to start.</span></Link></li> : null}
      </ul></div>
      {unit.id === "dsd" ? <section className="pilot-section home-framework" aria-labelledby="inside-dsd-home"><h2 id="inside-dsd-home">Inside DSD</h2><p>Stories, ideas and connections from across our division.</p><Link className="pilot-secondary" href="/one-dsd/amplify/inside-dsd">Explore Inside DSD</Link></section> : null}
      <section className="pilot-section home-framework" aria-labelledby="framework-home"><h2 id="framework-home">Understanding into Action</h2><p>Use cultural understanding to listen, adapt, and follow through in everyday work.</p><Link className="pilot-secondary" href="/understanding-into-action">Explore the seven principles</Link></section>
      <p className="home-approaches landing-approaches"><Link className="home-approaches-button" href="/approaches-and-impact">Approaches to equity and their impact</Link></p>

      <section className="pilot-section" aria-labelledby="pilot-pathways">
        <h2 id="pilot-pathways">Explore learning, tools, communities and research</h2>
        <ul className="pilot-pathways">{pathways(home).map(item => <li key={item.title}>
          <Image src={`/images/home/${item.image}.jpg`} alt={item.alt} width={900} height={600} sizes="(min-width: 1100px) 25vw, (min-width: 760px) 50vw, 100vw" />
          <div>
            <h3>{item.title}</h3>
            <p>{item.description}</p>
            <a className="pilot-secondary" href={item.href}>{item.action}</a>
          </div>
        </li>)}</ul>
      </section>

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

      {unit.id === "dsd" ? <>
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
            <li><Link href="/learning/self-directed/index.html?course=F09"><strong>Disability, Rights, Identity, and Belonging</strong><span>See disability as part of a person&apos;s identity and culture.</span></Link></li>
          </ul>
        </div>
      </section>
      </> : <>
      <section className="pilot-section" aria-labelledby="pilot-calendar">
        <div className="pilot-section-heading"><h2 id="pilot-calendar">Coming up</h2><Link href="/calendar">Open the {unit.calendar}</Link></div>
        <ul className="pilot-list">{upcoming.map(entry => <li key={`${entry.id}-${entry.start}`}>
          <Link className="pilot-calendar-row" href={`/calendar#${entry.id}-${entry.start}`}>
            <span className="pilot-date" aria-hidden="true"><span>{new Date(`${entry.start}T12:00:00Z`).toLocaleString("en-US", { month: "short", timeZone: "UTC" })}</span><strong>{Number(entry.start.slice(-2))}</strong></span>
            <span><strong>{entry.name}</strong><span>{observanceDate(entry.start)}{!entry.confirmed ? " · Date to confirm" : ""}</span></span>
          </Link>
        </li>)}</ul>
      </section>


      <section className="pilot-section" aria-labelledby="pilot-more">
        <h2 id="pilot-more">For your work</h2>
        <ul className="pilot-list">
          <li><Link href="/one-dsd/workplace/explore"><strong>Explore at your own pace</strong><span>Choose a reflection for your work or personal growth. Participation is optional; start wherever it helps.</span></Link></li>
            <li><Link href="/work"><strong>Your work</strong><span>Find learning and resources for your responsibilities, with room to explore other roles.</span></Link></li>
          <li><Link href="/areas/dsd"><strong>The DSD example</strong><span>Explore the division’s program within the wider agency.</span></Link></li>
          <li><Link href="/minnesota-communities/prepare"><strong>Prepare for a conversation</strong><span>Plan a community meeting or a conversation about services, with questions and access arrangements ready.</span></Link></li>
          <li><Link href="/trainings/cultural-humility"><strong>Cultural Humility</strong><span>Interactive training with a version for each job family.</span></Link></li>
        </ul>
      </section>
      </>}
    </div>
  </div>;
}
