import { TeachingNote } from "@/components/teaching-note";
import type { Metadata } from "next";
import Link from "next/link";
import { ClasWorksheet } from "@/components/planning/clas-worksheet";
import { ResourceDownloads } from "@/components/resource-downloads";
import { CLAS_DECISION_QUESTIONS, CLAS_RESOURCE, CLAS_SOURCE } from "@/lib/planning/clas";
import styles from "@/components/planning/planning.module.css";

export const metadata: Metadata = {
  title: "Cultural and language access planning",
  description: "Connect the National Culturally and Linguistically Appropriate Services Standards with a service question, proposed actions and the reviews needed before a change.",
};

/**
 * Moved from the original One DSD application at step 11 of docs/ONE-CODEBASE-PLAN.md; serves both sites. The page
 * is static: the worksheet's notes stay in the browser, kept only when the person chooses to keep a draft.
 */
export default function ClasPlanningPage() {
  return <article className="shell">
    <p className="crumbs"><Link href="/practice">Practice</Link> › Cultural and language access planning</p>
    <h1>Cultural and language access planning</h1>
    <p className="reading">Connect the National Culturally and Linguistically Appropriate Services Standards with a service question, proposed actions and the reviews needed before a change.</p>
    <p><Link href="/access-and-support#language">Find interpreter, translation and accessibility help</Link></p>
    <TeachingNote subject="clas" />
    <nav aria-labelledby="on-this-page" className={styles.actions}><span id="on-this-page" className={styles.navLabel}>On this page</span><a href="#standards-reference">Use the standards</a><a href="#clas-notes-title">Prepare working notes</a><a href="#related-planning">Related planning resources</a></nav>
    <div className={styles.tool}>
      <section id="standards-reference" aria-labelledby="standards-heading">
        <h2 id="standards-heading">Use the standards with your service</h2>
        <p>CLAS means culturally and linguistically appropriate services. Use the standards as a reference for examining communication, workforce preparation, community participation and service improvement. Confirm which standards are relevant to your work and which separate legal, policy or contract requirements apply; this worksheet does not make every standard binding for every service.</p>
        <p><a href={CLAS_SOURCE.href}>{CLAS_SOURCE.title}</a> · <a href="/resources/ja-language-cultural-access-planning">Language and cultural access planning aid</a></p>
      </section>
      <p><a href="/learn/clas">Explore CLAS courses, checklists and related learning</a></p>
      <section aria-labelledby="engagement-source-heading">
        <h2 id="engagement-source-heading">CLAS implementation resource</h2>
        <p>Use the original resources alongside your working notes. Each overview explains when to use the resource and links to its PDF.</p>
        <ul className={styles.resources}><li>
          <h3><a href={CLAS_RESOURCE.href}>{CLAS_RESOURCE.title}</a></h3>
          <p>{CLAS_RESOURCE.summary}</p>
          <p><a href={CLAS_RESOURCE.pdf}>Open original PDF</a></p>
        </li></ul>
        <p><a href="/learn/engagement-resources">See how all four resources work together</a></p>
      </section>
      <section className={styles.boxed} aria-labelledby="clas-questions-title">
        <h2 id="clas-questions-title">{CLAS_DECISION_QUESTIONS.title}</h2>
        <dl className={styles.questions}>{CLAS_DECISION_QUESTIONS.moments.map(moment => <div key={moment.when}><dt>{moment.when}</dt><dd>{moment.question}</dd></div>)}</dl>
        <p className="meta">{CLAS_DECISION_QUESTIONS.note}</p>
      </section>
      <ClasWorksheet />
      <section id="related-planning" aria-labelledby="related-planning-title">
        <h2 id="related-planning-title">Continue your planning</h2>
        <nav aria-label="Related planning resources"><ul>
          <li><Link href="/learn/equity-toolkit/resources">Equity Analysis Toolkit</Link></li>
          <li><a href="/learn/cultural-intelligence">Explore cultural context for your planning</a></li>
          <li><Link href="/practice/measurement">Plan how to learn from results</Link></li>
          <li><a href="/support/right-person">Find the person or area responsible</a></li>
        </ul></nav>
      </section>
    </div>
    <ResourceDownloads slug="cultural-and-language-access-planning" title="Cultural and language access planning" noun="page" download="/api/downloads/page?path=%2Fpractice%2Fclas" share="/practice/clas" />
  </article>;
}
