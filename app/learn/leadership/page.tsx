import { PageBand } from "@/components/page-band";
import Link from "next/link";
import { getStyle, styleGroups, styleHref, stylesInGroup } from "@/lib/leadership/styles";
import { EQUITY_ZONES, styleCourseHref } from "@/lib/leadership/styles/equity";
import { currentUnit } from "@/lib/unit";
import { StyleFinder } from "@/components/style-finder";
import { leadershipStyles as allStyles } from "@/lib/leadership/styles";

export function generateMetadata() {
  return { title: `${currentUnit().short} Leadership` };
}

const MORE = [
  { title: "Inclusive leadership development sequence", href: "/learn/leadership/development" },
  { title: "Leadership courses", href: "/learn/leadership/courses" },
  { title: "Simulations", href: "/learn/leadership/practice" },
  { title: "Team discussion kits", href: "/learn/leadership/team-kits" },
  { title: "Areas of practice", href: "/learn/leadership/areas" },
  { title: "About this section", href: "/learn/leadership/about" },
];

/** The leadership styles lead this page; everything else is one click away. */
export default function LeadershipHome() {
  const section = `${currentUnit().short} Leadership`;
  return <div className="leadership-focus">
    <PageBand title={section} lead="See how leadership shapes the people you lead, and what to try next." image="/images/home/featured-leadership-v2.4k.webp"><p>The ways leaders use authority, share decisions and develop people, and how each one shapes the people you lead. Start with one you recognize in yourself, or <a href="#find-a-style">find a style to explore</a>.</p></PageBand>
    {currentUnit().id==="dsd"&&<section className="pd-feature"><h2>Before the next team decision</h2>
      <p>Your team is changing how people request a service. The deadline is firm. The process is still open.</p>
      <p><Link href={styleHref("transformational")}>Transformational leadership</Link> starts with a shared purpose. Ask the team what should be easier for the person seeking help, and which routine gets in the way.</p>
      <p><Link href={styleHref("inclusive")}>Inclusive leadership</Link> changes who can shape the answer. Invite the people who use the process and the staff who explain it. Offer a private way to respond before the meeting.</p>
      <p>At the next meeting, report what changed, what stayed the same and why. Agree on who will check whether people can finish the request.</p>
      <div className="pd-inline"><Link href="/learn/leadership/shared-decision-review">Review the decision together</Link><Link href="/staff-scenarios/team-access-concern">Respond to an access concern</Link></div>
    </section>}

    <section className="leadership-card"><h2>Understanding into Action</h2><p>Model listening, make room for different perspectives, remove barriers, and follow through.</p><Link href="/understanding-into-action">Explore the seven principles</Link></section>
    <section className="leadership-card"><h2>Find a tool for your work</h2><p>Choose a practical tool for a decision, conversation, service barrier or change you want to examine.</p><Link href="/learn/tools">Explore tools for staff and leaders</Link></section>
    <section className="leadership-card" aria-labelledby="development-sequence-title">
      <h2 id="development-sequence-title">Develop your inclusive leadership practice</h2>
      <p>Build from foundations to advanced organizational change through six stages and twenty-four applied modules. Connect leadership approaches with intercultural understanding, rehearse decisions, use editable work tools and return to what happened.</p>
      <p><Link href="/learn/leadership/development">Explore the full development sequence</Link> · <Link href="/learn/leadership/development/framework">See the intercultural crosswalk</Link></p>
    </section>
    <section className="equity-bar" data-palette="2" aria-labelledby="equity-title">
      <h2 id="equity-title">How the styles relate to advancing equity</h2>
      <p className="equity-sub">Where each style tends to sit, from approaches that undermine equity to those that most directly advance it.</p>
      <div className="equity-scale" aria-hidden="true"><span>Works against equity</span><span>Most directly advances equity</span></div>
      <ol className="equity-zones">{EQUITY_ZONES.map(zone => <li key={zone.id} className={`equity-zone equity-zone-${zone.id}`}>
        <span className="equity-node" aria-hidden="true" />
        <h3>{zone.label}</h3>
        <p>{zone.note}</p>
        <ul>{zone.styles.map(slug => { const style = getStyle(slug)!; return <li key={slug} className={`equity-chip style-group-${style.group}`}><Link href={styleHref(slug)}>{style.name.replace(/ leadership$/, "")}</Link></li>; })}</ul>
      </li>)}</ol>
      <h3 id="style-courses">Courses along the scale</h3>
      <p>Each style has a short video course on how it affects equity. They are listed in the order of the scale, and you can start with any one.</p>
      <ol className="equity-courses">{EQUITY_ZONES.flatMap(zone => zone.styles).map(slug => <li key={slug}><a href={styleCourseHref(slug)!}>{getStyle(slug)!.name}</a></li>)}</ol>
      <p className="equity-note">Placement follows the program&apos;s leadership styles guide. Any style can be used well or poorly, and strong leaders move between styles on purpose. In a representative survey of Norway&apos;s workforce, passive, hands-off leadership was the most common harmful leadership behavior, more common than harsh, controlling leadership (<a href="https://doi.org/10.1111/j.1467-8551.2009.00672.x">Aasland and colleagues, British Journal of Management, 2010</a>).</p>
    </section>

    <div id="styles" className="leadership-styles">
      {styleGroups.map(group => <section key={group.id} id={group.id} aria-labelledby={`${group.id}-title`} className={`style-group-block style-group-${group.id}`}>
        <h2 id={`${group.id}-title`} className="style-group-name">{group.title}</h2>
        <ul className="style-cards">{stylesInGroup(group.id).map(style => <li key={style.slug} className="style-tile">
          <h3><Link href={styleHref(style.slug)} className="style-tile-link">{style.name.replace(/ leadership$/, "")}</Link></h3>
          <p>{style.summary}</p>
        </li>)}</ul>
      </section>)}
    </div>

    <StyleFinder styles={allStyles.map(st => ({ slug: st.slug, name: st.name.replace(/ leadership$/, ""), summary: st.summary, href: styleHref(st.slug) }))} />

    <nav className="leadership-more-row" aria-label="More for leaders">
      <h2>More for leaders</h2>
      <ul>{MORE.map(item => <li key={item.href}><Link href={item.href}>{item.title}</Link></li>)}</ul>
    </nav>
  </div>;
}
