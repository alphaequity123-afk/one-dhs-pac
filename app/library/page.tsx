import { HubConsultativeStrip } from "@/components/hub-consultative-strip";
import { PageBand } from "@/components/page-band";
import { RESOURCE_HOMES } from "@/lib/kb/organization";
import Link from "next/link";
import { databaseConfigured, sql } from "@/lib/db";
import { browse } from "@/lib/kb/resources";
import { retrieve } from "@/lib/ask/retrieve";
import { kindLabel, tierLabel } from "@/lib/labels";
import { Unavailable } from "@/components/unavailable";
import { LeadershipSearchResults } from "@/components/leadership-search-results";

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ q?: string; collection?: string }> }) {
  const { q, collection } = await searchParams;
  if (q?.trim()) return { title: `Search results for “${q.trim().slice(0,100)}” — Library` };
  if (collection && databaseConfigured()) {
    const rows = await sql()<Array<{ title: string }>>`select case when id = 'curricula-water-we-swim-in-self-directed' then 'Practice for the Moments That Matter' else title end as title from collections where id = ${collection} limit 1`;
    if (rows[0]) return { title: `${rows[0].title} — Library` };
  }
  return { title: "Library" };
}
export const dynamic = "force-dynamic";

export default async function LibraryPage({ searchParams }: { searchParams: Promise<{ q?: string; collection?: string }> }) {
  if (!databaseConfigured()) return <Unavailable what="The Library" />;
  const { q, collection } = await searchParams;
  const query = q?.trim().slice(0, 300);
  const collections = await sql()<Array<{ id: string; title: string; count: number }>>`
    select c.id, case when c.id = 'curricula-water-we-swim-in-self-directed' then 'Practice for the Moments That Matter' else c.title end as title, count(r.id)::int as count from collections c join resources r on r.collection_id = c.id and r.status = 'published' and r.parent_id is null and (r.title !~* 'Water We Swim In' or r.slug = 'workplace-water-reflection')
    group by c.id, c.title order by 2`;
  const selected = collections.find(c => c.id === collection);
  // Search uses the same passage search as Ask, so both always agree on what is published.
  const hits = query ? (await retrieve(query, { limit: 30, collections: selected ? [selected.id] : undefined })).passages : [];
  const seen = new Set<string>();
  const results = hits.filter(h => !seen.has(h.resourceId) && seen.add(h.resourceId)).slice(0, 20);
  const listing = !query && selected ? await browse({ collection: selected.id, limit: 300 }) : [];

  return <div className="shell">
    <p className="crumbs"><Link href="/library">Library</Link>{selected ? ` › ${selected.title}` : ""}</p>
    {!selected && !query ? <PageBand title={"Library"} lead="Find a source that helps you decide what to do next." image="/images/home/research.jpg"><p className="reading">Find guidance, courses and supporting resources by topic, program or task. You can also browse a collection to explore related material. Each source provides context to help you decide how the guidance applies to your work.</p></PageBand> : <><h1>{selected ? selected.title : "Library"}</h1>
    <p className="reading">Find guidance, courses and supporting resources by topic, program or task. You can also browse a collection to explore related material. Each source provides context to help you decide how the guidance applies to your work.</p></>}
    {selected?.id === "leadership-learning" && !query ? <p><Link href="/learn/leadership">Open the leadership development program</Link> to explore the areas of practice, or <Link href="/learn/leadership/courses">choose a leadership course</Link> to try a workplace or service decision.</p> : null}
    <p className="meta">This view includes learning resources and published program references. Check each source’s purpose and authority before applying it.</p>
    <form action="/library" role="search" style={{ maxWidth: "40rem" }}>
      {selected ? <input type="hidden" name="collection" value={selected.id} /> : null}
      <label htmlFor="library-q">Search {selected ? selected.title : "all resources"}</label>
      <div className="ask-box"><input id="library-q" type="search" name="q" defaultValue={query ?? ""} /><button className="button" type="submit">Search</button></div>
    </form>
    {query && (!selected || selected.id === "leadership-learning") ? <LeadershipSearchResults query={query} /> : null}
    {query ? <>
      <h2>{results.length ? `Library results for “${query}”` : `No library resources found for “${query}”`}</h2>
      {!results.length ? <p className="reading">Try a program name or a broader topic. If you selected a collection, <Link href={`/library?q=${encodeURIComponent(query)}`}>search across all collections</Link> to include related material.</p> : null}
      <ul className="list">{results.map(hit => <li key={hit.passageId}>
        <Link href={`/r/${hit.slug}`}><strong>{hit.parentTitle ? `${hit.parentTitle} › ` : ""}{hit.title}</strong></Link>
        <div><span className="pill">{kindLabel(hit.kind)}</span>{hit.tier ? <span className={`pill ${hit.tier}`}>{tierLabel(hit.tier)}</span> : null}</div>
        <p>{hit.content.slice(0, 280)}…</p>
      </li>)}</ul>
    </> : selected ? <ul className="list">{listing.map(item => <li key={item.id}>
        <Link href={`/r/${item.slug}`}><strong>{item.title}</strong></Link>
        <div><span className="pill">{kindLabel(item.kind)}</span>{item.tier ? <span className={`pill ${item.tier}`}>{tierLabel(item.tier)}</span> : null}</div>
        <p>{item.summary.slice(0, 240)}</p>
      </li>)}</ul> : <>
      <section aria-labelledby="library-areas-title"><h2 id="library-areas-title">Browse by area</h2><p>Each resource has one primary home, with connections to related areas.</p><ul className="cards">{RESOURCE_HOMES.map(area => <li className="card" key={area.id}><h3><Link href={`/library/areas/${area.id}`}>{area.title}</Link></h3><p>{area.description}</p></li>)}</ul></section><h2>Collections</h2>
      <ul className="cards">{collections.map(c => <li className="card" key={c.id}><h3>{c.title}</h3><p>{c.count.toLocaleString("en-US")} resources</p><Link className="more" href={`/library?collection=${c.id}`}>Open {c.title}</Link></li>)}</ul>
    </>}
      <HubConsultativeStrip
      eyebrow="From reference library to working practice"
      title="Do not stop at looking it up—turn it into a draft"
      guidance="The Library is the vetted knowledge base underneath the program. Once you find the guidance or community context you need, bring it into a working draft or scenario practice so it actually shapes the work."
      actions={[
        { label: "Open Work Packets (8 builders)", href: "/work-packets", note: "Turn policy guidance, plain-language standards, or community briefs into editable Word or text drafts." },
        { label: "Guided Practice Tracks", href: "/practice-tracks", note: "Follow a calm four-level path that pulls only the readings you need for the moment in front of you." },
        { label: "Human Consultation Handoff", href: "/practice-tracks#handoff", note: "Prepare a clean, de-identified handoff brief when human judgment or facilitation is needed." },
      ]}
    />
</div>;
}
