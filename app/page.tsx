import Image from "next/image";
import Link from "next/link";
import { AskForm } from "@/components/ask-form";
import { HeroMotion } from "@/components/hero-motion";
import { DSD_SITE } from "@/lib/workforce/area-doors";
import "./home.css";

/**
 * The landing page as originally approved (the One DSD home: full-width hero with its short motion loop, the title,
 * then three ways in). Owner rule 2026-11-15: the landing page stays as designed; only inner pages get calmer.
 */
const pathways = [
  { image: "learn", alt: "State staff of different ages and backgrounds talk around a table in a sunlit meeting room.", title: "Learn", description: "Courses, trainings and readings to build your understanding.", href: "/learn", action: "Open Learn" },
  { image: "apply-a-tool", alt: "Four colleagues planning together around a table and arranging ideas on a board.", title: "Apply a tool", description: "Work through a real decision, meeting, process or review.", href: `${DSD_SITE}/practice`, action: "Open Practice" },
  { image: "communities", alt: "Neighbors of different ages share food at a community meal.", title: "Communities", description: "Minnesota communities, their history and how to connect well.", href: "/library?collection=minnesota-communities", action: "Open Communities" },
] as const;

export default function HomePage() {
  const heroImage = <Image className="home-hero-image" src="/images/home/people-access-culture-hero.webp" width={3840} height={1748} alt="Eight colleagues sharing perspectives around a conference table." priority quality={90} sizes="(max-width: 3840px) 100vw, 3840px" />;
  return <div className="dsd-home od">
    <section className="home-hero" aria-labelledby="home-title">
      <div className="pilot-wrap home-title">
        <h1 id="home-title">People, Access and Culture</h1>
        <p>Learning, guidance and tools for equity in the work and workplace of the Minnesota Department of Human Services.</p>
      </div>
      <HeroMotion src="/videos/people-access-culture-hero.mp4">{heroImage}</HeroMotion>
    </section>

    <div className="pilot-wrap">
      <section className="pilot-section pilot-task" aria-label="Ask">
        <AskForm compact />
      </section>

      <section className="pilot-section" aria-labelledby="pilot-explore">
        <h2 id="pilot-explore"><Link className="pilot-agency-link" href="/areas">Explore DHS</Link></h2>
        <p>People, programs and partnerships across the Department of Human Services.</p>
      </section>

      <section className="pilot-section" aria-labelledby="pilot-pathways">
        <h2 id="pilot-pathways">Three ways in</h2>
        <ul className="pilot-pathways">{pathways.map(item => <li key={item.title}>
          <Image src={`/images/home/${item.image}.jpg`} alt={item.alt} width={900} height={600} sizes="(min-width: 760px) 33vw, 100vw" />
          <div>
            <h3>{item.title}</h3>
            <p>{item.description}</p>
            <Link className="pilot-secondary" href={item.href}>{item.action}</Link>
          </div>
        </li>)}</ul>
      </section>

      <section className="pilot-section" aria-labelledby="pilot-more">
        <h2 id="pilot-more">For your work</h2>
        <ul className="pilot-list">
          <li><Link href="/work"><strong>Your work</strong><span>What fits your job family first, and work from other job families.</span></Link></li>
          <li><Link href="/trainings/cultural-humility"><strong>Cultural Humility</strong><span>A narrated training with a version for each job family.</span></Link></li>
          <li><Link href="/library?collection=cultural-calendar"><strong>Cultural calendar</strong><span>Observances across Minnesota communities.</span></Link></li>
        </ul>
      </section>
    </div>
  </div>;
}
