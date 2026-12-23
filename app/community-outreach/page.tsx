import type { Metadata } from "next";
import { PageLink as Link } from "@/components/community-outreach/page-link";
import { PageDownloads } from "@/components/community-outreach/page-downloads";
import { ORGANIZATIONS } from "@/lib/community-outreach/organizations";
import { HUB_COPY, OUTREACH_TASKS, STEP_COPY, outreachSteps } from "@/lib/community-outreach/outreach";
import { LinkDetail } from "@/components/link-detail";
import styles from "./hub.module.css";

export const metadata: Metadata = {
  title: "Community Outreach and Engagement",
  description: "Prepare to work with Minnesota communities, find organizations connected with the Disability Services Division, and involve people in decisions.",
};

/**
 * Community Outreach and Engagement, moved from the original One DSD app on 2026-12-21 (step 8 of
 * docs/ONE-CODEBASE-PLAN.md). Serves both sites, as the original did. Static: the page has no per-request content.
 */
export default function CommunityOutreachPage() {
  const steps = outreachSteps(ORGANIZATIONS.length);
  return <div className={styles.page}>
    <header>
      <p className={styles.kicker}>{HUB_COPY.kicker}</p>
      <h1 className={styles.title}>{HUB_COPY.title}</h1>
      <p className={styles.lede}>{HUB_COPY.lede}</p>
      <PageDownloads path="/community-outreach" title="Community Outreach and Engagement" noun="page" />
    </header>

    <section className={styles.section} aria-labelledby="tasks-title">
      <h2 id="tasks-title">{HUB_COPY.tasksTitle}</h2>
      <ul className={styles.topics}>
        {OUTREACH_TASKS.map(task => <LinkDetail key={task.href} href={task.href} about={task.title} detail={task.body}><strong>{task.title}</strong></LinkDetail>)}
      </ul>
    </section>

    <details className={`${styles.section} ${styles.more}`}>
      <summary id="cycle-title">{HUB_COPY.cycleTitle}</summary>
      <p>{HUB_COPY.cycleIntro}</p>
      <ol className={styles.cycle}>
        {steps.map(step => <li className={styles.step} key={step.key}><div>
          <h3>{STEP_COPY[step.key].title}</h3>
          <p>{STEP_COPY[step.key].body}</p>
          <p className={styles.capability}>{step.capability}</p>
          <ul className={styles.links}>{step.links.map(link => <li key={link.href}><Link href={link.href}>{link.label}</Link></li>)}</ul>
        </div></li>)}
      </ol>
    </details>

    <details className={`${styles.section} ${styles.more}`}>
      <summary id="care-title">Before you use the figures and the directory</summary>
      <p className={styles.note}>{HUB_COPY.numbersNote}</p>
      <p>{HUB_COPY.tribalNote} <Link href="/learn/tribal-referral">Native American and Tribal-specific guidance</Link>.</p>
    </details>
  </div>;
}
