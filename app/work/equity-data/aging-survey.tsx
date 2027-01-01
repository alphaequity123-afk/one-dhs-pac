import {pathways} from "@/lib/ask/pathways";
import {overview,method,topics,matchingPages,pageCount,pageText,reportFile,surveyId,surveyUrl,type Finding} from "@/lib/program/aging-survey";
import s from "./aging-survey.module.css";

const names = new Map(pathways.map(p=>[p.id,p.name]));
function Topic({item,selected}:{item:Finding;selected:boolean}){
 const {id,title,finding,limit,action,follow,start,end,programs}=item;
 return <details id={"cas-"+id} open={selected}>
  <summary>{title} <span>{start===end?"p. "+start:"pp. "+start+"–"+end}</span></summary>
  <p data-ask-evidence={title}>{finding}</p>
  <p data-ask-evidence="" className={s.scope}>{limit}</p>
  <div className={s.work}><h3>In your work</h3>
    <p>{action}</p><p><strong>Follow up. </strong>{follow}</p>
    <div className={s.links}>{programs.map(key=><a key={key} href={"/dsd-operations?program="+key+"#program-work"}>{names.get(key)}</a>)}</div>
  </div>
  <div className={s.links}>
    <a href={reportFile+"#page="+start}>Read page {start} in the report</a>
    <a href={"/ask?draft="+encodeURIComponent("What does the Minnesota Comprehensive Aging Survey report about "+title.toLowerCase()+"? What should I check before acting on it?")}>Ask about this finding</a>
  </div>
 </details>;
}

export default function AgingSurvey({source,topic,query}:{source:string;topic?:string;query?:string}){
 const term=typeof query==="string"?query.trim().slice(0,120):"";
 const hits=term?matchingPages(term):[];
 const result=hits.filter(x=>x.score===hits[0].score);
 return <div className={"shell "+s.page} id={"agency-metric-"+surveyId}>
  <p className="crumbs"><a href="/work">Your work</a> › <a href="/work/equity-data">Equity data and dashboards</a></p>
  <h1>Comprehensive Aging Survey</h1>
  <p data-ask-evidence="Comprehensive Aging Survey" className={s.by}>Minnesota · September 30, 2026 · Vital Research</p>
  <p data-ask-evidence="">{overview}</p>
  <nav aria-label="Survey resources" className={s.links}>
   <a href={reportFile}>Full report (PDF, {pageCount} pages)</a>
   <a href="#cas-other">Related evidence</a><a href={source}>DHS original ↗</a>
  </nav>
  <section className={s.story}>
   <h2>What can a service count miss?</h2>
   <p data-ask-evidence="">Of the 2,431 people answering whether services met their needs and goals, <strong>63% said all</strong>, <strong>30% some</strong> and <strong>7% none</strong>. Another question reached a wider group. Of 5,552 respondents, 40% were unsure where to call or didn’t know.</p>
   <p>Before judging a referral process by the people it reached, look for those who never made it to a first visit. <a href={reportFile+"#page=45"}>See pages 45–51</a>.</p>
  </section>
  <details id="cas-method" open={topic==="method"}><summary>Who took part and how to read the results <span>pp. 7–18</span></summary>
   <p data-ask-evidence="">{method}</p>
   <p>DHS Aging and Adult Services and the Minnesota Board on Aging commissioned the work to inform the State Plan on Aging, regional plans and Minnesota’s work on healthy aging. The linked report ends on page 71. The separate appendices it cites are outside this file.</p>
   <a href={reportFile+"#page=13"}>Read the survey methods</a>
  </details>
  <h2>Explore the 12 survey topics</h2>
  <p>Each topic pairs the findings with a suggested way to use them in a program review.</p>
  {topics.slice(0,12).map(t=><Topic key={t.id} item={t} selected={topic===t.id}/>)}
  <section id="cas-other">
   <h2>Related evidence</h2>
   <p>For a separate population comparison, <a href="/work/equity-data?source=acl-aging-data">explore federal aging data</a>. Check age ranges before comparing counts.</p>
   <p>The report draws on two other sources. Each covers a different group of people.</p>
   {topics.slice(12).map(t=><Topic key={t.id} item={t} selected={topic===t.id}/>)}
  </section>
  <section id="cas-pages">
   <h2>Find a page in the report</h2>
   <form action="/work/equity-data#cas-pages" method="get">
    <input type="hidden" name="source" value={surveyId}/>
    <label htmlFor="cas-query">Search the text of all {pageCount} pages</label>
    <div><input id="cas-query" name="q" type="search" defaultValue={term} maxLength={120} placeholder="Try preferred language or dental care"/><button>Find pages</button></div>
   </form>
   {term&&<><p role="status" data-private="">{result.length?("Best matching pages for “"+term+"”"):"No matching text. Try a different word or open the PDF to inspect a chart."} <a href={surveyUrl+"#cas-pages"}>Clear search</a></p>
    <ul className={s.results}>{result.map(({n})=>{
     const content=pageText(n);const word=term.split(/\s+/).sort((a,b)=>b.length-a.length).find(w=>content.toLowerCase().includes(w.toLowerCase()))||"";
     const from=Math.max(0,content.toLowerCase().indexOf(word.toLowerCase())-65);
     return <li key={n}><a href={reportFile+"#page="+n}>Page {n}</a> · {from?"…":""}{content.slice(from,from+180)}{content.length>from+180?"…":""}</li>;
    })}</ul></>}
   <p className={s.by}>Open the PDF to see the original charts, table headings, sample sizes and footnotes.</p>
  </section>
 </div>;
}
