import goals from "@/data/equity-toolkit/equity-goals.json";
import { lengthLabel } from "@/lib/leadership/leadership-collection";
import { QuarterlyEquityNote } from "@/components/quarterly-equity-note";
import "@/components/leadership-collection.css";
import { LeadershipFilm } from "@/components/leadership-film";
import films from "@/data/leadership-films.json";
import Link from "next/link";
import { styleHref } from "@/lib/leadership/styles";
import { LeadershipChart, labelFor } from "@/components/leadership-chart";
import { currentUnit } from "@/lib/unit";
import { StyleFinder } from "@/components/style-finder";
import { leadershipStyles as allStyles } from "@/lib/leadership/styles";
import { LEADING_FOR_EQUITY_HREF } from "@/lib/leadership/leading-for-equity";

export function generateMetadata() {
  return { title: `${currentUnit().short} Leadership` };
}

const MORE = [
  { title: "Leading for equity", href: LEADING_FOR_EQUITY_HREF },
  { title: "Inclusive leadership development sequence", href: "/learn/leadership/development" },
  { title: "Leadership courses", href: "/learn/leadership/courses" },
  { title: "Simulations", href: "/learn/leadership/practice" },
  { title: "Team discussion kits", href: "/learn/leadership/team-kits" },
  { title: "Areas of practice", href: "/learn/leadership/areas" },
  { title: "About this section", href: "/learn/leadership/about" },
];

/** The program walkthrough and style introduction share one playback area. */
export default async function LeadershipHome({searchParams}:{searchParams:Promise<{watch?:string}>}) {
  const choosing=(await searchParams)?.watch==="styles";
  const selected=choosing?films.styleIntro:films.overview;
  const start="/learn/leadership?full=1";
  const intro=start+"&watch=styles#leadership-overview";
  const unit = currentUnit();
  return <div className="leadership-focus">
    <section className="lead-intro" id="leadership-overview" aria-labelledby="why-lead">
      <nav className="lc-path" aria-label="Leadership recordings">
        <Link aria-current={!choosing?"page":undefined} href={start+"#leadership-overview"}>Program overview · {lengthLabel(films.overview.duration)}</Link>
        <Link aria-current={choosing?"page":undefined} href={intro}>Choosing how to lead · {lengthLabel(films.styleIntro.duration)}</Link>
        <a href="#style-courses">Compare all 16 styles ↓</a>
      </nav>
      <h1 id="why-lead">{selected.title}</h1>
      {choosing ? <p>When a service becomes hard to reach, what calls for a clear decision today? What could staff and community members shape together?</p> : <p>Bring a decision from your work {unit.id==="dsd" ? "in the Disability Services Division" : "at DHS"}. How could it help staff speak up, grow and improve services for Minnesotans?</p>}
      <LeadershipFilm key={selected.id} film={selected} />
      <div className="lc-continue">
        {choosing ? <><Link href={styleHref("transformative")} className="lc-call">Begin with Equity-Centered Leadership →</Link><a href="#style-courses">Compare all 16 styles</a></> : <Link href={intro} className="lc-call">Next · Choosing how to lead →</Link>}
      </div>
      <details className="lead-extras"><summary>Tools for a decision you’re facing</summary>
        <p><a href="https://mn.gov/dhs/assets/equity-policy_tcm1053-646921.pdf">DHS Equity Policy (PDF)</a> · Connect an everyday decision to the department’s commitment to equity.</p>
        <p><Link href="/learn/equity-toolkit">DHS Equity Analysis Toolkit</Link> · Compare options before approving a policy or program change.</p>
        <p><Link href="/practice/clas">National CLAS Standards</Link> · Plan for language and access needs together.</p>
        <p><Link href="/minnesota-communities/prepare">Minnesota Communities</Link> · Prepare for a conversation with people affected by the decision.</p>
        <p><Link href="/learn/hiring-and-belonging">Hiring and retention</Link> · Follow opportunity from recruitment through advancement.</p>
        <p><Link href="/learn/leadership/team-kits">Team discussion kits</Link> · Give colleagues time to practice together.</p>
      </details>
    </section>
    <QuarterlyEquityNote division={unit.id==="dsd"} goals={goals.goals.map(goal=>goal.title)} />
    <LeadershipChart />
    <details className="lead-extras"><summary>Reflect on your own approach</summary>
    <StyleFinder styles={allStyles.map(st => ({ slug: st.slug, name: labelFor(st.slug), summary: st.summary, href: styleHref(st.slug) }))} />

    </details>
    <details className="lead-extras"><summary>Leadership development, tools and team discussions</summary>
    <section className="leadership-card lfe-invite" aria-labelledby="leading-for-equity-title">
      <h2 id="leading-for-equity-title">Leading for equity</h2>
      <p>For the harder parts of leading: when people push back, when the data is uncomfortable, your own blind spots, repairing trust and leading other leaders. Open to anyone who leads, with or without the title.</p>
      <Link className="primary-link" href={LEADING_FOR_EQUITY_HREF}>Explore Leading for equity</Link>
    </section>
    <section className="leadership-card"><h2>Understanding into Action</h2><p>Model listening, make room for different perspectives, remove barriers, and follow through.</p><Link href="/understanding-into-action">Explore the seven principles</Link></section>
    <section className="leadership-card"><h2>Find a tool for your work</h2><p>Choose a practical tool for a decision, conversation, service barrier or change you want to examine.</p><Link href="/learn/tools">Explore tools for staff and leaders</Link></section>
    <section className="leadership-card" aria-labelledby="development-sequence-title">
      <h2 id="development-sequence-title">Develop your inclusive leadership practice</h2>
      <p>Build from foundations to advanced organizational change through six stages and twenty-four applied modules. Connect leadership approaches with intercultural understanding, rehearse decisions, use editable work tools and return to what happened.</p>
      <p><Link href="/learn/leadership/development">Explore the full development sequence</Link> · <Link href="/learn/leadership/development/framework">See the intercultural crosswalk</Link></p>
    </section>
    <nav className="leadership-more-row" aria-label="More for leaders">
      <h2>More for leaders</h2>
      <ul>{MORE.map(item => <li key={item.href}><Link href={item.href}>{item.title}</Link></li>)}</ul>
    </nav>
    </details>
  </div>;
}
