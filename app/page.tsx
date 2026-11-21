import Image from "next/image";
import Link from "next/link";
import { AskForm } from "@/components/ask-form";
import { HeroMotion } from "@/components/hero-motion";
import { DSD_SITE } from "@/lib/workforce/area-doors";
import "./home.css";
import { HomeTaskFinder } from "@/components/home-task-finder";
import { upcomingObservances, observanceDate } from "@/lib/calendar";
import { currentUnit } from "@/lib/unit";

export const dynamic = "force-dynamic";

/**
 * Preserve the approved landing imagery. Owner clarification 2026-11-16:
 * show the navigation beneath the agency banner, then the hero image immediately.
 */
const pathways = [
  { image: "learn", alt: "State staff of different ages and backgrounds talk around a table in a sunlit meeting room.", title: "Learn", description: "Find courses and learning pathways connected to your role, responsibilities and interests.", href: "/learn", action: "Open Learn" },
  { image: "apply-a-tool", alt: "Four colleagues planning together around a table and arranging ideas on a board.", title: "Apply a tool", description: "Use guided tools to plan a meeting, examine a decision or improve a service.", href: `${DSD_SITE}/practice`, action: "Open Practice" },
  { image: "communities", alt: "Neighbors of different ages share food at a community meal.", title: "Communities", description: "Learn about Minnesota communities, their histories and perspectives, and considerations for working together.", href: "/library?collection=minnesota-communities", action: "Open Communities" },
] as const;

export default function HomePage() {
  const upcoming = upcomingObservances();
  const unit = currentUnit();
  const heroImage = <Image className="home-hero-image" src="/images/home/people-access-culture-hero.webp" width={3840} height={1748} alt="Eight colleagues sharing perspectives around a conference table." priority quality={90} sizes="(max-width: 3840px) 100vw, 3840px" />;
  return <div className="dsd-home od">
    <section className="home-hero" aria-labelledby="home-title">
      <HeroMotion src="/videos/people-access-culture-hero.mp4">{heroImage}</HeroMotion>
      <div className="pilot-wrap home-title">
        <h1 id="home-title">People, Access and Culture</h1>
        <p>Learn, practice and apply ideas that help us understand different perspectives, work together and provide fair, respectful service.</p>
        <p className="home-guide"><Link className="home-guide-link" href="/user-guide">How to use this site</Link></p>
      </div>
    </section>

    <div className="pilot-wrap">
      <section className="pilot-section home-start" aria-labelledby="home-start-title">
        <h2 id="home-start-title">How can we help with your work?</h2>
        <div className="home-start-grid">
          <section className="pilot-task" aria-labelledby="home-find-title">
            <h3 id="home-find-title">Find resources for a task</h3>
            <p>Choose what you’re working on to find relevant learning and resources.</p>
            <HomeTaskFinder />
          </section>
          <section className="pilot-task home-ask" aria-labelledby="home-ask-title">
            <h3 id="home-ask-title">Get guidance with Ask</h3>
            <p>Describe a question about your work and continue the conversation in Ask.</p>
            <AskForm compact />
          </section>
        </div>
      </section>

      <section className="pilot-section" aria-labelledby="pilot-pathways">
        <h2 id="pilot-pathways">Explore learning, tools and communities</h2>
        <ul className="pilot-pathways">{pathways.map(item => <li key={item.title}>
          <Image src={`/images/home/${item.image}.jpg`} alt={item.alt} width={900} height={600} sizes="(min-width: 760px) 33vw, 100vw" />
          <div>
            <h3>{item.title}</h3>
            <p>{item.description}</p>
            <Link className="pilot-secondary" href={item.href}>{item.action}</Link>
          </div>
        </li>)}</ul>
      </section>

      <section className="pilot-section home-water" aria-labelledby="water-title">
        <Image src="/images/home/water-we-swim-in.jpg" alt="Two staff members meet with a family around a table in a bright room." width={1000} height={667} sizes="(min-width: 760px) 480px, 100vw" />
        <div><h2 id="water-title">The Water We Swim In</h2>
          <p>Explore culture at work through the American and Minnesota briefs and the Equity Analysis Toolkit.</p>
          <Link className="pilot-primary" href="/library?collection=curricula-water-we-swim-in-self-directed">Open the collection</Link>
        </div>
      </section>

      <section className="pilot-section" aria-labelledby="pilot-more">
        <h2 id="pilot-more">For your work</h2>
        <ul className="pilot-list">
          <li><Link href="/work"><strong>Your work</strong><span>Find learning and resources for your responsibilities, with room to explore other roles.</span></Link></li>
          <li><Link href="/trainings/cultural-humility"><strong>Cultural Humility</strong><span>Interactive training with a version for each job family.</span></Link></li>
          <li><Link href="/learn/leadership"><strong>Leadership development</strong><span>Explore a decision you face as a colleague, a new supervisor or an experienced leader.</span></Link></li>
        </ul>
      </section>
      <section className="pilot-section" aria-labelledby="pilot-explore">
        <h2 id="pilot-explore">Within DSD and across DHS</h2>
        <ul className="pilot-list">
          {unit.id === "dsd"
            ? <li><Link href="/areas/dsd"><strong>The Disability Services Division</strong><span>The division’s programs, people and partnerships within the agency.</span></Link></li>
            : <li><Link href="/areas/dsd"><strong>The DSD example</strong><span>Explore the division’s program within the wider agency.</span></Link></li>}
          <li><Link href="/areas"><strong>Across DHS</strong><span>People, programs and partnerships across the Department of Human Services.</span></Link></li>
        </ul>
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

    </div>
  </div>;
}
