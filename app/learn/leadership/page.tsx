import Image from "next/image";
import Link from "next/link";
import { competencies, leadershipPages, pageHref } from "@/lib/leadership/program";
import { practiceCases } from "@/lib/leadership/practice";

export const metadata = { title: "Leadership development" };
const introductions: Record<string, string> = {
  "leading-self": "Examine how your own reactions, assumptions and choices affect the people who rely on you.",
  "leading-others": "Practice feedback, delegation and coaching when people have different levels of authority.",
  "leading-the-organization": "Connect priorities and spending decisions to the conditions staff and residents actually experience.",
  "leading-outside-the-organization": "Work with partners and communities. Make clear what they can influence and how you will report back.",
  "getting-work-done": "Examine a handoff, plan a project or test whether a change makes a service easier to use.",
  "leading-with-deai": "Bring diversity, equity, accessibility and inclusion into decisions about opportunity and service access.",
};
const routes = [
  {title: "Exploring leadership", description: "Start with a decision you can influence without supervising anyone.", id: "article_05", label: "Grow as an individual contributor"},
  {title: "Leading a team", description: "Work through a concern raised by someone who depends on you for assignments and feedback.", id: "article_19", label: "When a concern keeps coming back"},
  {title: "Leading across programs", description: "Examine the tradeoffs when a decision in one unit changes what another can deliver.", id: "article_34", label: "Turn a strategic priority into a plan"},
];

export default function LeadershipHome() {
  return <>
    <nav className="crumbs" aria-label="Breadcrumb"><Link href="/learn">Learn</Link> › Leadership development</nav>
    <section className="leadership-hero">
      <div><h1>Leadership development</h1>
        <p>Choose a leadership decision you want to handle better. Explore how it affects your colleagues and the people who use DHS services, rehearse a response, then try a small change at work.</p>
        <p>Learning is voluntary and self-directed. Start wherever your work gives you a reason to act.</p>
        <div className="leadership-actions"><Link className="button" href="/learn/leadership/leading-others">Explore the Leading Others collection</Link><a href="#competencies">Explore the competencies</a><Link href="/learn/leadership/practice">Try a simulation</Link></div>
      </div>
      <Image src="/images/home/people-access-culture-hero.webp" alt="Eight colleagues sharing perspectives around a conference table." width={3840} height={1748} sizes="(max-width:720px) 94vw, 540px" />
    </section>
    <section aria-labelledby="roles-title"><h2 id="roles-title">Start with the responsibility you hold</h2>
      <div className="leadership-roles">{routes.map(role => <div key={role.id} className="leadership-card"><h3>{role.title}</h3><p>{role.description}</p><Link href={pageHref(role.id)}>{role.label}</Link></div>)}</div>
      <p><Link href={pageHref("roles")}>Find a decision by job family</Link> · <Link href={pageHref("lifecycle")}>Explore the employee life cycle</Link> · <Link href="/learn/paths#level-leading">Experienced leader learning path</Link></p>
    </section>
    <section aria-labelledby="competencies"><h2 id="competencies">Leadership articles by competency</h2>
      <p>All 51 articles are available in any order. Each competency includes a scenario you can try on its own or after a reading.</p>
      <div className="leadership-library">{competencies.map(area => {
        const practice = practiceCases.find(item => item.id === area.id);
        return <section className="leadership-card" id={area.id} key={area.id}><h3>{area.title}</h3><p>{introductions[area.id]}</p>
          {practice && <Link href={`/learn/leadership/practice/${area.id}`}>Practice: {practice.title}</Link>}
          <details><summary>Browse {area.articleIds.length} articles on {area.title.toLowerCase()}</summary><ul>{area.articleIds.map(id => {
            const page = leadershipPages.find(item => item.id === id)!;
            return <li key={id}><Link href={pageHref(id)}>{page.title}</Link></li>;
          })}</ul></details>
        </section>;
      })}</div>
    </section>
    <section className="leadership-section"><h2>Keep developing your practice</h2><ul className="leadership-links">
      <li><Link href={pageHref("styles")}>Compare 16 leadership styles</Link> and when each helps or gets in the way.</li>
      <li><Link href={pageHref("cases")}>Work through seven further leadership cases</Link> or <Link href={pageHref("rubric")}>evaluate a response</Link> with a peer.</li>
      <li><Link href={pageHref("cohort_early")}>Follow a six-month learning sequence</Link> or <Link href={pageHref("sponsors")}>support someone as a sponsor</Link>.</li>
      <li><Link href={pageHref("crosswalk")}>Find courses connected to each article</Link> and <Link href={pageHref("tracks")}>browse the leadership resource directory</Link>.</li>
      <li><Link href={pageHref("intercultural_arc")}>Practice intercultural judgment</Link> and <Link href="/learn/leadership/research">explore the research behind the program</Link>.</li>
    </ul></section>
  </>;
}
