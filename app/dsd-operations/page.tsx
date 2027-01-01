import { AgencyDirectory, OfficeCard } from "@/components/agency-view";
import { pathways } from "@/lib/ask/pathways";
import { ProgramCard } from "@/components/program-pathways";
import inventory from "@/data/olmstead/operations.json";
const {records,registry,counts}=inventory;
import { unitId } from "@/lib/unit";
import { seeCase } from "@/lib/olmstead/connections";
import s from "../olmstead/plan.module.css";

export const metadata = { title:"How DHS services fit together",description:"Explore programs, service decisions and state sources across Minnesota DHS." };
const ask=(topic:string)=>"/ask?draft="+encodeURIComponent("What does Minnesota DHS do about "+topic+"? Use the internal program guide, then verify the latest developments with external research from official sources. Separate current practice, pending changes and anything still unconfirmed.");
const toWork=(id:string)=>"/dsd-operations?work="+id+"#work";
const toSource=(id:string)=>"/dsd-operations?entry="+id+"#reference";
const norm=(text:string)=>text.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
export default async function Guide({searchParams}:{searchParams:Promise<{item?:string;post?:string;moved?:string;focus?:string;role?:string;program?:string;work?:string;entry?:string;term?:string;series?:string;from?:string}>}){
  const q=await searchParams;
  const isDivision=unitId()==="dsd";
  const topic=records.find(r=>r.id===q.work);
  const source=registry.find(r=>r.id===q.entry);
  const term=typeof q.term==="string"?q.term.trim().slice(0,120):"";
  const series=typeof q.series==="string"&&Object.hasOwn(counts,q.series)?q.series:"";
  const match=(text:string)=>norm(term).split(" ").every(t=>norm(text).includes(t));
  const selected=records.filter(r=>match([r.title,r.group,r.detail].join(" ")));
  const groups=[...new Set(selected.map(r=>r.group))];
  const index=registry.filter(r=>(!series||r.series===series)&&match([r.title,r.extra,r.series,r.status].join(" ")));
  const from=Math.max(0,Number.parseInt(String(q.from),10)||0);
  const more=(offset:number)=>"/dsd-operations?"+new URLSearchParams({term,series,from:String(offset)})+"#sources";
  return <div className={"shell "+s.page}>
    <p className="crumbs"><a href="/">Home</a> › <a href="/work">Your work</a> › Programs and services</p>
    <header className={s.intro}>
      <p className={s.kicker}>Minnesota Department of Human Services</p>
      <h1>{isDivision?"How disability services fit together":"How DHS services fit together"}</h1>
      <p>Start with a decision. Find who can help, what changes for the person and which sources to check before acting.</p>
      <nav className={s.nav} aria-label="Start here"><a href={toWork(isDivision?"dsd":"directions")}>{isDivision?"Disability Services Division":"Across DHS"}</a><a href={toWork("adsa")}>Aging and disability services</a><a href="/hcbs">HCBS</a><a href="/olmstead">Minnesota’s Olmstead Plan</a><a href="/work/programs">87 program areas and 12 work situations</a><a href="#areas">Find a program or office</a><a href="#sources">Source index</a></nav>
    </header>
    <OfficeCard item={q.item} moved={q.moved} post={q.post}/>
    <ProgramCard id={q.program} focus={q.focus} role={q.role}/>
    {topic && <article className={s.detail} id="work" tabIndex={-1}>
      <p className={s.kicker}>{topic.group}</p><h2>{topic.title}</h2><p>{topic.detail}</p>
      <p className={s.take}><strong>Try this with a colleague. </strong>{topic.exercise}</p>
      <h3>What to check</h3><p>{topic.metric}</p>
      <p>These are suggestions for learning. Confirm the current rule, service dates and assignments with the responsible program.</p>
      <nav className={s.nav} aria-label="Explore this work"><a href={seeCase(topic.goal)}>Connect to a plan example</a><a href="/learn/equity-toolkit">Examine an equity decision</a><a href={ask(topic.title)}>Ask about current developments</a></nav>
      <h3>Where to verify</h3><ul>{topic.refs.map(ref=><li key={ref.label}><a href={ref.url}>{ref.label}</a></li>)}</ul>
      {pathways.filter(p=>p.work.id===topic.id).map(p=><p key={p.id}><a href={"/dsd-operations?program="+p.id+"#program-work"}>Practice a decision · {p.name}</a></p>)}
      <a href="#areas">Explore related work</a>
    </article>}
    {source && <article className={s.detail} id="reference" tabIndex={-1}>
      <p className={s.kicker}>{source.series}</p><h2>{source.title}</h2>
      <p>{source.status}</p><p>{source.extra}</p>
      <p>A budget entry can show an investment or transfer. Check the current law, approvals and program instructions before applying it to a case.</p>
      <nav className={s.nav} aria-label="Research the record"><a href={source.link}>Read the source</a><a href={ask(source.title+" ("+[source.series,source.extra].filter(Boolean).join(", ")+")")}>Check for updates in Ask</a><a href="#sources">Source index</a></nav>
    </article>}
    <section id="areas" tabIndex={-1}>
      <h2>Find an area of work</h2>
      <form className={s.filters} action="/dsd-operations#areas"><label>Search programs, positions and sources<input type="search" name="term" maxLength={120} defaultValue={term} placeholder="Try MnCHOICES or housing"/></label><button type="submit">Find matches</button>{term&&<a href="/dsd-operations#areas">Clear search</a>}</form>
      {term&&<p>{selected.length} topics · <a href="#sources">{index.length} source entries</a></p>}
      <AgencyDirectory term={term}/>
      {!!groups.length&&<h2>Operational topics</h2>}
      {groups.map(group=><details key={group} open={!!term&&selected.length<=12||undefined}><summary>{group}</summary><ul>{selected.filter(r=>r.group===group).map(r=><li key={r.id}><a href={toWork(r.id)}>{r.title}</a></li>)}</ul></details>)}
    </section>
    <section id="sources" tabIndex={-1}><h2>Trace a program or policy change</h2>
      <p>These public records span several budget cycles. A year in a budget title identifies its fiscal period. Some entries are historical, and several may refer to one program. Confirm present responsibilities and implementation locally.</p>
      <form className={s.filters} action="/dsd-operations#sources"><label>Words in the entry<input name="term" type="search" maxLength={120} defaultValue={term}/></label><label>Collection<select name="series" defaultValue={series}><option value="">All sources</option>{Object.keys(counts).map(label=><option key={label}>{label}</option>)}</select></label><button type="submit">Find sources</button><a href="/dsd-operations#sources">Reset</a></form>
      <p>{index.length} entries · {index.length>0 && from<index.length?"Showing "+(from+1)+"–"+Math.min(index.length,from+12):"Try another search."}</p>
      <ul className={s.list}>{index.slice(from,from+12).map(r=><li key={r.id}><a href={toSource(r.id)}>{r.title}</a><span>{r.series} · {r.status}</span></li>)}</ul>
      <nav className={s.nav} aria-label="Results pages">{from>0 && <a href={more(Math.max(0,from-12))}>Previous entries</a>}{index.length>from+12 && <a href={more(from+12)}>Next entries</a>}</nav>
    </section>
    <p>Public information through December 2026. Internal project assignments, go-live dates and current availability may change. Ask opens a draft you can review before sending. Leave out identifying details.</p>
  </div>
}
