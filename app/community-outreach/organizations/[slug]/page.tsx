import type { Metadata } from "next";
import { PageLink as Link } from "@/components/community-outreach/page-link";
import { notFound } from "next/navigation";
import { PageDownloads } from "@/components/community-outreach/page-downloads";
import { PrintPageButton } from "@/components/community-outreach/print-page-button";
import { organizationRecordHref } from "@/lib/community-outreach/catalog";
import { communityHref, communityTitle } from "@/lib/community-outreach/communities";
import { ORGANIZATIONS, getOrganization, organizationHref, relationshipLine } from "@/lib/community-outreach/organizations";
import styles from "../../hub.module.css";

export const dynamicParams = false;

export function generateStaticParams() {
  return ORGANIZATIONS.map(org => ({ slug: org.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const org = getOrganization((await params).slug);
  return org ? { title: `${org.name} (Community Outreach and Engagement)`, description: org.summary } : { title: "Organization" };
}

/** One organization's page, moved from the original One DSD app on 2026-12-21. Built ahead for each of the 42. */
export default async function OrganizationPage({ params }: { params: Promise<{ slug: string }> }) {
  const org = getOrganization((await params).slug);
  if (!org) notFound();
  const communities = org.communities.filter(id => communityTitle(id));
  const record = organizationRecordHref(org.slug);
  const contact = [
    org.contact.website ? <a key="w" href={org.contact.website}>{org.contact.website}</a> : null,
    org.contact.phone ? <span key="p">{org.contact.phone}</span> : null,
    org.contact.email ? <a key="e" href={`mailto:${org.contact.email}`}>{org.contact.email}</a> : null,
  ].filter(Boolean);
  return <article className={styles.page}>
    <p className={`${styles.kicker} ${styles.noPrint}`}><Link href="/community-outreach">Community Outreach and Engagement</Link> · <Link href="/community-outreach/organizations">Organizations</Link></p>
    <p className={styles.kicker}>{org.kind}</p>
    <h1 className={styles.title}>{org.name}</h1>
    {org.alsoKnownAs ? <p className={styles.meta}>Also known as {org.alsoKnownAs}</p> : null}
    <div>{org.relationshipTypes.map(t => <span className={styles.chip} key={t}>{t}</span>)}</div>
    {org.closed ? <p className={styles.note}>This organization has closed, according to its own website. It is listed for the record of its work with the Disability Services Division, not as a place to refer people.</p> : null}
    <p className={styles.lede}>{org.summary}</p>
    <PageDownloads path={organizationHref(org.slug)} title={org.name} noun="organization page" />

    <div className="mt-8 space-y-8" style={{ maxWidth: "46rem" }}>
      <section><h2 className="text-lg font-bold">Who it serves</h2><p>{org.whoItServes || "Not confirmed in the public records."}</p></section>
      <section><h2 className="text-lg font-bold">What it does</h2>{org.services.length ? <ul className="list-disc pl-6">{org.services.map(s => <li key={s}>{s}</li>)}</ul> : <p>Not confirmed in the public records.</p>}</section>
    </div>

    <section className={styles.section}>
      <h2>When staff might connect</h2>
      <p>{org.whyItMattersForStaff}</p>
      {communities.length ? <p>Community pages: {communities.map((id, i) => <span key={id}>{i ? ", " : ""}<Link href={communityHref(id)}>{communityTitle(id)}</Link></span>)}</p> : null}
      <p className={styles.noPrint}><Link href="/community-outreach/plan">Plan an engagement before you reach out</Link></p>
    </section>

    <section className={styles.section}>
      <h2>Contact</h2>
      <p>{contact.length ? contact.map((item, i) => <span key={i}>{i ? " · " : ""}{item}</span>) : "No general contact details were found in public sources."}</p>
    </section>

    <section className={styles.section}>
      <h2>More about this organization</h2>
      <details className={styles.more}>
        <summary>Where it works</summary>
        <p>{org.whereItWorks || "Not confirmed in the public records."}</p>
      </details>

      <details className={styles.more}>
        <summary>Work with the Disability Services Division and the Department of Human Services</summary>
        {org.withTheDivision.map((rel, i) => <div className={styles.rel} key={i}>
          <strong>{relationshipLine(rel)}</strong>
          {rel.departmentWide ? <p className={styles.small}>This record names the Department of Human Services, not the Disability Services Division.</p> : null}
          <p style={{ margin: 0 }}>{rel.what}</p>
        </div>)}
      </details>

      <details className={styles.more}>
        <summary>Public records</summary>
        <ul className="list-disc pl-6">{org.records.map(r => <li key={r.url}>{r.title}{r.date ? `, ${r.date}` : ""}. <a href={r.url} className="break-all">{r.url.replace(/^https:\/\/(www\.)?/, "").slice(0, 70)}</a></li>)}</ul>
        {org.uncertainties.filter(Boolean).length ? <><h3 className="mt-4 font-bold">Not confirmed</h3><ul className="list-disc pl-6">{org.uncertainties.filter(Boolean).map(u => <li key={u}>{u}</li>)}</ul></> : null}
        <p className={styles.small}>Confirm current details with the organization before relying on them.</p>
      </details>
    </section>
    <p className={styles.noPrint}>{record ? <><Link href={record}>Open this organization in the library</Link> · </> : null}<PrintPageButton /></p>
  </article>;
}
