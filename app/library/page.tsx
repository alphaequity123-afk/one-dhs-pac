import Link from "next/link";
import { databaseConfigured, sql } from "@/lib/db";
import { browse } from "@/lib/kb/resources";
import { retrieve } from "@/lib/ask/retrieve";
import { kindLabel, tierLabel } from "@/lib/labels";
import { Unavailable } from "@/components/unavailable";

export const metadata = { title: "Library" };
export const dynamic = "force-dynamic";

export default async function LibraryPage({ searchParams }: { searchParams: Promise<{ q?: string; collection?: string }> }) {
  if (!databaseConfigured()) return <Unavailable what="The Library" />;
  const { q, collection } = await searchParams;
  const query = q?.trim().slice(0, 300);
  const collections = await sql()<Array<{ id: string; title: string; count: number }>>`
    select c.id, c.title, count(r.id)::int as count from collections c join resources r on r.collection_id = c.id and r.status = 'published' and r.parent_id is null
    group by c.id, c.title order by c.title`;
  const selected = collections.find(c => c.id === collection);
  // Search uses the same passage search as Ask, so both always agree on what is published.
  const hits = query ? (await retrieve(query, { limit: 30, collections: selected ? [selected.id] : undefined })).passages : [];
  const seen = new Set<string>();
  const results = hits.filter(h => !seen.has(h.resourceId) && seen.add(h.resourceId)).slice(0, 20);
  const listing = !query && selected ? await browse({ collection: selected.id, limit: 300 }) : [];

  return <div className="shell">
    <p className="crumbs"><Link href="/library">Library</Link>{selected ? ` › ${selected.title}` : ""}</p>
    <h1>{selected ? selected.title : "Library"}</h1>
    <p className="reading">Find guidance, tools and supporting evidence relevant to your work. Search by topic, program or responsibility, or explore a collection to develop a broader perspective. Review each resource’s context and sources as you consider its application to your situation.</p>
    <p className="reading">Looking for a place to start learning? <Link href="/learn">Explore courses and paths for your role or work.</Link></p>
    <form action="/library" role="search" style={{ maxWidth: "40rem" }}>
      {selected ? <input type="hidden" name="collection" value={selected.id} /> : null}
      <label htmlFor="library-q">Search {selected ? selected.title : "all resources"}</label>
      <div className="ask-box"><input id="library-q" type="search" name="q" defaultValue={query ?? ""} /><button className="button" type="submit">Search</button></div>
    </form>
    {query ? <>
      <h2>{results.length ? `Results for “${query}”` : `No matches yet for “${query}”`}</h2>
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
      <h2>Explore a collection</h2>
      <ul className="cards">{collections.map(c => <li className="card" key={c.id}><h3>{c.title}</h3><p>{c.count.toLocaleString("en-US")} resources</p><Link className="more" href={`/library?collection=${c.id}`}>Open {c.title}</Link></li>)}</ul>
    </>}
  </div>;
}
