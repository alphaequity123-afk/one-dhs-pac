import type { Metadata } from "next";
import { PageLink as Link } from "@/components/community-outreach/page-link";
import { PageDownloads } from "@/components/community-outreach/page-downloads";
import { providerRecordHref } from "@/lib/community-outreach/catalog";
import { getCountyAgencies } from "@/lib/community-outreach/county-agencies";
import { catParam } from "@/lib/community-outreach/paging";
import { ORGANIZATIONS, organizationHref } from "@/lib/community-outreach/organizations";
import { getOfficialProviders } from "@/lib/community-outreach/providers";
import styles from "../hub.module.css";

export const metadata: Metadata = {
  title: "Providers and designated agencies",
  description: "Centers for Independent Living, Area Agencies on Aging, contracted health plans, Disability Hub MN, licensed providers and other state-designated agencies, by county.",
};

/**
 * Moved from the original One DSD app on 2026-12-21. Each entry also opens its library record. Rendered per request
 * because the county choice is in the address.
 */
export default async function ProvidersPage({ searchParams }: { searchParams: Promise<{ county?: string | string[] }> }) {
  const counties = getCountyAgencies().counties.map(c => c.county);
  const chosen = catParam((await searchParams).county);
  const county = counties.includes(chosen) ? chosen : "";
  const data = getOfficialProviders();
  const matches = (entryCounties: string[]) => !county || entryCounties.includes("Statewide") || entryCounties.includes(county);
  const licensed = data.licensedProviderCounts;
  const orgSlug = (name?: string) => name ? ORGANIZATIONS.find(org => org.name === name)?.slug : undefined;
  return <div className={styles.page}>
    <p className={styles.kicker}><Link href="/community-outreach">Community Outreach and Engagement</Link></p>
    <h1 className={styles.title}>Providers and designated agencies</h1>
    <p className={styles.lede}>Organizations that the State of Minnesota designates, contracts, licenses or certifies to serve people with disabilities, and which counties each one serves. Each entry names the public record of its designation.</p>
    <PageDownloads path="/community-outreach/providers" title="Providers and designated agencies" noun="provider directory" />
    <p className={styles.note}>Designation is a matter of public record; it is not a judgment of quality, and it is not a referral. Confirm current details with the organization.</p>
    <p>{data.tribalNote} <Link href="/learn/tribal-referral">Native American and Tribal-specific guidance</Link>.</p>

    <form method="get" action="/community-outreach/providers" className={styles.filters} aria-label="Choose a county">
      <label htmlFor="provider-county">County<select id="provider-county" name="county" defaultValue={county}><option value="">All counties</option>{counties.map(name => <option key={name} value={name}>{name}</option>)}</select></label>
      <button className={styles.button} type="submit">Show</button>
      {county ? <Link href="/community-outreach/providers">Show all counties</Link> : null}
    </form>

    <nav aria-label="On this page" className={styles.onThisPage}>{data.categories.map(category => <a key={category.id} href={`#cat-${category.id}`}>{category.title}</a>)}<a href="#licensed-title">Finding licensed providers</a></nav>

    {data.categories.map(category => {
      const entries = category.entries.filter(entry => matches(entry.counties));
      return <section className={styles.section} key={category.id} id={`cat-${category.id}`} aria-labelledby={`cat-${category.id}-title`}>
        <h2 id={`cat-${category.id}-title`}>{category.title}</h2>
        <p>{category.intro}</p>
        {category.id === "licensed-providers" ? <p className={styles.small}>{data.licensedProviderCountsNote}</p> : null}
        <p className={styles.small}>Designated by: {category.designatedBy}</p>
        {entries.length ? <ul className={styles.grid} style={{ listStyle: "none", padding: 0 }}>{entries.map(entry => {
          const slug = orgSlug(entry.organizationsName);
          const record = providerRecordHref(category.id, entry.name);
          return <li className={styles.card} key={entry.name}>
            <h3>{entry.website ? <a href={entry.website}>{entry.name}</a> : entry.name}</h3>
            {entry.alsoKnownAs?.length ? <p className={styles.meta}>Also known as {entry.alsoKnownAs.join(", ")}</p> : null}
            <p>{entry.what}</p>
            <p className={styles.small}>Counties: {entry.counties.length ? (entry.counties.length > 20 && !county ? `${entry.counties.length} counties` : entry.counties.join(", ")) : "No published county list"}</p>
            {entry.programCounties && county ? <p className={styles.small}>In {county}: {[entry.programCounties.specialNeedsBasicCare.includes(county) ? "Special Needs BasicCare" : "", entry.programCounties.seniorHealthOptions.includes(county) ? "Minnesota Senior Health Options or Senior Care Plus" : ""].filter(Boolean).join("; ") || "not offered"}</p> : null}
            {slug ? <p className={styles.small}><Link href={organizationHref(slug)}>Its record with the Disability Services Division</Link></p> : null}
            {entry.phone ? <p className={styles.small}>Phone: <a href={`tel:${entry.phone.replace(/[^0-9]/g, "")}`}>{entry.phone}</a></p> : null}
            <p className={styles.small}>Record: <a href={entry.source.url}>{entry.source.title}</a>{entry.source.date ? `, ${entry.source.date}` : ""}</p>
            {record ? <p className={styles.small}><Link href={record}>Open {entry.name} in the library</Link></p> : null}
          </li>;
        })}</ul> : <p>None listed for {county}.</p>}
      </section>;
    })}

    <section className={styles.section} aria-labelledby="licensed-title">
      <h2 id="licensed-title">Finding licensed providers</h2>
      <p>Providers of home and community-based services are licensed under Minnesota Statutes chapter 245D by the Department of Human Services. There are too many to list here; use the official lookups below to find current licensed providers by county and service.</p>
      {licensed ? <>
        <p>Active licenses by county, from <a href={licensed.source.url}>{licensed.source.title}</a>{licensed.date ? ` (${licensed.date})` : ""}:</p>
        <div role="region" aria-label="Licensed providers by county" tabIndex={0} className={styles.tableWrap}>
          <table className={styles.table}><thead><tr><th scope="col">County</th><th scope="col">Active licenses</th></tr></thead>
            <tbody>{Object.entries(licensed.byCounty).filter(([name]) => !county || name === county).sort(([a], [b]) => a.localeCompare(b)).map(([name, count]) => <tr key={name}><th scope="row">{name}</th><td>{count.toLocaleString("en-US")}</td></tr>)}</tbody></table>
        </div>
      </> : null}
      <h3 className="mt-4 font-bold">Official lookups</h3>
      <ul className="list-disc pl-6">{data.lookups.map(lookup => <li key={lookup.url}><a href={lookup.url}>{lookup.name}</a>: {lookup.what}</li>)}</ul>
    </section>

    <p><Link href="/community-outreach/how-the-system-connects">How the system connects</Link> · <Link href="/community-outreach/county-agencies">County agencies</Link> · <Link href="/community-outreach/county-map">Minnesota county map</Link></p>
  </div>;
}
