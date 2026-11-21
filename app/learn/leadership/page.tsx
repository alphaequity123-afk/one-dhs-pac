import Image from "next/image";
import Link from "next/link";
import { competencies, pageHref } from "@/lib/leadership/program";
import { practiceCases } from "@/lib/leadership/practice";
import { areaSlug } from "@/lib/leadership/areas";

export const metadata = { title: "Leadership development" };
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
  return <>
    <nav className="crumbs" aria-label="Breadcrumb"><Link href="/learn">Learn</Link> › Leadership development</nav>
    <section className="leadership-hero">
      <div><h1>Leadership development</h1>
        <p>Leadership helps create the conditions for people with disabilities to be heard, make choices and belong. In DSD, that can begin with listening to a colleague's concern, making a learning opportunity accessible or bringing people's experience into a service decision.</p>
        <p>Explore a situation that feels familiar, and consider what you could help change.</p>
        <div className="leadership-actions"><Link className="button" href="/learn/leadership/courses">Explore the leadership courses</Link><a href="#areas">Explore the areas of practice</a><Link href="/learn/leadership/practice">Try a simulation</Link></div>
      </div>
      <Image src="/images/home/people-access-culture-hero.webp" alt="Eight colleagues sharing perspectives around a conference table." width={3840} height={1748} sizes="(max-width:720px) 94vw, 540px" />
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
      <li><Link href={pageHref("styles")}>Compare 16 leadership styles</Link> and when each helps or gets in the way.</li>
      <li><Link href={pageHref("cases")}>Work through seven further leadership cases</Link> or <Link href={pageHref("rubric")}>evaluate a response</Link> with a peer.</li>
      <li><Link href={pageHref("crosswalk")}>Find courses connected to each reading</Link> and <Link href={pageHref("tracks")}>browse the leadership resource directory</Link>.</li>
      <li><Link href={pageHref("intercultural_arc")}>Practice intercultural judgment</Link> and <Link href="/learn/leadership/research">explore the research behind the program</Link>.</li>
    </ul></section>
  </>;
}
