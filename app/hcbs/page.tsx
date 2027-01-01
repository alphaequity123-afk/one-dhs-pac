import { SituationLink } from "@/components/action-view";
import { hcbsConnections, seeCase } from "@/lib/olmstead/connections";
import { TeachingNote } from "@/components/teaching-note";
import Link from "next/link";
import type { Metadata } from "next";
import { PageBand } from "@/components/page-band";
import { HcbsText } from "@/components/hcbs-text";
import { FRONT_DOOR, HCBS_PAGES } from "@/lib/hcbs/pages";
import styles from "./hcbs.module.css";

const PAGE = HCBS_PAGES[0];
export const metadata: Metadata = { title: PAGE.title, description: PAGE.summary };

/**
 * The front door for home and community-based services (GAPS item 1, December 21, 2026). It starts light: the tasks
 * first, each opening to the resources already in the application. Content lives in lib/hcbs/pages.ts.
 */
export default function HcbsFrontDoor() {
  return <div className={`shell ${styles.page}`}>
    <p className="crumbs"><Link href="/">Home</Link> › <Link href="/work">Your work</Link> › {PAGE.title}</p>
    <PageBand title={PAGE.title} lead={FRONT_DOOR.lead}>{FRONT_DOOR.more.map(text => <p key={text} className="reading">{text}</p>)}</PageBand>
    <TeachingNote subject="hcbs" />
    <section className={styles.section} id="olmstead" aria-labelledby="choice-title"><h2 id="choice-title">What changed for the person?</h2><SituationLink id="start"/><p>A support plan can meet every documentation standard while a person still misses the activity they chose. <Link href="/olmstead">Explore Minnesota’s Olmstead Plan</Link> or <Link href="/dsd-operations">see how disability services fit together</Link>.</p></section>
    <section aria-labelledby="hcbs-tasks" className={styles.section}>
      <h2 id="hcbs-tasks">What are you working on?</h2>
      <p className={styles.note}>Open a task to see where to start.</p>
      <div className={styles.tasks}>
        {FRONT_DOOR.tasks.map(task => <details key={task.id} id={task.id} className={styles.task}>
          <summary>{task.title}</summary>
          <div className={styles.taskBody}>
            <p>{task.intro}</p>
            {hcbsConnections[task.id] && <p>In practice · <Link href={seeCase(hcbsConnections[task.id][0])}>{hcbsConnections[task.id][1]}</Link></p>}
            <ul className={styles.links}>{task.links.map(link => <li key={link.href}><Link href={link.href}>{link.label}</Link>{link.note ? <span className={styles.note}> ({link.note})</span> : null}</li>)}</ul>
          </div>
        </details>)}
      </div>
    </section>
    <section aria-labelledby="hcbs-keep" className={styles.section}>
      <h2 id="hcbs-keep">Keep going</h2>
      {FRONT_DOOR.keepGoing.map(text => <p key={text} className="reading"><HcbsText text={text} /></p>)}
    </section>
    <details className={styles.sources}>
      <summary>Sources</summary>
      <ul className={styles.bullets}>{FRONT_DOOR.sources.map(source => <li key={source.url}><a href={source.url}>{source.title}</a></li>)}</ul>
    </details>
  </div>;
}
