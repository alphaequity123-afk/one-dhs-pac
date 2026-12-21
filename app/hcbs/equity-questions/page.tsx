import Link from "next/link";
import type { Metadata } from "next";
import { PageBand } from "@/components/page-band";
import { HcbsText, SourceList } from "@/components/hcbs-text";
import { HcbsWorksheet } from "@/components/hcbs-worksheet";
import { PrintButton } from "@/components/print-button";
import { EQUITY_QUESTIONS as E, HCBS_PAGES } from "@/lib/hcbs/pages";
import styles from "../hcbs.module.css";

const PAGE = HCBS_PAGES[2];
export const metadata: Metadata = { title: PAGE.title, description: PAGE.summary };

/**
 * Equity questions for a waiver or HCBS policy change (GAPS item 2). Prompts a team can choose to use, routed to the
 * depth of the DHS Equity Analysis Toolkit and the HCBS tool that fit the change. Content is in lib/hcbs/pages.ts.
 */
export default function EquityQuestions() {
  return <div className={`shell ${styles.page}`}>
    <p className="crumbs"><Link href="/">Home</Link> › <Link href="/hcbs">Home and community-based services</Link> › Equity questions</p>
    <PageBand title={PAGE.title} lead={E.lead} />
    {E.intro.map(text => <p key={text} className="reading"><HcbsText text={text} /></p>)}
    <p className={styles.noPrint}><PrintButton label="Print these questions" /></p>

    <section aria-labelledby="eq-kind" className={styles.section}>
      <h2 id="eq-kind">1. What kind of change is it?</h2>
      <p>Many teams start here, then pick the questions that fit.</p>
      <div className={styles.tableWrap} role="region" aria-labelledby="eq-kind" tabIndex={0}>
        <table className={styles.table}>
          <thead><tr><th scope="col">If the change is…</th><th scope="col">A good place to start</th><th scope="col">A tool that can help</th></tr></thead>
          <tbody>{E.kinds.map(kind => <tr key={kind.id}>
            <th scope="row">{kind.change}</th>
            <td>{kind.start}</td>
            <td>{kind.also.map((link, i) => <span key={link.href + link.label}>{i ? "; " : ""}<Link href={link.href}>{link.label}</Link></span>)}</td>
          </tr>)}</tbody>
        </table>
      </div>
      <p><HcbsText text={E.depthNote} /></p>
    </section>

    <section aria-labelledby="eq-every" className={styles.section}>
      <h2 id="eq-every">2. Questions for any HCBS change</h2>
      <div className={styles.questions}>{E.every.map(group => <details key={group.title}>
        <summary>{group.title}</summary>
        <ul className={styles.bullets}>{group.items.map(item => <li key={item}>{item}</li>)}</ul>
      </details>)}</div>
    </section>

    <section aria-labelledby="eq-specific" className={styles.section}>
      <h2 id="eq-specific">3. Questions for specific kinds of change</h2>
      <div className={styles.questions}>{E.specific.map(group => <details key={group.title}>
        <summary>{group.title}</summary>
        {group.facts.map(fact => <p key={fact} className={styles.fact}>{fact}</p>)}
        <ul className={styles.bullets}>{group.items.map(item => <li key={item}><HcbsText text={item} /></li>)}</ul>
      </details>)}</div>
    </section>

    <section aria-labelledby="eq-record" className={`${styles.section} ${styles.noPrint}`}>
      <h2 id="eq-record">4. A short note to share</h2>
      <p>{E.record.intro}</p>
      <HcbsWorksheet title={PAGE.title} fields={E.record.fields} classes={{ field: styles.field, actions: styles.actions, note: styles.note }} />
      <p className={styles.note}>{E.record.caution}</p>
    </section>

    <section aria-labelledby="eq-more" className={styles.section}>
      <h2 id="eq-more">Keep going</h2>
      <ul className={styles.bullets}>{E.keepGoing.map(link => <li key={link.href}><Link href={link.href}>{link.label}</Link>{link.note ? <span className={styles.note}> ({link.note})</span> : null}</li>)}</ul>
    </section>
    <details className={styles.sources}>
      <summary>Sources</summary>
      <SourceList sources={E.sources} className={styles.bullets} />
    </details>
  </div>;
}
