import { storyImage } from "@/lib/communities/story-image";
import { thumbnail } from "@/lib/learning/thumbnail";
import { matchWork } from "@/lib/guided/match";
import { tasks,steps,pathFor } from "@/lib/guided/catalog";
import { PageBand } from "@/components/page-band";
import { byUnit, unitId } from "@/lib/unit";
import { RESOURCE_HOMES } from "@/lib/kb/organization";
import Link from "next/link";
import { redirect } from "next/navigation";
import "./library.css";
import { COLLECTION_DESCRIPTIONS, groupLibraryCollections, collectionTitle } from "@/lib/kb/library-groups";
import { databaseConfigured, sql } from "@/lib/db";
import { browse } from "@/lib/kb/resources";
import { searchLibrary } from "@/lib/kb/library-search";
import { staffVisible } from "@/lib/kb/staff-visibility";
import { kindLabel, tierLabel } from "@/lib/labels";
import { Unavailable } from "@/components/unavailable";
import { LeadershipSearchResults } from "@/components/leadership-search-results";

type LibraryQuery = { q?: string | string[]; collection?: string | string[]; page?: string | string[]; scope?: string | string[] };
const single = (value: string | string[] | undefined) => typeof value === "string" ? value : "";
const PAGE_SIZE = 24;
const collectionPageHref = (collection: string, page: number, includeReferences = false) => `/library?${new URLSearchParams({ collection, page: String(page), ...(includeReferences ? {scope:"all"} : {}) })}#collection-results`;

export async function generateMetadata({ searchParams }: { searchParams: Promise<LibraryQuery> }) {
  const params = await searchParams;
  const includeReferences = single(params.scope) === "all";
  const q = single(params.q);
  const collection = single(params.collection);
  if (q?.trim()) return { title: `Search results for “${q.trim().slice(0,100)}” — Library` };
  if (collection && databaseConfigured()) {
    const rows = await sql()<Array<{ title: string }>>`select c.title from collections c where c.id = ${collection} and exists (select 1 from resources r where r.collection_id=c.id and r.status='published' and ${staffVisible(sql(), "r", includeReferences)}) limit 1`;
    if (rows[0]) return { title: `${collectionTitle(collection, rows[0].title)} — Library` };
  }
  return { title: "Library" };
}
export const dynamic = "force-dynamic";

export default async function LibraryPage({ searchParams }: { searchParams: Promise<LibraryQuery> }) {
  const params = await searchParams;
  if (!databaseConfigured()) {
    if (process.env.NODE_ENV === "development") {
      const origin = byUnit({ dhs: "https://dhs.peopleaccessculture.com", dsd: "https://dsd.peopleaccessculture.com" });
      const query = new URLSearchParams();
      for (const [key, value] of Object.entries(params)) if (typeof value === "string") query.set(key, value);
      redirect(`${origin}/library${query.size ? `?${query}` : ""}`);
    }
    return <Unavailable what="The Library" />;
  }
  const includeReferences = single(params.scope) === "all";
  const q = single(params.q);
  const collection = single(params.collection);
  const query = q?.trim().slice(0, 300);
  const tool = query && !collection && unitId()==="dsd" ? matchWork(query) : null;
  const collections = await sql()<Array<{ id: string; title: string; count: number }>>`
    select c.id, c.title, count(r.id)::int as count from collections c join resources r on r.collection_id = c.id and r.status = 'published' and r.parent_id is null
    where ${staffVisible(sql(), "r", includeReferences)}
    group by c.id, c.title order by c.title`.then(list => list.map(c => ({ ...c, title: collectionTitle(c.id, c.title) })));
  const selected = collections.find(c => c.id === collection);
  const results = query ? await searchLibrary(query, selected?.id, includeReferences) : [];
  const pages = Math.max(1, Math.ceil((selected?.count ?? 0) / PAGE_SIZE));
  const requestedPage = /^\d{1,9}$/.test(single(params.page)) ? Number(params.page) : 1;
  const page = Math.min(Math.max(1, requestedPage), pages);
  const offset = (page - 1) * PAGE_SIZE;
  const listing = !query && selected ? await browse({ staffFacing: true, includeReferences, collection: selected.id, limit: PAGE_SIZE, offset }) : [];
  const pagination = selected && !query && pages > 1 ? <nav className="library-pagination" aria-label="Collection pages">
    {page > 1 ? <Link href={collectionPageHref(selected.id, page - 1, includeReferences)} rel="prev">Previous</Link> : <span />}
    <span>Page {page} of {pages}</span>
    {page < pages ? <Link href={collectionPageHref(selected.id, page + 1, includeReferences)} rel="next">Next</Link> : <span />}
  </nav> : null;

  const landing = !query && !selected;
  const groups = groupLibraryCollections(collections, unitId());
  return <div className={`shell${landing ? " library-landing" : ""}`}>
    <p className="crumbs"><Link href="/library">Library</Link>{selected ? ` › ${selected.title}` : ""}</p>
    {landing ? <PageBand title={"Library"} lead="Find a source that helps you decide what to do next." image="/images/home/research.jpg"><p className="reading">{byUnit({ dhs: "Find guidance, courses and supporting resources by topic, program or task. You can also browse a collection to explore related material. Each source provides context to help you decide how the guidance applies to your work.", dsd: "When a question deserves a closer look, a useful source can help you understand the options and decide what to do next. Explore disability rights, person-centered practice, employment, culture and access, with guidance for the decisions DSD staff and leaders share." })}</p></PageBand> : <><h1>{selected ? selected.title : "Library"}</h1>
    <p className="reading">Read around the question you are considering. These resources offer different kinds of support—from practice examples to policy and research. Check each source’s purpose and scope as you decide what it means for the people affected.</p></>}
    {landing && unitId() !== "dsd" ? <p><Link href="/audio-library">Explore the Audio library</Link> for conversations and course recordings.</p> : null}
    {selected?.id === "leadership-learning" && !query ? <p><Link href="/learn/leadership">Open the leadership development program</Link> to explore the areas of practice, or <Link href="/learn/leadership/courses">choose a leadership course</Link> to try a workplace or service decision.</p> : null}
    {unitId() !== "dsd" ? <p className="library-scope">{includeReferences ? "Showing learning and published reference material." : "Showing staff learning and practice. Ask can also draw on published program references."} <Link href={`/library?${new URLSearchParams({ ...(query ? {q:query} : {}), ...(!includeReferences ? {scope:"all"} : {}) })}`}>{includeReferences ? "Show staff learning and practice" : "Include program and policy references"}</Link></p> : null}
    <form action="/library" role="search" className={landing ? "library-search" : undefined} style={{ maxWidth: "40rem" }}>
      {landing ? <><h2>Search the Library</h2><p id="library-search-help">Search for a question, a subject or a resource you want to return to.</p></> : null}
      {includeReferences ? <input type="hidden" name="scope" value="all" /> : null}
      {selected ? <input type="hidden" name="collection" value={selected.id} /> : null}
      <label htmlFor="library-q">Search {selected ? selected.title : "all resources"}</label>
      <div className="ask-box"><input id="library-q" type="search" name="q" defaultValue={query ?? ""} placeholder={landing ? byUnit<string | undefined>({ dhs: undefined, dsd: "Try Connect 700, employment, access or person-centered practice" }) : undefined} aria-describedby={landing ? "library-search-help" : undefined} /><button className="button" type="submit">Search</button></div>
    </form>
    {tool&&<p className="learning-context"><a href={pathFor(tool.task,tool.step)}>{steps[tool.step]} · {tasks[tool.task].title}</a> · <a href={pathFor(tool.task,tool.step==="practice"?"act":"practice")}>{tool.step==="practice"?"Create my own draft":"Try a fictional example"}</a></p>}
    {selected ? <p className="library-scope">Searching within: <strong>{selected.title}</strong>. <Link href={query ? `/library?q=${encodeURIComponent(query)}` : "/library"} prefetch={false}>Search all resources</Link></p> : null}
    {query && (!selected || selected.id === "leadership-learning") ? <LeadershipSearchResults query={query} /> : null}
    {query ? <>
      <h2>{results.length ? `Top matching resources for “${query}”` : `No additional catalog results for “${query}”`}</h2>
      {results.length ? <p className="meta">Showing {results.length} top {results.length === 1 ? "match" : "matches"}, up to 20 resources. This is a ranked selection; browse a collection to explore its full list.</p> : null}
      {!results.length ? <p className="reading">Try a value, a work task, or a broader topic. If you selected a collection, <Link href={`/library?q=${encodeURIComponent(query)}`}>search across all collections</Link> to include related material.</p> : null}
      <ul className="list">{results.map(hit => <li key={hit.passageId}>
        <Link href={`/r/${hit.slug}`}>{unitId()==="dsd" && ["course","lesson","community_brief"].includes(hit.kind) && <img alt="" width="136" height="90" loading="lazy" style={{objectFit:"cover",maxWidth:"38%",borderRadius:8,marginRight:16,verticalAlign:"middle"}} src={hit.kind==="community_brief" && hit.slug.startsWith("community-") ? storyImage(hit.slug.slice(10)) : thumbnail(hit.slug,hit.title)} />}<strong>{hit.parentTitle ? `${hit.parentTitle} › ` : ""}{hit.title}</strong></Link>
        <div><span className="pill">{kindLabel(hit.kind)}</span>{hit.tier ? <span className={`pill ${hit.tier}`}>{tierLabel(hit.tier)}</span> : null}</div>
        <p>{hit.content.slice(0, 280)}…</p>
      </li>)}</ul>
    </> : selected ? <section id="collection-results" className="library-results" aria-labelledby="collection-results-title">
      <h2 id="collection-results-title">Resources in this collection</h2>
      <p className="meta">{listing.length ? `Showing ${offset + 1}–${offset + listing.length} of ${selected.count.toLocaleString("en-US")} resources` : "No resources are available on this page. Return to the collection’s first page."}</p>
      {pagination}
      <ul className="list">{listing.map(item => <li key={item.id}>
        <Link href={`/r/${item.slug}`}>{unitId()==="dsd" && ["course","lesson","community_brief"].includes(item.kind) && <img alt="" width="136" height="90" loading="lazy" style={{objectFit:"cover",maxWidth:"38%",borderRadius:8,marginRight:16,verticalAlign:"middle"}} src={item.kind==="community_brief" && item.slug.startsWith("community-") ? storyImage(item.slug.slice(10)) : thumbnail(item.slug,item.title)} />}<strong>{item.title}</strong></Link>
        <div><span className="pill">{kindLabel(item.kind)}</span>{item.tier ? <span className={`pill ${item.tier}`}>{tierLabel(item.tier)}</span> : null}</div>
        <p>{item.summary.slice(0, 240)}</p>
      </li>)}</ul>
      {pagination}
    </section> : <>
      {<section aria-labelledby="library-format-title">
        <h2 id="library-format-title">Find a format</h2>
        <ul className={unitId() === "dsd" ? "combined-formats" : "library-groups-nav"}>
          {unitId() === "dsd" && <li><Link href="/learn?browse=all">Courses and lessons</Link></li>}
          <li><Link href="/library/formats/job-aids">Job aids and checklists</Link></li>
          <li><Link href="/library/formats/reflections">Reflection activities</Link></li>
          <li><Link href="/audio-library">Recordings and transcripts</Link></li>
          {unitId() === "dsd" && <li><Link href="/walkthrough">Video walkthrough</Link></li>}
          <li><Link href="/library?collection=reading-collection">Books and reading summaries</Link></li>
        </ul>
      </section>}
      <details className="decision-secondary"><summary>Browse resource areas</summary><section aria-labelledby="library-areas-title"><h2 id="library-areas-title">Browse by area</h2><p>Start with the purpose of your work. Each resource has one primary home, with connections to related areas.</p><ul className="cards">{RESOURCE_HOMES.map(area => <li className="card" key={area.id}><h3><Link href={`/library/areas/${area.id}`}>{area.title}</Link></h3><p>{area.description}</p></li>)}</ul></section></details><details className="decision-secondary"><summary>Explore the full catalog by collection</summary><h2 id="library-collections-title">{unitId() === "dsd" ? "Browse by task" : "Browse collections"}</h2>
      <nav className="library-groups-nav" aria-label="Collection groups">{groups.map(group => <a key={group.id} href={`#library-${group.id}`}>{group.title}</a>)}</nav>
      {groups.map(group => <section className="library-group" key={group.id} id={`library-${group.id}`} aria-labelledby={`library-${group.id}-title`}>
        <h3 id={`library-${group.id}-title`}>{group.title}</h3>
        <ul className="cards">{group.collections.map(c => <li className="card library-collection" key={c.id}>
          <h4><Link href={`/library?${new URLSearchParams({collection:c.id,...(includeReferences ? {scope:"all"} : {})})}`}>{c.title}</Link></h4>
          {COLLECTION_DESCRIPTIONS[c.id] ? <p>{COLLECTION_DESCRIPTIONS[c.id]}</p> : null}
          <p className="meta">{c.count.toLocaleString("en-US")} resources</p>
        </li>)}</ul>
      </section>)}
      </details><section className="library-learn" aria-labelledby="library-learn-title">
        <h2 id="library-learn-title">Looking for a learning pathway?</h2>
        <p>Learn brings courses together around a task, role or topic.</p>
        <Link href="/learn">Explore Learn</Link>
      </section>
    </>}
  </div>;
}
