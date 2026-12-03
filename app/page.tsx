import { IntroductionVideo } from "@/components/introduction-video";
import Image from "next/image";
import Link from "next/link";
import { HeroMotion, type HeroSource } from "@/components/hero-motion";
import { DSD_SITE } from "@/lib/workforce/area-doors";
import "./home.css";
import { upcomingObservances, observanceDate } from "@/lib/calendar";
import { currentUnit } from "@/lib/unit";
import { TaskFinder } from "@/components/task-finder";
import { finderTasks } from "@/lib/task-finder";

export const dynamic = "force-dynamic";

/**
 * Preserve the approved landing imagery. Owner clarification 2026-11-16:
 * show the navigation beneath the agency banner.
 * Owner, 2026-11-30: the opening view holds what matters most on a laptop screen: title, tagline, short
 * introduction and picture side by side, then the task finder beside Learn and Ask. Everything else sits below.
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
  // Owner, 2026-12-03: One DHS has its own landing picture, so the two sites do not repeat one image.
  // It is shown still; the five-second animation belongs to the One DSD picture.
  const heroImage = unit.id === "dhs"
    ? <Image className="home-hero-image" src="/images/home/people-access-culture-hero-dhs.webp" width={3840} height={1748} alt="A colleague stands before a whiteboard that reads &quot;Nothing about us without us&quot; and speaks with seven colleagues of different ages and backgrounds seated around a conference table." priority quality={90} sizes="(min-width: 900px) 50vw, 100vw" />
    : <Image className="home-hero-image" src="/images/home/people-access-culture-hero.webp" width={3840} height={1748} alt="Eight colleagues sharing perspectives around a conference table." priority quality={90} sizes="(min-width: 900px) 50vw, 100vw" />;
  return <div className="dsd-home od">
    <section className="home-hero home-open" aria-labelledby="home-title">
      <div className="home-open-text">
        <h1 id="home-title">People, Access and Culture</h1>
        <p className="home-tagline">A place to learn, plan and act.</p>
        <p>Learn, practice and apply ideas that help us understand different perspectives, work together and provide fair, respectful service.</p>
        {/* Owner, 2026-12-03: the approaches to equity and their impact, where everyone sees them first. */}
        <p className="home-approaches"><Link className="home-approaches-button" href="/approaches-and-impact">Approaches to equity and their impact</Link></p>
        <div className="home-open-actions"><IntroductionVideo /><Link className="home-guide-link" href="/user-guide">How to use this site</Link></div>
      </div>
      <div className="home-open-picture">{unit.id === "dhs" ? heroImage : <HeroMotion sources={heroSources}>{heroImage}</HeroMotion>}</div>
    </section>

    <div className="pilot-wrap">
      <div className="home-first">
        <TaskFinder tasks={finderTasks(unit)} />
        <ul className="home-doors">
          <li><Link href="/work"><strong>Your work</strong><span>Learning and resources for your role.</span></Link></li>
          {unit.id === "dsd"
            ? <li><Link href="/start"><strong>Begin with equity</strong><span>A starting point for equity in everyday practice.</span></Link></li>
            : <li><Link href="/areas"><strong>Across DHS</strong><span>People, programs and partnerships across the agency.</span></Link></li>}
        </ul>
      </div>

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
      </section>

      <section className="pilot-section" aria-labelledby="pilot-calendar">
        <div className="pilot-section-heading"><h2 id="pilot-calendar">Coming up</h2><Link href="/calendar">Open the {unit.calendar}</Link></div>
        <ul className="pilot-list">{upcoming.slice(0, 3).map(entry => <li key={`${entry.id}-${entry.start}`}>
          <Link className="pilot-calendar-row" href={`/calendar#${entry.id}-${entry.start}`}>
            <span className="pilot-date" aria-hidden="true"><span>{new Date(`${entry.start}T12:00:00Z`).toLocaleString("en-US", { month: "short", timeZone: "UTC" })}</span><strong>{Number(entry.start.slice(-2))}</strong></span>
            <span><strong>{entry.name}</strong><span>{observanceDate(entry.start)}{!entry.confirmed ? " · Date to confirm" : ""}</span></span>
          </Link>
        </li>)}</ul>
      </section>
    </div>
  </div>;
}
