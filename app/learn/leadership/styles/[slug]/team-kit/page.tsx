import Link from "next/link";
import { notFound } from "next/navigation";
import { getStyle, leadershipStyles, styleHref } from "@/lib/leadership/styles";
import { discussionKitMoment, nextMeeting } from "@/lib/leadership/discussion-kits";
import { currentUnit } from "@/lib/unit";
import { PrintButton } from "@/components/print-button";

const FIT_WORDS = { strong: "A strong fit for this moment", partial: "Helps in part", risky: "Likely to backfire" } as const;

export function generateStaticParams() {
  return leadershipStyles.map(style => ({ slug: style.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const style = getStyle(slug);
  return { title: style ? `Team discussion kit: ${style.name}` : "Team discussion kit" };
}

/** A printable 20-minute team discussion built on the style's "In the moment" situation (owner decision 2026-11-22). */
export default async function TeamKit({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const style = getStyle(slug);
  const unit = currentUnit();
  const moment = style ? discussionKitMoment(style.slug, unit.id) : undefined;
  const followUp = slug === "authoritarian" ? nextMeeting[unit.id] : undefined;
  if (!style || !moment) notFound();
  const name = style.name;
  const firstKit = "/learn/leadership/styles/authoritarian/team-kit";
  const secondKit = "/learn/leadership/styles/inclusive/team-kit#meeting-two";
  const pilot = nextMeeting[unit.id];
  const secondMeeting = slug === "inclusive";
  return <div className="team-kit">
    {(followUp || secondMeeting) && <style>{"@media screen{.team-kit:is(:has(#meeting-two),:has(#next-meeting)) :is(h1,h2):not(#kit-override-a):not(#kit-override-b):not(#kit-override-c):not(#kit-override-d):not(#kit-override-e):not(#kit-override-f):not(#kit-override-g){color:#00263e!important}}"}</style>}
    <p className="team-kit-back no-print"><Link href={styleHref(style.slug)}>{name}</Link> · <Link href="/learn/leadership/team-kits">All team discussion kits</Link></p>
    <header>
      <p className="eyebrow">Team discussion kit · about 20 minutes</p>
      <h1>{name}: in the moment</h1>
      <p>A short discussion for a team meeting. One person guides it; no preparation is needed beyond reading this page once.</p>
      {followUp && <p><strong>Meeting 1 of 2 · {pilot.title}</strong><br />Use this kit today. At your next meeting, <Link href={secondKit}>continue with Inclusive Leadership</Link>.</p>}
      {followUp && <p className="no-print"><a href="#next-meeting">Go to next-meeting questions · {followUp.title}</a></p>}
      <p className="no-print"><PrintButton /></p>
    </header>

    {secondMeeting && <section aria-labelledby="meeting-two">
      <p className="eyebrow">{unit.id === "dsd" ? "One DSD" : "One DHS"} · Meeting 2 of 2 · {pilot.title}</p>
      <h2 id="meeting-two" tabIndex={-1}>Whose input changed the decision?</h2>
      <p>Use these ten minutes if your team started with the <Link href={firstKit + "#next-meeting"}>{pilot.title.toLowerCase()} kit</Link>. For a stand-alone discussion, <a href="#kit-plan">start with the usual kit</a>.</p>
      <ol className="team-kit-plan">
        <li><strong>2 minutes · Recall what you tried.</strong> Invite a different colleague to guide today. What did you agree to try last time? If it didn’t happen, what got in the way? People can speak, write, or pass.</li>
        {unit.id === "dsd"
          ? <li><strong>5 minutes · Walk through the waiver timeline.</strong> With a different partner if possible, mark when the fictional notice arrives, when an interpreter is available, and when a response is due. Where could the person ask a question and still have time to act on the answer? Say what the walkthrough showed, what someone using the service actually told you, and what you still need to ask.</li>
          : <li><strong>5 minutes · Read the same notice two ways.</strong> Invite colleagues from the two programs to read the same contact instruction independently. Each writes or says who acts next, by when, and whom the reader can contact. Compare answers. Where they differ, revise one sentence together. If they agree, try a fictional call to see whether the handoff works. Distinguish what you tested from what a caller actually told you.</li>}
        <li><strong>3 minutes · Decide and report back.</strong> Whose input shaped your decision? Whose perspective is still missing? Agree on one change, who can act on it, and when the team and the people who raised the concern will hear back.</li>
      </ol>
      <p>Keep the discussion voluntary. Leave names and case details out of any team notes.</p>
    </section>}

    <section aria-labelledby="kit-plan">
      <h2 id="kit-plan">The plan</h2>
      <ol className="team-kit-plan">
        <li><strong>2 minutes · Set the tone.</strong> Explain that this is practice, not a test. There are no wrong answers, and nobody&apos;s choice is judged.</li>
        <li><strong>3 minutes · Read the situation.</strong> Read it aloud, then give everyone a minute to choose a response on their own.</li>
        <li><strong>5 minutes · Talk in pairs.</strong> Each person explains their choice and what they were weighing.</li>
        <li><strong>6 minutes · Compare all three.</strong> Read the notes on each response together. Ask what surprised people.</li>
        <li><strong>4 minutes · Bring it home.</strong> Discuss the reflection question, and invite each person to name one thing to try this week.</li>
      </ol>
    </section>

    <section aria-labelledby="kit-situation" className="team-kit-situation">
      <h2 id="kit-situation">The situation</h2>
      <p>{moment.situation}</p>
      <p><strong>{moment.question}</strong></p>
      <ol type="A">{moment.responses.map(r => <li key={r.id}>{r.text}</li>)}</ol>
    </section>

    <section aria-labelledby="kit-notes">
      <h2 id="kit-notes">Notes on each response</h2>
      <p>Share these after people have chosen and talked.</p>
      <div className="team-kit-notes">{moment.responses.map((r, i) => <div key={r.id} className={`moment-result moment-${r.fit}`}>
        <p className="moment-fit">{String.fromCharCode(65 + i)} · {FIT_WORDS[r.fit]}</p>
        <p>{r.feedback}</p>
        <dl>
          <div><dt>For staff</dt><dd>{r.staff}</dd></div>
          <div><dt>For fair service</dt><dd>{r.service}</dd></div>
        </dl>
      </div>)}</div>
    </section>

    <section aria-labelledby="kit-questions">
      <h2 id="kit-questions">Questions for the group</h2>
      <ul>
        <li>Which response felt most natural to you, and why?</li>
        <li>What would the people we serve notice about each response?</li>
        <li>What makes the strongest response hard to do on a busy day?</li>
        <li>{moment.reflection}</li>
      </ul>
    </section>

    <section aria-labelledby="kit-close">
      <h2 id="kit-close">Close with one commitment</h2>
      <p>Invite each person to finish this sentence, privately or aloud: <em>&ldquo;This week, I&apos;ll…&rdquo;</em></p>
      <p>An example: {moment.tryThisWeek}</p>
      {followUp && <p><strong>One thing to try together.</strong> {followUp.practice} Agree who will bring back what you learn.</p>}
    </section>

    {followUp && <section aria-labelledby="next-meeting">
      <h2 id="next-meeting" tabIndex={-1}>Bring this back to your next meeting</h2>
      <p><strong>{followUp.title}</strong> · Allow five minutes. Put these questions on your agenda. Leave out names and case details.</p>
      <ol className="team-kit-plan">
        <li><strong>What did we agree to try?</strong> Who had the authority to make the change? If we couldn’t try it, what got in the way?</li>
        <li><strong>What happened for the person or partner affected?</strong> {followUp.evidence}</li>
        <li><strong>What will we keep, change, or bring to someone who can act?</strong> Agree who will take the next step and when the team will hear back.</li>
      </ol>
      <p>Before you leave, choose a time to come back and invite someone else to guide. <Link href={secondKit}>Open meeting 2 in Inclusive Leadership</Link>.</p>
    </section>}

    <section aria-labelledby="kit-guide" className="team-kit-guide">
      <h2 id="kit-guide">For the person guiding</h2>
      <ul>
        <li>Go first when the room is quiet. Share a time you chose the weaker response.</li>
        <li>Keep the focus on approaches, not on anyone&apos;s character.</li>
        <li>Offer a way to take part without speaking: writing, pointing to a letter, or passing.</li>
        <li>If an interpreter or captioning is in the room, slow the pace and share this page beforehand.</li>
      </ul>
    </section>
  </div>;
}
