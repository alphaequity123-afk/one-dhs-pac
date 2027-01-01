import {quickWork} from "@/lib/search/connected";
import { PageBand } from "@/components/page-band";
import { descriptionBeyondTitle, resourceCount } from "@/lib/kb/list-labels";
import { byUnit } from "@/lib/unit";
import { bestBets } from "@/lib/search/best-bets";
import { RESOURCE_HOMES } from "@/lib/kb/organization";
import Link from "next/link";
import { MovedNote, movedKind } from "@/components/moved-note";
import { redirect } from "next/navigation";
import "./library.css";
import { COLLECTION_DESCRIPTIONS, groupLibraryCollections, collectionTitle } from "@/lib/kb/library-groups";
import { databaseConfigured, sql } from "@/lib/db";
import { browse } from "@/lib/kb/resources";
import { groupParts, type HitGroup } from "@/lib/kb/library-order";
import { searchLibrary } from "@/lib/kb/library-search";
import { staffVisible } from "@/lib/kb/staff-visibility";
import { kindLabel, tierLabel } from "@/lib/labels";
import { Unavailable } from "@/components/unavailable";
import { LeadershipSearchResults } from "@/components/leadership-search-results";

type LibraryQuery = { q?: string | string[]; collection?: string | string[]; page?: string | string[]; scope?: string | string[]; moved?: string | string[] };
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
  const collections = await sql()<Array<{ id: string; title: string; count: number }>>`
    select c.id, c.title, count(r.id)::int as count from collections c join resources r on r.collection_id = c.id and r.status = 'published' and r.parent_id is null
    where ${staffVisible(sql(), "r", includeReferences)}
    group by c.id, c.title order by c.title`.then(list => list.map(c => ({ ...c, title: collectionTitle(c.id, c.title) })));
  const selected = collections.find(c => c.id === collection);
  const results = groupParts(query ? await searchLibrary(query, selected?.id, includeReferences) : []);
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

  const direct = query && !selected ? quickWork(query).slice(0,5) : [];
  const landing = !query && !selected;
  // Changing what is included keeps the person where they are: the same collection and the same search. The page
  // number is left out because the number of pages differs between the two views. A collection that was asked for
  // but not shown is kept too, because it may hold only reference material.
  const keptCollection = selected?.id ?? (/^[a-z0-9][a-z0-9-]{0,99}$/i.test(collection) ? collection : "");
  const scopeQuery = new URLSearchParams({ ...(keptCollection ? {collection:keptCollection} : {}), ...(query ? {q:query} : {}), ...(!includeReferences ? {scope:"all"} : {}) }).toString();
  const scopeHref = scopeQuery ? `/library?${scopeQuery}` : "/library";
  const groups = groupLibraryCollections(collections);
  return <div className={`shell${landing ? " library-landing" : ""}`}>
    <p className="crumbs"><Link href="/library">Library</Link>{selected ? ` › ${selected.title}` : ""}</p>
    {landing ? <PageBand title={"Library"} lead="Find a source that helps you decide what to do next." image="/images/home/research.jpg"><p className="reading">{byUnit({ dhs: "Find guidance, courses and supporting resources by topic, program or task. You can also browse a collection to explore related material. Each source provides context to help you decide how the guidance applies to your work.", dsd: "When a question deserves a closer look, a useful source can help you understand the options and decide what to do next. Explore disability rights, person-centered practice, employment, culture and access, with guidance for the decisions DSD staff and leaders share." })}</p></PageBand> : <><h1>{selected ? selected.title : "Library"}</h1>
    <p className="reading">Read around the question you are considering. These resources offer different kinds of support—from practice examples to policy and research. Check each source’s purpose and scope as you decide what it means for the people affected.</p></>}
    {selected?.id === "minnesota-communities" && <p className="reading"><Link href="/community-briefs#directory">Explore the featured community briefs</Link> · <Link href="/access-and-support#language">Language assistance</Link></p>}
    {collection && !selected ? <p className="notice">That collection could not be found. It may have been renamed{includeReferences ? "" : ", or it may hold only program and policy references, which are not included right now"}. {query ? "This search covers all collections." : "You can choose a collection on this page or search the Library."}</p> : null}
    <MovedNote kind={movedKind(params.moved)} searched={Boolean(query)} />
    {landing ? <p><Link href="/audio-library">Explore the Audio library</Link> for conversations and course recordings.</p> : null}
    {selected?.id === "leadership-learning" && !query ? <p><Link href="/learn/leadership">Open the leadership development program</Link> to explore the areas of practice, or <Link href="/learn/leadership/courses">choose a leadership course</Link> to try a workplace or service decision.</p> : null}
    <p className="library-scope">{includeReferences ? "Showing learning and published reference material." : "Showing staff learning and practice. Ask can also draw on published program references."} <Link href={scopeHref}>{includeReferences ? "Show staff learning and practice" : "Include program and policy references"}</Link></p>
    <form action="/library" role="search" className={landing ? "library-search" : undefined} style={{ maxWidth: "40rem" }}>
      {landing ? <><h2>Search the Library</h2><p id="library-search-help">Search for a question, a subject or a resource you want to return to.</p></> : null}
      {includeReferences ? <input type="hidden" name="scope" value="all" /> : null}
      {selected ? <input type="hidden" name="collection" value={selected.id} /> : null}
      <label htmlFor="library-q">Search {selected ? selected.title : "all resources"}</label>
      <div className="ask-box"><input id="library-q" type="search" name="q" defaultValue={query ?? ""} placeholder={landing ? byUnit<string | undefined>({ dhs: undefined, dsd: "Try Connect 700, employment, access or person-centered practice" }) : undefined} aria-describedby={landing ? "library-search-help" : undefined} /><button className="button" type="submit">Search</button></div>
    </form>
    {selected ? <p className="library-scope">Searching within: <strong>{selected.title}</strong>. <Link href={query ? `/library?q=${encodeURIComponent(query)}` : "/library"} prefetch={false}>Search all resources</Link></p> : null}
    {direct.length ? <section className="library-best-bets" aria-labelledby="related-work"><h2 id="related-work">Related work and tools</h2><ul className="list">{direct.map(x=><li key={x.href}><a href={x.href}><strong>{x.title}</strong></a><p>{x.excerpt}</p></li>)}</ul></section> : null}
    {query && !selected ? <SiteBestBets query={query} /> : null}
    {query && (!selected || selected.id === "leadership-learning") ? <LeadershipSearchResults query={query} /> : null}
    {query ? <>
      <h2>{results.length ? `Top matching resources for “${query}”` : `No Library resources matched “${query}”`}</h2>
      {results.length ? <p className="meta">Showing {results.length} top {results.length === 1 ? "match" : "matches"}, up to 20 resources. This is a ranked selection; browse a collection to explore its full list.</p> : null}
      {!results.length ? <p className="reading">Check the spelling, or try a broader topic, a work task or a program name. {selected ? <><Link href={`/library?q=${encodeURIComponent(query)}`}>Search across all collections</Link> to include related material. </> : null}If you have a question in mind, <Link href={`/ask?${new URLSearchParams({ draft: query })}`}>bring it to Ask</Link>.</p> : null}
      {results.length ? <ul className="list">{results.map(({ lead: hit, parts }) => <li key={hit.passageId}>
        <Link href={`/r/${hit.slug}`}><strong>{hit.parentTitle ? `${hit.parentTitle} › ` : ""}{hit.title}</strong></Link>
        <div><span className="pill">{kindLabel(hit.kind)}</span>{hit.tier ? <span className={`pill ${hit.tier}`}>{tierLabel(hit.tier)}</span> : null}</div>
        <p>{hit.content.slice(0, 280)}…</p>
        <MatchingParts lead={hit} parts={parts} />
      </li>)}</ul> : null}
    </> : selected ? <section id="collection-results" className="library-results" aria-labelledby="collection-results-title">
      <h2 id="collection-results-title">Resources in this collection</h2>
      <p className="meta">{listing.length ? `Showing ${offset + 1}–${offset + listing.length} of ${selected.count.toLocaleString("en-US")} resources` : "No resources are available on this page. Return to the collection’s first page."}</p>
      {pagination}
      <ul className="list">{listing.map(item => <li key={item.id}>
        <Link href={`/r/${item.slug}`}><strong>{item.title}</strong></Link>
        <div><span className="pill">{kindLabel(item.kind)}</span>{item.tier ? <span className={`pill ${item.tier}`}>{tierLabel(item.tier)}</span> : null}</div>
        {descriptionBeyondTitle(item.title, item.summary) ? <p>{item.summary.slice(0, 240)}</p> : null}
      </li>)}</ul>
      {pagination}
    </section> : <>
      <section aria-labelledby="library-areas-title"><h2 id="library-areas-title">Browse by area</h2><p>Start with the purpose of your work. Each resource has one primary home, with connections to related areas.</p><ul className="cards">{RESOURCE_HOMES.map(area => <li className="card" key={area.id}><h3><Link href={`/library/areas/${area.id}`}>{area.title}</Link></h3><p>{area.description}</p></li>)}</ul></section><h2 id="library-collections-title">Browse collections</h2>
      <nav className="library-groups-nav" aria-label="Collection groups">{groups.map(group => <a key={group.id} href={`#library-${group.id}`}>{group.title}</a>)}</nav>
      {groups.map(group => <section className="library-group" key={group.id} id={`library-${group.id}`} aria-labelledby={`library-${group.id}-title`}>
        <h3 id={`library-${group.id}-title`}>{group.title}</h3>
        <ul className="cards">{group.collections.map(c => <li className="card library-collection" key={c.id}>
          <h4><Link href={`/library?${new URLSearchParams({collection:c.id,...(includeReferences ? {scope:"all"} : {})})}`}>{c.title}</Link></h4>
          {COLLECTION_DESCRIPTIONS[c.id] ? <p>{COLLECTION_DESCRIPTIONS[c.id]}</p> : null}
          {resourceCount(c.count) ? <p className="meta">{resourceCount(c.count)}</p> : null}
        </li>)}</ul>
      </section>)}
      <section className="library-learn" aria-labelledby="library-learn-title">
        <h2 id="library-learn-title">Looking for a learning pathway?</h2>
        <p>Learn brings courses together around a task, role or topic.</p>
        <Link href="/learn">Explore Learn</Link>
      </section>
    </>}
  </div>;
}

type Part = { passageId: number; slug: string; title: string; kind: string };
const PARTS_SHOWN = 3;

/** The matching lessons of a course (or sections of a brief, or pages of a guide), under the one entry for the whole. */
function MatchingParts({ lead, parts }: HitGroup<Part>) {
  if (!parts.length) return null;
  const list = (items: Part[]) => <ul className="library-parts">{items.map(part => <li key={part.passageId}><Link href={`/r/${part.slug}`}>{part.title}</Link> <span className="meta">{kindLabel(part.kind)}</span></li>)}</ul>;
  const more = parts.slice(PARTS_SHOWN);
  return <div role="group" aria-label={`Matches inside ${lead.title}`}>
    {list(parts.slice(0, PARTS_SHOWN))}
    {more.length ? <details><summary>Show {more.length} more in {lead.title}</summary>{list(more)}</details> : null}
  </div>;
}

/**
 * Pages of this site that answer the search directly, above the Library's resources (data/search/best-bets.json):
 * "CADI" or "waiver" offers the home and community-based services pages, "community briefs" offers Minnesota
 * Communities, "leadership styles" the style finder, and "Culture Calendar" the calendar (usability re-measure, 2026-12-21).
 */
function SiteBestBets({ query }: { query: string }) {
  const bets = bestBets(query, byUnit<"dsd" | "dhs">({ dsd: "dsd", dhs: "dhs" }));
  if (!bets.length) return null;
  return <section className="library-best-bets" aria-labelledby="library-best-bets-title">
    <h2 id="library-best-bets-title">Pages on this site</h2>
    <ul className="list">{bets.map(bet => <li key={bet.href}><a href={bet.href}><strong>{bet.title}</strong></a><p>{bet.description}</p></li>)}</ul>
  </section>;
}
