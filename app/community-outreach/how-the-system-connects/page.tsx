import { TeachingNote } from "@/components/teaching-note";
import type { Metadata } from "next";
import { PageLink as Link } from "@/components/community-outreach/page-link";
import { PageDownloads } from "@/components/community-outreach/page-downloads";
import { connectionRecordHref, glossaryRecordHref } from "@/lib/community-outreach/catalog";
import { getSystemConnections } from "@/lib/community-outreach/system-connections";
import styles from "../hub.module.css";

export const metadata: Metadata = {
  title: "How the system connects",
  description: "How the Department of Human Services, the Disability Services Division, other divisions, lead agencies and providers connect in Minnesota disability services.",
};

const Source = ({ source }: { source: { title: string; url: string; date?: string } }) =>
  <span className={styles.small}> Source: <a href={source.url}>{source.title}</a>{source.date ? `, ${source.date}` : ""}.</span>;

const Record = ({ href, name }: { href?: string; name: string }) =>
  href ? <span className={styles.small}> <Link href={href} aria-label={`Open ${name} in the library`}>Open in the library</Link>.</span> : null;

/**
 * Moved from the original One DSD app on 2026-12-21; every section is shown in full rather than one at a time. Static.
 * Each item also opens its library record. The case management working group is named neutrally (owner rule).
 */
export default function HowTheSystemConnectsPage() {
  const data = getSystemConnections();
  return <div className={styles.page}>
    <p className={styles.kicker}><Link href="/community-outreach">Community Outreach and Engagement</Link></p>
    <h1 className={styles.title}>How the system connects</h1>
    <p className={styles.lede}>Minnesota disability services are state-supervised and county-administered. The Department of Human Services sets policy and pays for services; the Disability Services Division leads the disability programs; lead agencies assess people and manage their services; and licensed providers deliver them. This page shows how those parts connect, with a source for each point.</p>
    <TeachingNote subject="partnership-with-counties-providers-and-other-agencies" compact />
    <PageDownloads path="/community-outreach/how-the-system-connects" title="How the system connects" noun="page" />
    <nav aria-label="On this page" className={styles.onThisPage}><a href="#structure">Inside the department</a><a href="#lead-agencies">Lead agencies</a><a href="#division-roles">The division and lead agencies</a><a href="#department-roles">The department and lead agencies</a><a href="#referrals">How people are referred</a><a href="#tribal">Tribal Nations</a><a href="#glossary">Plain-language glossary</a></nav>

    <section className={styles.section} id="structure" aria-labelledby="structure-title">
      <h2 id="structure-title">Inside the Department of Human Services</h2>
      <p>The administrations, divisions and offices that connect to disability services, and what each one does in that connection.</p>
      <ul className={styles.grid} style={{ listStyle: "none", padding: 0 }}>{data.structure.map(item => <li className={styles.card} key={item.name}>
        <h3>{item.name}</h3>
        <p className={styles.meta}>{item.kind}</p>
        <p>{item.whatItDoesForDisabilityServices}</p>
        <p><strong>Connection to the Disability Services Division:</strong> {item.connectionToDivision}</p>
        <Source source={item.source} /><Record href={connectionRecordHref("structure", item.name)} name={item.name} />
      </li>)}</ul>
    </section>

    <section className={styles.section} id="lead-agencies" aria-labelledby="lead-title">
      <h2 id="lead-title">What a lead agency is</h2>
      <ul className="list-disc space-y-3 pl-6">{data.leadAgencyTypes.map(item => <li key={item.type}>
        <strong>{item.type}.</strong> {item.description}{item.examples?.length ? ` Examples: ${item.examples.join("; ")}.` : ""}{item.programs?.length ? ` Programs: ${item.programs.join("; ")}.` : ""}<Source source={item.source} /><Record href={connectionRecordHref("lead-agencies", item.type)} name={`Lead agency type: ${item.type}`} />
      </li>)}</ul>
      <p><Link href="/community-outreach/county-agencies">See the agency for each county</Link> · <Link href="/community-outreach/providers">Providers and designated agencies</Link> · <Link href="/community-outreach/policies">Policies that shape disability services</Link></p>
    </section>

    <section className={styles.section} id="division-roles" aria-labelledby="division-title">
      <h2 id="division-title">What the Disability Services Division does with lead agencies</h2>
      <ul className="list-disc space-y-3 pl-6">{data.divisionRoles.map(item => <li key={item.role}>
        <strong>{item.role}.</strong> {item.description} <em>How lead agencies experience it:</em> {item.howLeadAgenciesExperienceIt}<Source source={item.source} />{item.alsoSee?.map(extra => <Source key={extra.url} source={extra} />)}<Record href={connectionRecordHref("division-roles", item.role)} name={item.role} />
      </li>)}</ul>
    </section>

    <section className={styles.section} id="department-roles" aria-labelledby="department-title">
      <h2 id="department-title">What the Department of Human Services does with lead agencies</h2>
      <ul className="list-disc space-y-3 pl-6">{data.departmentRoles.map(item => <li key={item.role}>
        <strong>{item.role}.</strong> {item.description}<Source source={item.source} /><Record href={connectionRecordHref("department-roles", item.role)} name={item.role} />
      </li>)}</ul>
      <p><Link href="/equity-review/working-group-plan">Plan a legislatively required working group</Link>: a case management working group’s charge turned into a month-by-month plan.</p>
    </section>

    <section className={styles.section} id="referrals" aria-labelledby="referrals-title">
      <h2 id="referrals-title">How people are referred</h2>
      <div role="region" aria-label="Referral paths" tabIndex={0} className={styles.tableWrap}>
        <table className={styles.table}>
          <thead><tr><th scope="col">From</th><th scope="col">To</th><th scope="col">When</th><th scope="col">Source</th></tr></thead>
          <tbody>{data.referralPaths.map((item, i) => {
            const record = connectionRecordHref("referrals", `${item.from} to ${item.to}`);
            return <tr key={i}><td>{item.from}</td><td>{item.to}</td><td>{item.when}{record ? <> <Link href={record} className={styles.small} aria-label={`Open the referral from ${item.from} to ${item.to} in the library`}>Open in the library</Link></> : null}</td><td><a href={item.source.url}>{item.source.title}</a></td></tr>;
          })}</tbody>
        </table>
      </div>
    </section>

    <section className={styles.section} id="tribal" aria-labelledby="tribal-title">
      <h2 id="tribal-title">Tribal Nations</h2>
      {data.tribalNations.lines.map(line => <p key={line}>{line}</p>)}
      <p className={styles.note}>{data.tribalNations.note} <Link href="/learn/tribal-referral">Native American and Tribal-specific guidance</Link>.</p>
      {data.tribalNations.source ? <Source source={data.tribalNations.source} /> : null}
    </section>

    <section className={styles.section} id="glossary" aria-labelledby="glossary-title">
      <h2 id="glossary-title">Plain-language glossary</h2>
      <dl>{data.glossary.map(item => <div key={item.term} style={{ marginBottom: ".5rem" }}><dt><strong>{item.term}</strong></dt><dd>{item.plain}</dd></div>)}</dl>
      <p className={styles.small}>Organizational structures change; confirm current names with the department.{glossaryRecordHref() ? <> <Link href={glossaryRecordHref()!}>Open the glossary in the library</Link>.</> : null}</p>
    </section>
  </div>;
}
