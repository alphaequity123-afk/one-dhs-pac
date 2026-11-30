import { IntroductionVideo } from "@/components/introduction-video";
import Image from "next/image";
import Link from "next/link";
import { HeroMotion, type HeroSource } from "@/components/hero-motion";
import { DSD_SITE } from "@/lib/workforce/area-doors";
import "./home.css";
import { upcomingObservances, observanceDate } from "@/lib/calendar";
import { currentUnit } from "@/lib/unit";
import { getStyle, styleHref } from "@/lib/leadership/styles";
import { EQUITY_ZONES } from "@/lib/leadership/styles/equity";
import { TaskFinder } from "@/components/task-finder";
import { finderTasks } from "@/lib/task-finder";

export const dynamic = "force-dynamic";

/**
 * Preserve the approved landing imagery. Owner clarification 2026-11-16:
 * show the navigation beneath the agency banner.
 * Owner approved design 2026-11-29: title and tagline first, then the table picture, then the introduction.
 */
const pathways = [
  { image: "learn", alt: "State staff of different ages and backgrounds talk around a table in a sunlit meeting room.", title: "Learn", description: "Find courses and learning pathways connected to your role, responsibilities and interests.", href: "/learn", action: "Open Learn" },
  { image: "apply-a-tool", alt: "Four colleagues planning together around a table and arranging ideas on a board.", title: "Apply a tool", description: "Use guided tools to plan a meeting, examine a decision or improve a service.", href: `${DSD_SITE}/practice`, action: "Open Practice" },
  { image: "communities", alt: "Neighbors of different ages share food at a community meal.", title: "Communities", description: "Learn about Minnesota communities, their histories and perspectives, and considerations for working together.", href: "/library?collection=minnesota-communities", action: "Open Communities" },
  { image: "research", alt: "Five colleagues around a table sorting colored note cards beside a laptop, with the State Capitol outside the window.", title: "Research", description: "Find studies, data, laws and community background, and see what kind of evidence each one is.", href: "/research-and-evidence", action: "Open Research" },
] as const;

// The same five-second animation at four sizes (2026-11-27). The smaller files are re-encodings of
// the approved 4K original (SSIM 0.99 at their size); the original still serves the largest screens.
const heroSources: readonly HeroSource[] = [
  { src: "/videos/people-access-culture-hero-720.mp4", width: 1280 },
  { src: "/videos/people-access-culture-hero-1080.mp4", width: 1920 },
  { src: "/videos/people-access-culture-hero-1440.mp4", width: 2560 },
  { src: "/videos/people-access-culture-hero.mp4", width: 3840 },
];

export default function HomePage() {
  const upcoming = upcomingObservances();
  const unit = currentUnit();
  const heroImage = <Image className="home-hero-image" src="/images/home/people-access-culture-hero.webp" width={3840} height={1748} alt="Eight colleagues sharing perspectives around a conference table." priority quality={90} sizes="(max-width: 3840px) 100vw, 3840px" />;
  return <div className="dsd-home od">
    <section className="home-hero" aria-labelledby="home-title">
      <div className="pilot-wrap home-title">
        <h1 id="home-title">People, Access and Culture</h1>
        <p className="home-tagline">A place to learn, plan and act.</p>
        <p>Learn, practice and apply ideas that help us understand different perspectives, work together and provide fair, respectful service.</p>
        <p className="home-guide"><Link className="home-guide-link" href="/user-guide">How to use this site</Link></p>
      </div>
      <HeroMotion sources={heroSources}>{heroImage}</HeroMotion>
    </section>

      <IntroductionVideo />

    <div className="pilot-wrap">
      <TaskFinder tasks={finderTasks(unit)} />

      <section className="pilot-section" aria-labelledby="pilot-guided-tracks">
        <div style={{ background: "#f4f6f9", border: "1px solid #d5dee8", borderLeft: "4px solid #78be21", borderRadius: "6px", padding: "1.5rem 1.75rem" }}>
          <h2 id="pilot-guided-tracks" style={{ marginTop: 0 }}>Guided practice tracks</h2>
          <p style={{ maxWidth: "68ch", lineHeight: 1.55 }}>
            Start where you are and build practical judgment one step at a time—from noticing everyday cultural assumptions to navigating real encounters, redesigning routines, and stewarding culture across equity committees and teams. Voluntary, private, and non-scored.
          </p>
          <ul className="pilot-list" style={{ marginBottom: "1rem" }}>
            <li><Link href="/practice-tracks"><strong>Four-Level Practice Tracks</strong><span>Grounding, real encounters, operational practice, and culture stewardship at your own pace.</span></Link></li>
            <li><Link href="/practice-tracks#scenarios"><strong>12 Minnesota Intercultural Practice Scenarios</strong><span>Five-minute self-practice or a ready-to-run 15-minute facilitation guide for equity committees and teams.</span></Link></li>
            <li><Link href="/work-packets"><strong>Work Packets &amp; Human Consultation Handoff</strong><span>Eight downloadable working draft builders—including the Intercultural Encounter Prep Sheet—plus non-PII handoff briefs.</span></Link></li>
          </ul>
          <Link className="pilot-primary" href="/practice-tracks">Open guided practice tracks</Link>
        </div>
      </section>

      <section className="pilot-section" aria-labelledby="pilot-explore">
        <h2 id="pilot-explore"><Link className="pilot-agency-link" href="/areas">Explore DHS</Link></h2>
        <p>People, programs and partnerships across the Department of Human Services.</p>
      </section>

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

      {/* Owner decision 2026-11-22: One DHS features Leadership the same way as One DSD: the feature and the styles as one panel. */}
      <section className="pilot-section home-feature-lead" aria-labelledby="featured-title">
        <div className="home-water home-featured">
          <Image src="/images/home/featured-leadership-v2.4k.webp" alt="A supervisor listens as a colleague explains an idea to a small team gathered by tall office windows." width={3840} height={2560} sizes="(min-width: 760px) 560px, 100vw" />
          <div><p className="home-featured-kicker">Featured</p><h2 id="featured-title">{`${unit.short} Leadership`}</h2>
            <p>Leadership shapes whether people get service that is fair, respectful and easy to understand. Explore leadership styles, how each one affects the people you lead, and what to try next.</p>
            <Link className="pilot-primary" href="/learn/leadership">{`Explore ${unit.short} Leadership`}</Link>
          </div>
        </div>
        <div className="home-equity-bar" aria-labelledby="home-equity-title">
          <h3 id="home-equity-title">How the styles relate to advancing equity</h3>
          <div className="home-equity-scale" aria-hidden="true"><span>Works against equity</span><span>Most directly advances equity</span></div>
          <ol>{EQUITY_ZONES.map(zone => <li key={zone.id} className={`home-zone home-zone-${zone.id}`}>
            <strong>{zone.label}</strong>
            <ul>{zone.styles.map(slug => { const style = getStyle(slug)!; return <li key={slug}><Link href={styleHref(slug)}>{style.name.replace(/ leadership$/, "")}</Link></li>; })}</ul>
          </li>)}</ol>
        </div>
      </section>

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
          {unit.id === "dsd"
            ? <li><Link href="/areas/dsd"><strong>The Disability Services Division</strong><span>The division’s programs, people and partnerships within the agency.</span></Link></li>
            : <li><Link href="/areas/dsd"><strong>The DSD example</strong><span>Explore the division’s program within the wider agency.</span></Link></li>}
          <li><Link href="/minnesota-communities/prepare"><strong>Prepare for a conversation</strong><span>Plan a community meeting or a conversation about services, with questions and access arrangements ready.</span></Link></li>
          <li><Link href="/trainings/cultural-humility"><strong>Cultural Humility</strong><span>Interactive training with a version for each job family.</span></Link></li>
        </ul>
      </section>
    </div>
  </div>;
}
