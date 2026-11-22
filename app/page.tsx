import Image from "next/image";
import Link from "next/link";
import { DsdPracticeLinks } from "@/components/dsd-practice-links";
import { AskForm } from "@/components/ask-form";
import { HeroMotion } from "@/components/hero-motion";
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
  { image: "apply-a-tool", alt: "Four colleagues planning together around a table and arranging ideas on a board.", title: "Apply a tool", description: "Use guided tools to plan a meeting, examine a decision or improve a service.", href: "/practice/disability", action: "Open Practice" },
  { image: "communities", alt: "Neighbors of different ages share food at a community meal.", title: "Communities", description: "Learn about Minnesota communities, their histories and perspectives, and considerations for working together.", href: "/communities", action: "Open Communities" },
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
        <p>People with disabilities should have a meaningful say in their lives and opportunities to belong, contribute and grow. Together, we can make our services and our workplace more responsive to the people who rely on them.</p>
        <p><Link className="home-guide-link" href="/start">Begin with equity in practice</Link></p>
        <p className="home-guide"><Link className="home-guide-link" href="/user-guide">How to use this site</Link></p>
      </div>
    </section>

    <div className="pilot-wrap">
      <section className="pilot-section home-water home-featured" aria-labelledby="featured-title">
        <Image src="/images/home/featured-leadership.4k.webp" alt="A supervisor listens as a colleague explains an idea to a small team gathered by tall office windows; one team member uses a wheelchair." width={3840} height={2560} sizes="(min-width: 760px) 560px, 100vw" />
        <div><p className="home-featured-kicker">Featured</p><h2 id="featured-title">One DSD Leadership</h2>
          <p>Leadership shapes whether people get service that is fair, respectful and easy to understand. Explore leadership styles, how each one affects the people you lead, and what to try next.</p>
          <Link className="pilot-primary" href="/learn/leadership">Explore One DSD Leadership</Link>
        </div>
      </section>

      <section className="pilot-section home-start home-start-compact" aria-labelledby="home-start-title">
        <h2 id="home-start-title">Find a helpful place to begin</h2>
        <div className="home-start-toggles">
          <details className="home-toggle">
            <summary>Find something</summary>
            <div className="pilot-task">
              <p>You may be helping someone explore employment, inviting people to shape a service or welcoming a new colleague. Find guidance for the next step.</p>
              <HomeTaskFinder />
            </div>
          </details>
          <details className="home-toggle">
            <summary>Ask a question</summary>
            <div className="pilot-task home-ask">
              <p>Describe the question you are trying to resolve. Ask can help you consider options, examine assumptions and find supporting sources.</p>
              <AskForm compact />
            </div>
          </details>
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

      <section className="pilot-section home-water home-featured" aria-labelledby="featured-course-title">
        <Image src="/images/home/featured-course-disability-rights.4k.webp" alt="Three adults work at pottery wheels in a sunny studio; the woman in front, who uses a wheelchair, smiles as she shapes a bowl." width={3840} height={2160} sizes="(min-width: 760px) 560px, 100vw" />
        <div><p className="home-featured-kicker">Featured course</p><h2 id="featured-course-title">Disability, Rights, Identity, and Belonging</h2>
          <p>See disability as part of a person&apos;s identity and culture, not only a need to be managed. Compare ways of understanding disability, notice the barriers around a person, and respect identity without asking anyone to speak for everyone.</p>
          <Link className="pilot-primary" href="/learning/self-directed/index.html?course=F09">Start the course</Link>
        </div>
      </section>

      <DsdPracticeLinks compact />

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
        <h2 id="pilot-more">Keep learning together</h2>
        <ul className="pilot-list">
          <li><Link href="/work"><strong>Your work</strong><span>Find learning and resources for your responsibilities, with room to explore other roles.</span></Link></li>
          <li><Link href="/trainings/cultural-humility"><strong>Cultural Humility</strong><span>Interactive training with a version for each job family.</span></Link></li>
          <li><Link href="/learn/leadership"><strong>One DSD Leadership</strong><span>Explore a decision you face as a colleague, a new supervisor or an experienced leader.</span></Link></li>
        </ul>
      </section>
      <section className="pilot-section" aria-labelledby="pilot-equity">
        <h2 id="pilot-equity">Begin with equity</h2>
        <p>A person can receive an invitation and still be unable to take part. Begin with dignity, fairness, access, belonging and accountability—and what those values ask of us when someone encounters a barrier.</p>
        <Link className="pilot-primary" href="/start">Introduction to equity in practice</Link>
      </section>


    </div>
  </div>;
}
