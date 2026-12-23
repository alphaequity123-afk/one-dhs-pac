import { PageBand } from "@/components/page-band";
import Link from "next/link";
import { getStyle, styleGroups, styleHref, stylesInGroup } from "@/lib/leadership/styles";
import { EQUITY_ZONES, LEADERSHIP_COLLECTION, LEADERSHIP_START, styleCourseHref } from "@/lib/leadership/styles/equity";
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

/** The leadership styles lead this page; everything else is one click away. */
export default function LeadershipHome() {
  const section = `${currentUnit().short} Leadership`;
  return <div className="leadership-focus">
    <PageBand title={section} lead="See how leadership shapes the people you lead, and what to try next." image="/images/home/featured-leadership-v2.4k.webp"><p>The ways leaders use authority, share decisions and develop people, and how each one shapes the people you lead. Start with one you recognize in yourself, or <a href="#find-a-style">find a style to explore</a>.</p></PageBand>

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
    <section id="collection" className="equity-bar leadership-collection" aria-labelledby="collection-title">
      <h2 id="collection-title">The leadership collection</h2>
      <p className="equity-sub">One short course for each style. Every course asks how the style advances equity and where it can get in the way, and ends with a commitment that only you see.</p>
      <h3 id="start-here">Start here</h3>
      <ul className="equity-courses" aria-labelledby="start-here"><li><Link href={LEADERSHIP_START.href}>{LEADERSHIP_START.title}</Link></li></ul>
      <p>{LEADERSHIP_START.note}</p>
      {LEADERSHIP_COLLECTION.map(group => <div key={group.id}>
        <h3 id={group.id}>{group.title}</h3>
        <p>{group.note}</p>
        <ul className="equity-courses" aria-labelledby={group.id}>{group.styles.map(slug => <li key={slug}><Link href={styleCourseHref(slug)!}>{getStyle(slug)!.name}</Link></li>)}</ul>
      </div>)}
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
