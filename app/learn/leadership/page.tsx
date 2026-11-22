import Image from "next/image";
import Link from "next/link";
import { guideDownloads, styleGroups, styleHref, stylesInGroup } from "@/lib/leadership/styles";
import { currentUnit } from "@/lib/unit";

export function generateMetadata() {
  return { title: `${currentUnit().short} Leadership` };
}

/** A short map of the leadership section: purpose, why it matters, four groups of styles, four ways to keep developing. */
export default function LeadershipHome() {
  const unit = currentUnit();
  const section = `${unit.short} Leadership`;
  const dsd = unit.id === "dsd";
  const served = dsd ? "Minnesotans with disabilities and their families" : "every person the department serves";
  const downloads = guideDownloads(unit.id);
  const more = [
    { title: "Leadership courses", text: "Courses built around workplace and service decisions.", href: "/learn/leadership/courses" },
    { title: "Simulations", text: "Try a decision and see how it plays out for your team.", href: "/learn/leadership/practice" },
    { title: "Areas of practice", text: "Start from the responsibility you hold or an area of practice.", href: "/learn/leadership/areas" },
    { title: "Readings and research", text: "The evidence and readings behind the program.", href: "/learn/leadership/research" },
  ];
  return <div className="leadership-calm">
    <header className="leadership-intro">
      <div>
        <Link className="article-tag" href="/learn">Learn</Link>
        <h1>{section}</h1>
        <p className="article-lede">See how you lead, how it shapes the people around you, and what to try next.</p>
        <a className="button" href="#styles">Explore the leadership styles</a>
      </div>
      <Image src="/images/home/featured-leadership.4k.webp" alt="A supervisor listens as a colleague explains an idea to a small team gathered by tall office windows; one team member uses a wheelchair." width={3840} height={2560} sizes="(max-width:760px) 94vw, 520px" priority />
    </header>

    <section id="why" aria-labelledby="why-title" className="leadership-why">
      <h2 id="why-title">Why leadership matters here</h2>
      <p>Leadership shapes whether {served} get service that is fair, respectful and easy to understand. Every leader uses several styles; the aim is to see your own patterns and choose your approach on purpose.</p>
      <details className="leadership-more">
        <summary>Read more</summary>
        <p>{unit.name} exists so that {dsd ? "the people the Disability Services Division serves" : "every person the Minnesota Department of Human Services serves"} receive fair, respectful and understandable service. How staff listen, explain and decide shapes whether those people can actually reach the help the law promises them.</p>
        <p>Leaders set the conditions for that work. The way you use authority, share decisions, hand over work and develop people shapes whether staff feel able to raise a concern, whether they can adapt to the person in front of them, and whether the team stays steady through change.</p>
        <p>Each style is described the same way: what it looks like, where it helps, where it costs, how it affects staff and the people they serve, and what to do. The guidance supports your judgment; decisions stay with you and the person or area responsible.{dsd ? " Accessibility, accommodation and person-centered practice appear in every style, because they shape both the team and the service." : ""}</p>
      </details>
    </section>

    <section id="styles" aria-labelledby="styles-title" className="leadership-groups">
      <h2 id="styles-title">Leadership styles</h2>
      <p>Four groups of styles. Start with one you recognize in yourself, or one you have worked under.</p>
      <ul className="group-cards">{styleGroups.map(group => <li key={group.id} id={group.id} className="group-card">
        <h3>{group.title}</h3>
        <p>{group.description}</p>
        <ul>{stylesInGroup(group.id).map(style => <li key={style.slug}><Link href={styleHref(style.slug)}>{style.name}</Link></li>)}</ul>
      </li>)}</ul>
      <p className="meta">The full guide to every style: <a href={downloads.docx} download>Word</a> · <a href={downloads.pdf} download>PDF</a></p>
    </section>

    <section aria-labelledby="more-title" className="leadership-groups">
      <h2 id="more-title">Keep developing</h2>
      <ul className="more-cards">{more.map(item => <li key={item.href}><Link href={item.href}><strong>{item.title}</strong><span>{item.text}</span></Link></li>)}</ul>
    </section>
  </div>;
}
