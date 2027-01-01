import { TeachingNote } from "@/components/teaching-note";
import Link from "next/link";
import type { Metadata } from "next";
import { PageBand } from "@/components/page-band";
import { HcbsText, SourceList } from "@/components/hcbs-text";
import { HCBS_PAGES, WAIVER_REIMAGINE as W } from "@/lib/hcbs/pages";
import styles from "../hcbs.module.css";

const PAGE = HCBS_PAGES[1];
export const metadata: Metadata = { title: PAGE.title, description: PAGE.summary };

/** Waiver Reimagine, explained for staff (GAPS item 4). Each fact carries its source number; content is in lib/hcbs/pages.ts. */
export default function WaiverReimagine() {
  return <div className={`shell ${styles.page}`}>
    <p className="crumbs"><Link href="/">Home</Link> › <Link href="/hcbs">Home and community-based services</Link> › Waiver Reimagine</p>
    <PageBand title={PAGE.title} lead={W.lead} />
    <TeachingNote subject="hcbs" compact context="How a waiver can affect everyday life" />
    <p className={styles.lede}>{W.intro}</p>
    <section aria-labelledby="wr-change" className={styles.section}>
      <h2 id="wr-change">What is meant to change</h2>
      <p>{W.changes.intro}</p>
      <ul className={styles.bullets}>{W.changes.items.map(item => <li key={item}><HcbsText text={item} /></li>)}</ul>
      <p><HcbsText text={W.changes.after} /></p>
    </section>
    <section aria-labelledby="wr-status" className={styles.section}>
      <h2 id="wr-status">Where the work stands</h2>
      <ul className={styles.bullets}>{W.status.items.map(item => <li key={item}><HcbsText text={item} /></li>)}</ul>
      <p><HcbsText text={W.status.after} /></p>
    </section>
    <section aria-labelledby="wr-why" className={styles.section}>
      <h2 id="wr-why">Why this is an equity question</h2>
      <p>{W.why.intro}</p>
      <ul className={styles.bullets}>{W.why.items.map(item => <li key={item}><HcbsText text={item} /></li>)}</ul>
      <p>{W.why.goal}</p>
      <p>{W.why.reflection}</p>
    </section>
    <section aria-labelledby="wr-questions" className={styles.section}>
      <h2 id="wr-questions">Questions to keep in view</h2>
      <p>{W.questions.intro}</p>
      <div className={styles.questions}>{W.questions.groups.map(group => <details key={group.title}>
        <summary>{group.title}</summary>
        <ul className={styles.bullets}>{group.items.map(item => <li key={item}>{item}</li>)}</ul>
      </details>)}</div>
    </section>
    <section aria-labelledby="wr-next" className={styles.section}>
      <h2 id="wr-next">What you can do now</h2>
      <ul className={styles.bullets}>{W.next.map(item => <li key={item}><HcbsText text={item} /></li>)}</ul>
    </section>
    <section aria-labelledby="wr-sources" className={styles.sources}>
      <h2 id="wr-sources">Sources</h2>
      <p className={styles.note}>The numbers in the text refer to this list. DHS statements are described as of the dates they were published.</p>
      <SourceList sources={W.sources} numbered className={styles.bullets} />
    </section>
  </div>;
}
