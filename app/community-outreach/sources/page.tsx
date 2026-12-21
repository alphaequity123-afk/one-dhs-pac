import type { Metadata } from "next";
import { PageLink as Link } from "@/components/community-outreach/page-link";
import { CatPager, CatResultStatus } from "@/components/community-outreach/cat-list";
import { PageDownloads } from "@/components/community-outreach/page-downloads";
import { sourcesRecordHref } from "@/lib/community-outreach/catalog";
import { communityTitle, linkedCommunities } from "@/lib/community-outreach/communities";
import { isNativeCommunity } from "@/lib/community-outreach/organizations";
import { catPaginate, catParam } from "@/lib/community-outreach/paging";
import { SOURCING_CATEGORIES, SOURCING_USES, sourcingEntries } from "@/lib/community-outreach/sourcing";
import styles from "../hub.module.css";

export const metadata: Metadata = {
  title: "Where to reach people",
  description: "Potential sources for recruitment, outreach and engagement in Minnesota: colleges, workforce programs, associations, media, community places and events.",
};

const BASE = "/community-outreach/sources";
type Query = { category?: string | string[]; use?: string | string[]; community?: string | string[]; q?: string | string[]; page?: string | string[] };

/** Moved from the original One DSD app on 2026-12-21. Rendered per request because the filters are in the address. */
export default async function SourcesPage({ searchParams }: { searchParams: Promise<Query> }) {
  const params = await searchParams;
  const category = catParam(params.category), use = catParam(params.use), community = catParam(params.community), q = catParam(params.q).slice(0, 120);
  const all = sourcingEntries();
  const communities = linkedCommunities(all.flatMap(entry => entry.communities).filter(id => !isNativeCommunity(id)));
  const query = q.trim().toLowerCase();
  const shown = all.filter(entry =>
    (!category || entry.category === category) &&
    (!use || entry.uses.includes(use as (typeof SOURCING_USES)[number])) &&
    (!community || entry.communities.includes(community)) &&
    (!query || `${entry.name} ${entry.alsoKnownAs ?? ""} ${entry.what} ${entry.region} ${(entry.languages ?? []).join(" ")}`.toLowerCase().includes(query)));
  const paging = catPaginate(shown, catParam(params.page), 8);
  const groups = SOURCING_CATEGORIES.map(c => ({ ...c, entries: paging.items.filter(entry => entry.category === c.category) })).filter(c => c.entries.length);
  return <div className={styles.page}>
    <p className={styles.kicker}><Link href="/community-outreach">Community Outreach and Engagement</Link></p>
    <h1 className={styles.title}>Where to reach people</h1>
    <p className={styles.lede}>Places to find job candidates, share information and involve community members across Minnesota: colleges, workforce programs, professional associations, media, community places and events.</p>
    <PageDownloads path={BASE} title="Where to reach people" noun="source list" />
    <p className={styles.note}>These are possible sources, not partners. Being listed does not mean a source works with the Department of Human Services or speaks for a community. Where a public record of a connection exists, the entry says so. Confirm current details before you rely on them.</p>
    <p>For Tribal colleges, Tribal Nations and Native American organizations, contact the Office of Indian Affairs and the Department of Human Services offices that handle Tribal relations and consultation. <Link href="/learn/tribal-referral">Native American and Tribal-specific guidance</Link>.</p>

    <form method="get" action={BASE} className={styles.filters} role="search" aria-label="Filter sources">
      <label htmlFor="source-category">Type of source<select id="source-category" name="category" defaultValue={category}><option value="">All types</option>{SOURCING_CATEGORIES.map(c => <option key={c.category} value={c.category}>{c.title}</option>)}</select></label>
      <label htmlFor="source-use">Use<select id="source-use" name="use" defaultValue={use}><option value="">All uses</option>{SOURCING_USES.map(u => <option key={u} value={u}>{u}</option>)}</select></label>
      <label htmlFor="source-community">Community<select id="source-community" name="community" defaultValue={community}><option value="">All communities</option>{communities.map(id => <option key={id} value={id}>{communityTitle(id)}</option>)}</select></label>
      <label htmlFor="source-q">Search<input id="source-q" name="q" type="search" defaultValue={q} /></label>
      <button className={styles.button} type="submit">Show sources</button>
      {category || use || community || q ? <Link href={BASE}>Clear filters</Link> : null}
    </form>
    <CatResultStatus page={paging} noun="source" nouns="sources" />

    {groups.length ? groups.map(group => {
      const record = sourcesRecordHref(group.category);
      return <section className={styles.section} key={group.category} aria-labelledby={`group-${group.category}`}>
        <h2 id={`group-${group.category}`}>{group.title}</h2>
        <p>{group.intro}{record ? <> <Link href={record} className={styles.small} aria-label={`Open ${group.title} in the library`}>Open the whole group in the library</Link></> : null}</p>
        <ul className={styles.grid} style={{ listStyle: "none", padding: 0 }}>
          {group.entries.map(entry => <li className={styles.card} key={`${entry.name}-${entry.region}`}>
            <h3>{entry.website ? <a href={entry.website}>{entry.name}</a> : entry.name}</h3>
            <p className={styles.meta}>{[entry.kind, entry.region].filter(Boolean).join(" · ")}</p>
            <div>{entry.uses.map(u => <span className={styles.chip} key={u}>{u}</span>)}</div>
            <p>{entry.what}</p>
            <p className={styles.small}>{entry.howToUse}</p>
            {entry.languages?.length ? <p className={styles.small}>Languages: {entry.languages.join(", ")}</p> : null}
            {entry.communities.some(id => communityTitle(id)) ? <p className={styles.small}>Communities: {entry.communities.filter(id => communityTitle(id)).map(id => communityTitle(id)).join(", ")}</p> : null}
            {entry.contact ? <p className={styles.small}>Contact: {entry.contact}</p> : null}
            {entry.dhsRecord ? <p className={styles.small}>Department of Human Services record: {entry.dhsRecord}</p> : null}
          </li>)}
        </ul>
      </section>;
    }) : <p>No source matches these filters. <Link href={BASE}>Show all sources</Link>.</p>}
    <CatPager page={paging} basePath={BASE} params={{ category, use, community, q }} label="Source pages" />
  </div>;
}
