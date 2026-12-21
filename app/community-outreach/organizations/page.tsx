import type { Metadata } from "next";
import { PageLink as Link } from "@/components/community-outreach/page-link";
import { CatList, CatPager, CatResultStatus, CatRow } from "@/components/community-outreach/cat-list";
import { PageDownloads } from "@/components/community-outreach/page-downloads";
import { communityTitle, linkedCommunities } from "@/lib/community-outreach/communities";
import { ORGANIZATIONS, RELATIONSHIP_ORDER, hasDivisionRecord, isNativeCommunity, organizationHref } from "@/lib/community-outreach/organizations";
import { DEPARTMENT_WIDE_GRANTS } from "@/lib/community-outreach/outreach";
import { catOneLine, catPaginate, catParam } from "@/lib/community-outreach/paging";
import styles from "../hub.module.css";

export const metadata: Metadata = {
  title: "Organizations connected with the Disability Services Division",
  description: "Grantees, contractors, partners and advisory members of the Disability Services Division, each with the public records behind the connection.",
};

const PER_PAGE = 12;
const BASE = "/community-outreach/organizations";

type Query = { community?: string | string[]; type?: string | string[]; q?: string | string[]; page?: string | string[] };

/** Moved from the original One DSD app on 2026-12-21. Rendered per request because the filters are in the address. */
export default async function OrganizationDirectory({ searchParams }: { searchParams: Promise<Query> }) {
  const params = await searchParams;
  const community = catParam(params.community);
  const type = catParam(params.type);
  const q = catParam(params.q).slice(0, 120);
  const linked = linkedCommunities(ORGANIZATIONS.flatMap(org => org.communities).filter(id => !isNativeCommunity(id)));
  const query = q.toLowerCase();
  const shown = ORGANIZATIONS.filter(org =>
    (!community || org.communities.includes(community)) &&
    (!type || org.relationshipTypes.includes(type)) &&
    (!query || `${org.name} ${org.alsoKnownAs ?? ""} ${org.summary} ${org.whereItWorks}`.toLowerCase().includes(query)));
  const page = catPaginate(shown, catParam(params.page), PER_PAGE);
  const choices = { community, type, q };
  return <div className={styles.page}>
    <p className={styles.kicker}><Link href="/community-outreach">Community Outreach and Engagement</Link></p>
    <h1 className={styles.title}>Organizations connected with the Disability Services Division</h1>
    <p className={styles.lede}>Each organization here has a published record of working with the Disability Services Division as a grantee, contractor, partner or advisory member. Each page lists the records it rests on.</p>
    <p className={styles.note}>Being listed here does not mean the organization speaks for a whole community, and it is not a ranking. Some connections ended years ago. Confirm current details with the organization before you rely on them.</p>

    <p><a href="/documents/community-outreach/organizations-connected-with-the-disability-services-division.pdf" download>Download all organization pages as one PDF</a> (45 pages, 1 MB)</p>
    <PageDownloads path={BASE} title="Organizations connected with the Disability Services Division" noun="directory" />

    <form method="get" action={BASE} className={styles.filters} role="search" aria-label="Filter organizations">
      <label htmlFor="org-q">Search<input id="org-q" name="q" type="search" defaultValue={q} /></label>
      <label htmlFor="org-community">Community<select id="org-community" name="community" defaultValue={community}><option value="">All communities</option>{linked.map(id => <option key={id} value={id}>{communityTitle(id)}</option>)}</select></label>
      <label htmlFor="org-type">Connection<select id="org-type" name="type" defaultValue={type}><option value="">All connections</option>{RELATIONSHIP_ORDER.map(t => <option key={t} value={t}>{t}</option>)}</select></label>
      <button className={styles.button} type="submit">Show organizations</button>
      {community || type || q ? <Link href={BASE}>Clear filters</Link> : null}
    </form>

    <CatResultStatus page={page} noun="organization" nouns="organizations" of={ORGANIZATIONS.length} empty="No organization matches these filters." />
    {page.items.length ? <CatList label="Organizations">
      {page.items.map(org => <CatRow key={org.slug}
        title={<Link href={organizationHref(org.slug)}>{org.name}</Link>}
        line={catOneLine(org.summary)}
        meta={[org.kind, org.relationshipTypes.join(", "), org.closed ? "Closed" : "", !hasDivisionRecord(org) ? "Record names the Department of Human Services" : ""].filter(Boolean).join(" · ")} />)}
    </CatList> : <p><Link href={BASE}>Show all organizations</Link>.</p>}
    <CatPager page={page} basePath={BASE} params={choices} label="Organization result pages" />

    <details className={styles.more}>
      <summary><h2 id="department-title">Also on record with the Department of Human Services ({DEPARTMENT_WIDE_GRANTS.length})</h2></summary>
      <p>These grants are recorded with the Department of Human Services, but the records do not name the Disability Services Division. They are listed so the record is complete.</p>
      <ul className="list-disc space-y-3 pl-6">{DEPARTMENT_WIDE_GRANTS.map(grant => <li key={grant.organizations}>
        <strong>{grant.organizations}</strong>. {grant.program}, {grant.years}{grant.amounts ? `, ${grant.amounts}` : ""}. {grant.focus}{" "}
        <a href={grant.record.url}>{grant.record.title}, {grant.record.date}</a>.
      </li>)}</ul>
    </details>

    <details className={styles.more}>
      <summary><h2>Where the records come from</h2></summary>
      <p>Most connections come from the Disability Services Division&apos;s 2023 report to the Legislature, the list of Innovation Grant awards, Department of Human Services news releases, and the Minnesota law that sets up the Waiver Reimagine advisory task force. Where a record names the Department of Human Services but not the Disability Services Division, the organization&apos;s page says so.</p>
    </details>
  </div>;
}
