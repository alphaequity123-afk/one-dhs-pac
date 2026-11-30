import { PageBand } from "@/components/page-band";
import Link from "next/link";
import { getStyle, styleGroups, styleHref, stylesInGroup } from "@/lib/leadership/styles";
import { EQUITY_ZONES, styleCourseHref } from "@/lib/leadership/styles/equity";
import { currentUnit } from "@/lib/unit";
import { StyleFinder } from "@/components/style-finder";
import { leadershipStyles as allStyles } from "@/lib/leadership/styles";
import { LeadershipWorkDrafts } from "@/components/leadership-work-drafts";

export function generateMetadata() {
  return { title: `${currentUnit().short} Leadership` };
}

const MORE = [
  { title: "Inclusive leadership development sequence", href: "/learn/leadership/development" },
  { title: "Leadership courses", href: "/learn/leadership/courses" },
  { title: "Simulations", href: "/learn/leadership/practice" },
  { title: "Team discussion kits", href: "/learn/leadership/team-kits" },
  { title: "Areas of practice", href: "/learn/leadership/areas" },
  { title: "Work packets and My Work Folio", href: "/work-packets" },
  { title: "About this section", href: "/learn/leadership/about" },
];

/** Consultative leadership workspace: real working drafts upfront, followed by the equity spectrum and all 16 styles. */
export default function LeadershipHome() {
  const unit = currentUnit();
  const section = `${unit.short} Leadership`;
  return <div className="leadership-focus">
    <PageBand title={section} lead="Notice what your habits produce under pressure—and adjust while the decision is still open." image="/images/home/featured-leadership-v2.4k.webp"><p>Leadership shows up less in titles than in who gets heard before a deadline locks, who absorbs the burden of a change, and how quickly a team repairs trust when something lands poorly. Start with a real moment below, or <a href="#find-a-style">find a style to explore</a>.</p></PageBand>

    <LeadershipWorkDrafts unitShort={unit.short} />

    <section className="leadership-card"><h2>Find a tool for your work</h2><p>Choose a practical tool for a decision, conversation, service barrier or change you want to examine.</p><Link href="/learn/tools">Explore tools for staff and leaders</Link></section>
    <section className="leadership-card" aria-labelledby="development-sequence-title">
      <h2 id="development-sequence-title">Develop your inclusive leadership practice</h2>
      <p>Move from everyday self-awareness to structural stewardship through six voluntary stages and twenty-four applied modules. Rehearse realistic decisions, connect leadership choices with intercultural understanding, and carry working drafts back into your unit.</p>
      <p><Link href="/learn/leadership/development">Explore the full development sequence</Link> · <Link href="/learn/leadership/development/framework">See the intercultural crosswalk</Link></p>
    </section>
    <section className="equity-bar" data-palette="2" aria-labelledby="equity-title">
      <h2 id="equity-title">How the styles relate to advancing equity</h2>
      <p className="equity-sub">Where each style tends to land in practice—from approaches that quietly erode equity to those that actively widen access and accountability.</p>
      <div className="equity-scale" aria-hidden="true"><span>Works against equity</span><span>Most directly advances equity</span></div>
      <ol className="equity-zones">{EQUITY_ZONES.map(zone => <li key={zone.id} className={`equity-zone equity-zone-${zone.id}`}>
        <span className="equity-node" aria-hidden="true" />
        <h3>{zone.label}</h3>
        <p>{zone.note}</p>
        <ul>{zone.styles.map(slug => { const style = getStyle(slug)!; return <li key={slug} className={`equity-chip style-group-${style.group}`}><Link href={styleHref(slug)}>{style.name.replace(/ leadership$/, "")}</Link></li>; })}</ul>
      </li>)}</ol>
      <h3 id="style-courses">Courses along the scale</h3>
      <p>Each style has a short voluntary video course examining how it affects people and equity. They follow the order of the scale, and you can start with any one.</p>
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
