import {discoverySources} from '@/lib/discovery/sources';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {topicById,termId,topics} from '@/lib/discovery/catalog';
import {topicResources} from '@/lib/discovery/resources';
import {kindLabel} from '@/lib/labels';
import pilot from '@/lib/workplace/practice-pilot.json';
import {TeachingNote} from "@/components/teaching-note";
import {teachingFor} from "@/lib/learning/teaching";
import {PageBand,splitLead} from '@/components/page-band';
import '../discovery.css';
export const dynamic='force-dynamic';
type Props={params:Promise<{slug:string}>;searchParams:Promise<{format?:string;page?:string;apply?:string}>};
export async function generateMetadata({params}:Props){const t=topicById((await params).slug);return {title:t?.label||'Topic'};}
export default async function TopicPage({params,searchParams}:Props){
 const t=topicById((await params).slug);if(!t)notFound();const q=await searchParams;const resolvedSources=await discoverySources(t.sources);
 const format=['courses','practice','reading','media'].includes(q.format||'')?q.format!:'all';const number=Number.parseInt(q.page||'1',10);
 let result={resources:[] as Awaited<ReturnType<typeof topicResources>>['resources'],total:0,page:1,pages:1},unavailable=false;
 try{result=await topicResources(t.id,format,Number.isFinite(number)?number:1)}catch{unavailable=true}
 const guide=teachingFor(t.id);
 const {lead,rest}=splitLead(t.introduction);
 const reflections=pilot.pilots.filter(p=>p.topic_ids.includes(t.id));
 return <div className="shell discovery-page"><nav aria-label="Breadcrumb"><Link href="/topics">Topics A–Z</Link> › {t.label}</nav>
 <PageBand title={t.label} lead={guide?.meaning ?? lead} image={null}><details><summary>About this topic and its sources</summary>{guide && <p>{lead}</p>}{rest?<p>{rest}</p>:null}<h2>Sources for this introduction</h2><ul>{t.sources.map(s=><li key={s.slug}>{resolvedSources[s.slug]?.href ? <Link href={resolvedSources[s.slug].href!}>{resolvedSources[s.slug].title}</Link> : <span>{s.title}</span>}</li>)}</ul></details></PageBand>
 <TeachingNote guide={guide} meaningShown expanded={q.apply==="1"}/>
 <p className="pac-actions"><Link className="button secondary" href={`/ask?q=${encodeURIComponent(`Help me apply ${t.label.toLowerCase()} to a fictional work situation. Explain the sources and what remains uncertain.`)}`}>Ask about this topic</Link></p>
 {t.terms.length?<aside className="discovery-related"><h2>Related terms</h2><ul>{t.terms.map(term=><li key={term.term}><Link href={`/glossary#${termId(term.term)}`} data-hint={term.definition} data-hint-kind="set">{term.term}</Link><span className="sr-only"> — {term.definition}</span></li>)}</ul></aside>:null}
 {reflections.length?<aside className="discovery-related"><h2>Try a reflection</h2><ul>{reflections.map(p=><li key={p.id}><Link href={`/one-dsd/workplace/explore#${p.id}`} data-hint={p.purpose} data-hint-kind="set">{p.title}</Link><span className="sr-only"> — {p.purpose}</span></li>)}</ul></aside>:null}
 <section aria-labelledby="topic-resources"><h2 id="topic-resources">Choose what would help</h2><form className="discovery-controls" method="get"><div><label htmlFor="resource-format">Format</label><select id="resource-format" name="format" defaultValue={format}><option value="all">All formats</option><option value="courses">Courses</option><option value="practice">Practice tools</option><option value="reading">Readings</option><option value="media">Watch or listen</option></select></div><div><button className="button" type="submit">Show</button></div></form>
 {unavailable?<p role="status">This list is not available right now. Please try again shortly.</p>:<><div className="discovery-grid">{result.resources.map(r=><article className="discovery-card" key={r.slug}><span className="discovery-kind">{kindLabel(r.kind)}</span><h3><Link href={r.href||`/r/${r.slug}`}>{r.title}</Link></h3><p>{r.summary}</p></article>)}</div>{!result.resources.length?<p>Nothing in this format yet. Try all formats.</p>:null}{result.pages>1?<nav className="discovery-pager" aria-label="Resource pages">{result.page>1?<Link href={`?format=${format}&page=${result.page-1}#topic-resources`}>Previous</Link>:null}<span>Page {result.page} of {result.pages}</span>{result.page<result.pages?<Link href={`?format=${format}&page=${result.page+1}#topic-resources`}>Next</Link>:null}</nav>:null}</>}
 </section><aside className="discovery-related"><h2>Related topics</h2><ul>{topics.filter(x=>x.id!==t.id&&x.outcome===t.outcome).slice(0,5).map(x=><li key={x.id}><Link href={`/topics/${x.id}`}>{x.label}</Link></li>)}</ul><Link href="/topics">All topics</Link></aside></div>;
}
