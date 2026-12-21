import type { Metadata } from "next";
import { PageLink as Link } from "@/components/community-outreach/page-link";
import { MediaFailure } from "@/components/media-failure";
import { EngagementPlan } from "@/components/community-outreach/engagement-plan";
import { PageDownloads } from "@/components/community-outreach/page-downloads";
import { OutreachPractice } from "@/components/community-outreach/practice";
import { BEFORE_YOU_REACH_OUT, OUTREACH_PRACTICE } from "@/lib/community-outreach/outreach";
import styles from "../hub.module.css";

export const metadata: Metadata = {
  title: "Plan an engagement",
  description: "Questions to answer before you reach out to a community, and a fill-in engagement and report-back plan you can print or copy.",
};

/** The practice clip keeps the address the original application serves until the media move (plan step 3). */
const CLIP = {
  title: "Close the loop with participants",
  source: "/videos/practice/community-follow-up.mp4",
  poster: "/videos/practice/community-follow-up.jpg",
  description: "A staff member returns to the people who gave input and shows them a written update. In this example, the team added a phone option after hearing from participants. The team is still deciding what hours to offer. The staff member points to the calendar and says when people will hear back: next Friday.",
  prompt: "What changed, what is still open, and when will people hear back?",
};

/** Moved from the original One DSD app on 2026-12-21. Static; the plan itself is filled in in the browser. */
export default function PlanPage() {
  return <div className={styles.page} style={{ maxWidth: "52rem" }}>
    <p className={`${styles.kicker} ${styles.noPrint}`}><Link href="/community-outreach">Community Outreach and Engagement</Link></p>
    <h1 className={styles.title}>Plan an engagement</h1>
    <p className={styles.lede}>Prepare for a conversation and draft an engagement and report-back plan.</p>
    <p className={styles.note}>Your plan stays on this page until you print it or copy it.</p>
    <PageDownloads path="/community-outreach/plan" title="Plan an engagement" noun="blank plan" />

    <details className={`${styles.more} ${styles.noPrint}`}>
      <summary>Before you reach out</summary>
      <div>
        {BEFORE_YOU_REACH_OUT.map(group => <div key={group.title}>
          <h2 className="text-lg font-bold">{group.title}</h2>
          <ul className="list-disc pl-6">{group.items.map(item => <li key={item}>{item}</li>)}</ul>
        </div>)}
        <ul className="list-disc pl-6" style={{ marginTop: "1rem" }}>
          <li><Link href="/minnesota-communities">Minnesota Communities</Link></li>
          <li><Link href="/community-outreach/organizations">Organization directory</Link></li>
          <li><Link href="/learn/community-connections">Community engagement: from input to action</Link></li>
          <li><Link href="/learn/equity-toolkit">Equity Analysis Toolkit</Link></li>
          <li><Link href="/equity-review/analyze">Analyze a document</Link></li>
        </ul>
      </div>
    </details>

    <details className={`${styles.more} ${styles.video} ${styles.noPrint}`}>
      <summary aria-label={`Watch: ${CLIP.title}`}>Watch</summary>
      <p id="practice-video-help">This clip has no audio. Read the description below for the actions and example wording.</p>
      <MediaFailure message="This clip could not be loaded. Its description is below.">
        <video aria-label={CLIP.title} aria-describedby="practice-video-help" controls playsInline preload="none" poster={CLIP.poster}>
          <source src={CLIP.source} type="video/mp4" />
          <a href={CLIP.source}>Open the video</a>
        </video>
      </MediaFailure>
      <details className={styles.more}>
        <summary>Read the video description</summary>
        <p>{CLIP.description}</p>
        <p>{CLIP.prompt}</p>
      </details>
    </details>

    <details id="practice-title" className={`${styles.more} ${styles.noPrint}`}>
      <summary>Practice before you plan</summary>
      <p>Think through each situation, then compare your thinking with the reasoning.</p>
      {OUTREACH_PRACTICE.map(item => <OutreachPractice key={item.question} {...item} />)}
    </details>

    <section className={styles.section} aria-labelledby="plan-title">
      <h2 id="plan-title">Your plan</h2>
      <EngagementPlan />
    </section>
  </div>;
}
