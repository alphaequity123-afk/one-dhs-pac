import "./leadership-chart.css";
import Link from "next/link";
import { leadershipSequence } from "@/lib/leadership/styles/consequences";
import { EQUITY_ZONES } from "@/lib/leadership/styles/equity";
import { getStyle, styleHref } from "@/lib/leadership/styles";
import films from "@/data/leadership-films.json";

export const labelFor = (slug: string) => films[slug as keyof typeof films].title.replace(/ Leadership$/, "");

export function LeadershipChart() {
  return <section className="lead-index lc-comparison" id="style-courses" aria-labelledby="styles-heading">
    <div className="equity-bar" data-palette="2" id="styles">
      <h2 id="styles-heading">Explore 16 leadership styles</h2>
      <p id="equity-title" className="equity-sub">How does each approach affect equity? Choose a style to explore it.</p>
      <div className="equity-scale" aria-hidden="true">
        <span>{EQUITY_ZONES[0].label}</span>
        <span>{EQUITY_ZONES[EQUITY_ZONES.length - 1].label}</span>
      </div>
      <ol className="equity-zones" aria-labelledby="equity-title">
        {EQUITY_ZONES.map(zone => <li key={zone.id} id={"effects-" + zone.id} className={"equity-zone equity-zone-" + zone.id}>
          <span className="equity-node" aria-hidden="true" />
          <h3>{zone.label}</h3>
          <p>{zone.note}</p>
          <ul>{zone.styles.map(slug => {
            const style = getStyle(slug)!;
            const firstInGroup = leadershipSequence.find(item => item.style.group === style.group)?.slug === slug;
            return <li key={slug} id={"compare-" + slug} className={"equity-chip style-group-" + style.group}>
              <Link id={firstInGroup ? style.group : undefined} href={styleHref(slug)} prefetch={false}>{labelFor(slug)}</Link>
            </li>;
          })}</ul>
        </li>)}
      </ol>
    </div>
  </section>;
}
