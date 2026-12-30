import "./leadership-chart.css";
import Link from "next/link";
import { leadershipSequence } from "@/lib/leadership/styles/consequences";
import { styleHref } from "@/lib/leadership/styles";
import films from "@/data/leadership-films.json";


function recording(slug:string) {
  return films[slug as keyof typeof films];
}

export const labelFor = (slug:string) => recording(slug).title.replace(/ Leadership$/, "");

export function LeadershipChart() {
  const groups=Array.from(new Set(leadershipSequence.map(row=>row.zone)));
  return <section className="lead-index lc-comparison" id="style-courses" aria-labelledby="styles-heading">
    <h2 id="styles-heading">Explore 16 leadership styles</h2>
    <p>Each course takes about 27 minutes with practice. Open a style to hear the introduction, examine its strengths and risks, and try a decision as a supervisor or program manager.</p>
    <div id="styles" className="leadership-styles">
      <h3 id="equity-title">How leadership decisions affect equity</h3>
      <nav aria-label="Compare effects on equity" className="lc-scale">
        {groups.map(group=><a href={"#effects-"+group.id} key={group.id} className={"lc-zone-"+group.id}>{group.label}</a>)}
      </nav>
      <table className="lc-decision-chart" role="table" aria-labelledby="equity-title">
        <thead role="rowgroup">
          <tr role="row">{["Style and course","A leadership decision","What can follow","What to check or change"].map(label=>
            <th key={label} scope="col" role="columnheader">{label}</th>)}</tr>
        </thead>
        {groups.map(group=><tbody key={group.id} role="rowgroup" className={"lc-zone-"+group.id}>
          <tr className="lc-band" id={"effects-"+group.id} role="row">
            <th scope="rowgroup" colSpan={4}>{group.label}<span>{group.note}</span></th>
          </tr>
          {leadershipSequence.filter(row=>row.zone===group).map(({slug,style,behavior,impact,response})=>
            <tr role="row" id={"compare-"+slug} className="lc-row" key={slug}>
              <th scope="row" role="rowheader">
                {leadershipSequence.find(item=>item.style.group===style.group)?.slug===slug && <span id={style.group}/>}
                <Link href={styleHref(slug)} prefetch={false}>{labelFor(slug)}</Link>
                <small>6 chapters · 27 min</small>
              </th>
              <td role="cell"><b aria-hidden="true">Decision</b>{behavior}</td>
              <td role="cell"><b aria-hidden="true">What can follow</b>{impact}</td>
              <td role="cell"><b aria-hidden="true">Follow-through</b>{response}</td>
            </tr>)}
        </tbody>)}
      </table>
    </div>
  </section>;
}
