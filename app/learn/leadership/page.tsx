import Image from "next/image";
import Link from "next/link";
import { competencies, pageHref } from "@/lib/leadership/program";
import { practiceCases } from "@/lib/leadership/practice";
import { areaSlug } from "@/lib/leadership/areas";
import { guideDownloads, styleGroups, styleHref, stylesInGroup } from "@/lib/leadership/styles";
import { currentUnit } from "@/lib/unit";

export function generateMetadata() {
  return { title: `${currentUnit().short} Leadership` };
}

const introductions: Record<string, string> = {
  "leading-self": "Examine how your own reactions, assumptions and choices affect the people who rely on you.",
  "leading-others": "Practice feedback, delegation and coaching when people have different levels of authority.",
  "leading-the-organization": "Connect priorities and spending decisions to the conditions staff and residents actually experience.",
  "leading-outside-the-organization": "Work with partners and communities. Make clear what they can influence and how you will report back.",
  "getting-work-done": "Examine a handoff, plan a project or test whether a change makes a service easier to use.",
  "leading-with-deai": "Make sure opportunities and services are open, accessible and fair to everyone they are meant for.",
};
const routes = [
  {title: "Exploring leadership", description: "Start with a decision you can influence without supervising anyone.", id: "article_05", label: "Grow as an individual contributor"},
  {title: "Leading a team", description: "Work through a concern raised by someone who depends on you for assignments and feedback.", id: "article_19", label: "When a concern keeps coming back"},
  {title: "Leading across programs", description: "Examine the tradeoffs when a decision in one unit changes what another can deliver.", id: "article_34", label: "Turn a strategic priority into a plan"},
];

export default function LeadershipHome() {
  const unit = currentUnit();
  const section = `${unit.short} Leadership`;
  const dsd = unit.id === "dsd";
  const served = dsd
    ? "Minnesotans with disabilities and their families"
    : "every person the department serves";
  const downloads = guideDownloads(unit.id);
  return <>
    <header className="article-layout article-head">
      <Link className="article-tag" href="/learn">Learn</Link>
      <h1>{section}</h1>
      <p className="article-meta"><span>{unit.name}</span><span>Leadership styles, practice and courses</span></p>
      <p className="article-lede">Leadership shapes whether {served} get service that is fair, respectful and easy to understand. It shows up in ordinary moments: who is asked before a decision, how work is shared, which concerns are heard and who is given the chance to grow.</p>
      <div className="leadership-actions"><a className="button" href="#styles">Explore the leadership styles</a><a href="#why">Why leadership matters here</a><Link href="/learn/leadership/courses">Leadership courses</Link></div>
      <figure className="article-figure">
        <Image src="/images/home/people-access-culture-hero.webp" alt="Eight colleagues sharing perspectives around a conference table." width={3840} height={1748} sizes="(max-width:720px) 94vw, 720px" priority />
        <figcaption>Leadership shows up in everyday team moments, long before a decision reaches the public.</figcaption>
      </figure>
    </header>

    <section id="why" aria-labelledby="why-title" className="article-layout leadership-why">
      <h2 id="why-title">Why leadership matters here</h2>
      <p>This section helps you see how you lead, how it affects the people around you, and what to try next.</p>
      <p>{unit.name} exists so that {dsd ? "the people the Disability Services Division serves" : "every person the Minnesota Department of Human Services serves"} receive fair, respectful and understandable service. {dsd
        ? "Many of them meet the division at important moments: planning support to live and work in the community, arranging care for a family member, or asking for a change in services."
        : "Many of them meet the department at hard moments: applying for food or health coverage, arranging care for a family member, or planning support to live and work in the community."} How staff listen, explain and decide shapes whether those people can actually reach the help the law promises them.</p>
      <p>Leaders set the conditions for that work. The way you use authority, share decisions, hand over work and develop people shapes whether staff feel able to raise a concern, whether they can adapt to the person in front of them, and whether the team stays steady through change.</p>
      <ul className="leadership-links">
        <li><strong>Every leader uses several styles.</strong> The aim is to see your own patterns clearly and choose your approach on purpose.</li>
        <li><strong>Each style is described the same way:</strong> what it looks like, where it helps, where it costs, how it affects staff and the people they serve, and what to do.</li>
        <li><strong>The guidance supports your judgment.</strong> Decisions stay with you and the person or area responsible.</li>
        {dsd ? <li><strong>Disability is part of the picture throughout.</strong> Accessibility, accommodation and person-centered practice appear in every style, because they shape both the team and the service.</li> : null}
      </ul>
    </section>

    <section id="styles" aria-labelledby="styles-title" className="leadership-styles">
      <h2 id="styles-title">Leadership styles and how they shape the people you lead</h2>
      <p>The styles fall into four groups. Start with one you recognize in yourself, or one you have worked under.</p>
      {styleGroups.map(group => <section key={group.id} id={group.id} aria-labelledby={`${group.id}-title`} className={`style-group-block style-group-${group.id}`}>
        <div className="style-group-head">
          <h3 id={`${group.id}-title`}>{group.title}</h3>
          <p>{group.description}</p>
        </div>
        <ul className="style-cards">{stylesInGroup(group.id).map(style => <li key={style.slug} className="style-tile">
          <h4><Link href={styleHref(style.slug)} className="style-tile-link">{style.name}</Link></h4>
          <p className="style-tile-summary">{style.summary}</p>
          <p className="style-tile-staff"><span>For staff:</span> {style.staff}</p>
          <p className="style-tile-cue" aria-hidden="true">Explore this style</p>
        </li>)}</ul>
      </section>)}
      <p>The full guide to every style: <a href={downloads.docx} download>Download as Word</a> · <a href={downloads.pdf} download>Download as PDF</a></p>
    </section>

    <section aria-labelledby="roles-title"><h2 id="roles-title">Start with the responsibility you hold</h2>
      <div className="leadership-roles">{routes.map(role => <div key={role.id} className="leadership-card"><h3>{role.title}</h3><p>{role.description}</p><Link href={pageHref(role.id)}>{role.label}</Link></div>)}</div>
      <p><Link href={pageHref("roles")}>Find a decision by job family</Link> · <Link href={pageHref("lifecycle")}>Explore the employee life cycle</Link> · <Link href="/learn/paths#level-leading">Experienced leader learning path</Link></p>
    </section>
    <section aria-labelledby="areas"><h2 id="areas">Areas of practice</h2>
      <p>Each area brings together guidance you can read in any order and a scenario you can try on its own or after a reading.</p>
      <div className="leadership-library">{competencies.map(area => {
        const practice = practiceCases.find(item => item.id === area.id);
        return <section className="leadership-card" id={areaSlug(area.id)} key={area.id}><h3>{area.title}</h3><p>{introductions[area.id]}</p>
          <p><Link href={pageHref(area.articleIds[0])}>Start reading</Link></p>
          {practice && <Link href={`/learn/leadership/practice/${areaSlug(area.id)}`}>Practice: {practice.title}</Link>}
        </section>;
      })}</div>
    </section>
    <section className="leadership-section"><h2>Keep developing your practice</h2><ul className="leadership-links">
      <li><Link href="/learn/leadership/courses">Take a leadership course</Link> or <Link href="/learn/leadership/practice">try a simulation</Link>.</li>
      <li><Link href={pageHref("styles")}>Work through a short scenario for each style</Link> and see how a decision changes with the approach.</li>
      <li><Link href={pageHref("cases")}>Work through seven further leadership cases</Link> or <Link href={pageHref("rubric")}>evaluate a response</Link> with a peer.</li>
      <li><Link href={pageHref("crosswalk")}>Find courses connected to each reading</Link> and <Link href={pageHref("tracks")}>browse the leadership resource directory</Link>.</li>
      <li><Link href={pageHref("intercultural_arc")}>Practice intercultural judgment</Link> and <Link href="/learn/leadership/research">explore the research behind the program</Link>.</li>
    </ul></section>
  </>;
}
