import { storyImage } from "@/lib/communities/story-image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUnit } from "@/lib/unit";
import { FEATURED_COMMUNITY_IDS, NATIVE_DEFERENCE_COMMUNITY_IDS, publishedCommunities, type CommunityEntry } from "@/lib/communities/briefs";

export const dynamic = "force-dynamic";
export const metadata = { title: "Minnesota Communities" };

/**
 * One DSD's Minnesota Communities page, moved from the original One DSD app on 2026-12-07. One DHS keeps its
 * Library collection of the same briefs (lib/unit-redirects.ts); each brief page serves both sites.
 */
export default async function CommunitiesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  if (currentUnit().id !== "dsd") redirect("/library?collection=minnesota-communities");
  const query = ((await searchParams).q ?? "").trim().slice(0, 80);
  const entries = await publishedCommunities();
  const normalized = query.toLocaleLowerCase();
  const matching = entries.filter(entry => `${entry.title} ${entry.id}`.toLocaleLowerCase().includes(normalized));
  const featured = FEATURED_COMMUNITY_IDS.flatMap(id => matching.filter(entry => entry.id === id));
  const more = matching.filter(entry => !FEATURED_COMMUNITY_IDS.includes(entry.id));
  const list = (items: CommunityEntry[]) => <ul className="list">{items.map(entry => <li key={entry.id}>
    <a href={`/minnesota-communities/${entry.id}`}><img src={storyImage(entry.id)} alt="" width="144" height="90" loading="lazy" style={{objectFit:"cover",verticalAlign:"middle",marginRight:"1rem",borderRadius:8}}/>{entry.title}</a>
    {NATIVE_DEFERENCE_COMMUNITY_IDS.includes(entry.id) ? <span className="meta"> (we defer to the Office of Indian Affairs and the Department of Human Services offices that handle Tribal relations and consultation)</span> : null}
  </li>)}</ul>;
  return <div className="shell">
    <p className="eyebrow">People, place, and perspective</p>
    <h1>Minnesota Communities</h1><p><a href="/community-stories#briefs">Explore all 42 community stories</a></p>
    <p className="reading">Minnesota’s communities carry long histories, real contributions and everyday experiences that shape how people meet public services. These briefs offer that context so you can ask better questions and plan for access, never to describe any one person.</p>
    <p className="notice"><strong>Privacy:</strong> These briefs can help you prepare for work with Minnesota communities, but they do not describe any one person. Please leave case details and personal identifiers out of your notes.</p>
    <form method="get" role="search" className="learning-search">
      <label htmlFor="community-query">Find a community</label>
      <div><input id="community-query" type="search" name="q" defaultValue={query} /> <button type="submit" className="button">Search</button> {normalized ? <Link href="/minnesota-communities">Clear search</Link> : null}</div>
    </form>
    <p role="status">{normalized ? `${matching.length} matching ${matching.length === 1 ? "brief" : "briefs"}` : `${entries.length} community and place briefs`}</p>
    {normalized ? list(matching) : <>
      <h2>Explore communities</h2>
      {list(featured)}
      <details><summary>All other communities and places ({more.length})</summary>{list(more)}</details>
    </>}
    {normalized && !matching.length ? <p>No community matched that name. Try a different spelling, or browse the <Link href="/library?collection=minnesota-communities">full collection</Link>.</p> : null}
    <h2>Prepare for your work</h2>
    <ul className="list">
      <li><Link href="/minnesota-communities/prepare">Prepare for a conversation</Link>: a plan with questions to ask and access arrangements to make.</li>
      <li><Link href="/minnesota-communities/assumptions">Check your assumptions</Link>: twelve that often come up, and what tends to be true instead.</li>
      <li><Link href="/minnesota-communities/calendar">Open the culture calendar</Link> for observances, festivals and remembrances across these communities.</li>
      <li><Link href="/community-outreach">Community Outreach and Engagement</Link>: find organizations connected with the Disability Services Division, compare counties, and plan an engagement.</li>
    </ul>
  </div>;
}
