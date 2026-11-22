import Link from "next/link";
import { getStyle, styleGroups, styleHref, stylesInGroup } from "@/lib/leadership/styles";
import { EQUITY_ZONES } from "@/lib/leadership/styles/equity";
import { currentUnit } from "@/lib/unit";

export function generateMetadata() {
  return { title: `${currentUnit().short} Leadership` };
}

const MORE = [
  { title: "Leadership courses", href: "/learn/leadership/courses" },
  { title: "Simulations", href: "/learn/leadership/practice" },
  { title: "Areas of practice", href: "/learn/leadership/areas" },
  { title: "About this section", href: "/learn/leadership/about" },
];

/** The leadership styles lead this page; everything else is one click away. */
export default async function LeadershipHome({ searchParams }: { searchParams?: Promise<{ palette?: string }> }) {
  const requested = (await searchParams)?.palette;
  const palette = requested === "1" || requested === "3" ? requested : "2";
  const section = `${currentUnit().short} Leadership`;
  return <div className="leadership-focus">
    <header className="leadership-focus-head">
      <h1>{section}</h1>
      <p>The ways leaders use authority, share decisions and develop people, and how each one shapes the people you lead. Start with one you recognize in yourself.</p>
    </header>

    <section className="equity-bar" data-palette={palette} aria-labelledby="equity-title">
      <h2 id="equity-title">How the styles relate to advancing equity</h2>
      <p className="equity-sub">Where each style tends to sit, from approaches that undermine equity to those that most directly advance it.</p>
      <div className="equity-scale" aria-hidden="true"><span>Works against equity</span><span>Most directly advances equity</span></div>
      <ol className="equity-zones">{EQUITY_ZONES.map(zone => <li key={zone.id} className={`equity-zone equity-zone-${zone.id}`}>
        <span className="equity-node" aria-hidden="true" />
        <h3>{zone.label}</h3>
        <p>{zone.note}</p>
        <ul>{zone.styles.map(slug => { const style = getStyle(slug)!; return <li key={slug} className={`equity-chip style-group-${style.group}`}><Link href={styleHref(slug)}>{style.name.replace(/ leadership$/, "")}</Link></li>; })}</ul>
      </li>)}</ol>
      <p className="equity-palette-switch">Test palettes:{[["1","Soft signal"],["2","Sunrise to growth"],["3","Clear signal"]].map(([id,label]) => <a key={id} href={`?palette=${id}#equity-title`} aria-current={palette === id ? "true" : undefined}>{label}</a>)}</p>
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

    <nav className="leadership-more-row" aria-label="More for leaders">
      <h2>More for leaders</h2>
      <ul>{MORE.map(item => <li key={item.href}><Link href={item.href}>{item.title}</Link></li>)}</ul>
    </nav>
  </div>;
}
