import { TeachingNote } from "@/components/teaching-note";
import { pageSubjects } from "@/lib/learning/page-subjects";
import Link from "next/link";
import { PageBand } from "@/components/page-band";
import { WhereThisFits } from "@/components/where-this-fits";
import { linksFor, type WaysInPage } from "@/lib/program/ways-in";
import { currentUnit } from "@/lib/unit";
import styles from "./ways-in-page.module.css";

/**
 * A front door that gathers existing resources for one goal (lib/program/ways-in.ts): a short welcome, a way in for
 * staff and a way in for anyone who leads, each opening to a few closed groups so the page starts light.
 */
export function WaysInPageView({ page }: { page: WaysInPage }) {
  const unit = currentUnit().id;
  return <div className={`shell ${styles.page}`}>
    <p className="crumbs"><Link href="/">Home</Link> › <Link href={page.crumb[1]}>{page.crumb[0]}</Link> › {page.title}</p>
    <PageBand title={page.title} lead={page.lead} />
    <TeachingNote subject={pageSubjects[page.path]}/>
    <section className={styles.welcome} aria-label="About this page">
      {page.intro.map(text => <p key={text} className="reading">{text}</p>)}
      <p className={styles.authority}>{page.authority}</p>
    </section>
    <nav className={styles.contents} aria-label="Ways in">
      <ul>{page.ways.map(way => <li key={way.id}><a href={`#${way.id}`}>{way.audience}</a></li>)}</ul>
    </nav>
    <div className={styles.ways}>
      {page.ways.map(way => <section key={way.id} id={way.id} className={styles.way} aria-labelledby={`${way.id}-title`}>
        <p className={styles.audience}>{way.audience}</p>
        <h2 id={`${way.id}-title`}>{way.title}</h2>
        <p>{way.intro}</p>
        <div className={styles.groups}>
          {way.groups.map(group => <details key={group.id} id={group.id} className={styles.group}>
            <summary>{group.title}</summary>
            <div className={styles.groupBody}>
              <p>{group.intro}</p>
              <ul className={styles.links}>{linksFor(group, unit).map(link => <li key={link.href}>
                <span className={styles.kind}>{link.kind}</span>
                <Link href={link.href}>{link.title}</Link>
                <span className={styles.note}>{link.note}</span>
              </li>)}</ul>
            </div>
          </details>)}
        </div>
      </section>)}
    </div>
    <WhereThisFits place={page.fit} />
  </div>;
}
