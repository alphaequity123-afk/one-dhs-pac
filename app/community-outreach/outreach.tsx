import { PageLink as Link } from "@/components/community-outreach/page-link";
import { PageDownloads } from "@/components/community-outreach/page-downloads";
import { ORGANIZATIONS } from "@/lib/community-outreach/organizations";
import { HUB_COPY, OUTREACH_TASKS, STEP_COPY, outreachSteps, BEFORE_YOU_REACH_OUT, OUTREACH_PRACTICE } from "@/lib/community-outreach/outreach";
import styles from "./hub.module.css";
import { TeachingNote } from "@/components/teaching-note";
import { EngagementPlan } from "@/components/community-outreach/engagement-plan";
import { OutreachPractice } from "@/components/community-outreach/practice";
import { ResourceDownloads } from "@/components/resource-downloads";

function PlanningResources() {
  return <div data-no-copy="">
    <details className={`${styles.more} ${styles.noPrint}`}>
      <summary>Before you reach out</summary>
      <TeachingNote compact subject="community-engagement-and-designing-with-people" />
      <div>
        {BEFORE_YOU_REACH_OUT.map(group => <div key={group.title}>
          <h3>{group.title}</h3>
          <ul className="list-disc pl-6">{group.items.map(item => <li key={item}>{item}</li>)}</ul>
        </div>)}
        <ul className="list-disc pl-6" style={{ marginTop: "1rem" }}>
          <li><Link href="/minnesota-communities">Minnesota Communities</Link></li>
          <li><Link href="/community-outreach/organizations">Organization directory</Link></li>
          <li><Link href="/learn/community-connections">Community engagement: from input to action</Link></li>
          <li><Link href="/learn/equity-toolkit/resources">Equity Analysis Toolkit</Link></li>
          <li><Link href="/equity-review/analyze">Analyze a document</Link></li>
        </ul>
      </div>
    </details>

    <details id="practice-title" className={`${styles.more} ${styles.noPrint}`}>
      <summary>Practice before you plan</summary>
      <p>Think through each situation, then compare your thinking with the reasoning.</p>
      <OutreachPractice question="The only pickup leaves before the event ends. A parent requests a later ride, but the note says “Mom refused.” If the invitation goes only to people who took the ride, who gets left out?"
        response="The family asked for a different time. Follow up on that request now. For the meeting, invite people who couldn’t use the first offer as well as those who could. Ask riders to choose a later pickup to test. Then check who could stay to the end and still get home." />
      {OUTREACH_PRACTICE.map(item => <OutreachPractice key={item.question} {...item} />)}
    </details>

    <details>
      <summary>Meeting examples and guidance</summary>
      <h3>Try an invitation</h3>
      <p>“Could you help decide which evening pickup time to try? The route is set, and the time can change. Join the discussion on [date] at [place] or send a suggestion privately to [contact]. Please let [contact] know what would make it easier to take part.”</p>
      <p>Confirm languages, access, transportation, compensation and timing before making an offer. Tell people who can see the notes and how to correct them.</p>
      <h3>Listen for assumptions</h3>
      <p>“Nobody objected” can hide a scheduling problem. Who couldn’t come at nine? Offer a second time and a way to respond privately. Ask people what they meant before describing a request as a refusal.</p>
      <h3>Share the outcome</h3>
      <p>“You asked for a later ride. Riders chose the 7:15 pickup for a two-week trial. The route stays the same because the contract fixes it. On [date], the coordinator will share how many people could finish their visit and get home. You can correct this summary privately through [contact].”</p>
      <h3>When a decision is still open</h3>
      <p>Participants asked for two ways to join. The team added a phone option and is still considering evening hours. What do participants need to hear today?</p>
      <p>“You can now join by phone. The team will review evening hours on Thursday. I’ll send an update on Friday, even if the schedule is still open.”</p>
      <ul>
        <li><a href="https://www.health.state.mn.us/communities/practice/resources/phqitoolbox/docs/AuthenticPrinciplesCommEng.pdf">Principles of Authentic Community Engagement (PDF)</a></li>
        <li><a href="https://mn.gov/mnit/assets/Planning%20for%20Reasonable%20Accommodations%20Transcript_tcm38-486682.pdf">Planning for Reasonable Accommodations (PDF)</a></li>
        <li><a href="https://mn.gov/olmstead/assets/2017-03-27-mn-person-centered-informed-choice-transition-protocol_R_tcm1143-509245.pdf">Person-Centered, Informed Choice and Transition Protocol (PDF)</a></li>
      </ul>
    </details>
    <details>
      <summary>Download or share a blank plan</summary>
      <ResourceDownloads slug="community-outreach-plan" title="Plan an engagement" noun="blank plan"
        download="/api/downloads/page?path=%2Fcommunity-outreach%2Fplan" share="/community-outreach#plan-title" />
    </details>
  </div>;
}

export function CommunityOutreach({openPlan=false}:{openPlan?:boolean}) {
  const steps = outreachSteps(ORGANIZATIONS.length);
  return <div className={styles.page}>
    <header>
      <h1 className={styles.title}>{HUB_COPY.title}</h1>
      <p className={styles.lede}>{HUB_COPY.lede}</p>
      <PageDownloads path="/community-outreach" title="Community Outreach and Engagement" noun="page" />
    </header>

    <section className={styles.section} aria-labelledby="tasks-title">
      <h2 id="tasks-title">{HUB_COPY.tasksTitle}</h2>
      <ul className={styles.topics}>
        {OUTREACH_TASKS.map(task => task.href === "/community-outreach/plan"
          ? <li key={task.href}><EngagementPlan initiallyOpen={openPlan}><PlanningResources /></EngagementPlan></li>
          : <li key={task.href}><Link href={task.href}>
          <strong>{task.title}</strong><span>{task.body}</span>
        </Link></li>)}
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
          <ul className={styles.links}>{step.links.map(link => <li key={link.href}>{link.href.startsWith("/community-outreach/plan")
              ? <a href={link.href.endsWith("#report-back") ? "#report-back" : "#plan-title"}>{link.label}</a>
              : <Link href={link.href}>{link.label}</Link>}</li>)}</ul>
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
