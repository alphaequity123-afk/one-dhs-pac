import type { Metadata } from "next";
import Link from "next/link";
import { byUnit } from "@/lib/unit";
import { MediaFailure } from "@/components/media-failure";
import { ReadingPractice } from "@/components/reading-practice";
import { READINGS_HREF, guideReading } from "@/lib/legacy-readings";
import "../../readings.css";

export const metadata: Metadata = { title: "Make a service notice easier to use", description: "Follow a practice example, consider three useful perspectives, then try a decision of your own." };

const PERSPECTIVES: Array<[string, string]> = [
  ["reading-196", "Consider the learning, practical effort and stress involved in completing the task."],
  ["reading-198", "Examine the whole service experience, including where responsibility passes between teams."],
  ["reading-105", "Consider accessibility throughout the design, rather than as a final check."],
];

const VIDEO = "/videos/practice/north-crossing";

/** "Reading into practice", moved from the original One DSD application on 2026-12-21 (one-codebase plan, step 4). */
export default function ServiceNoticePractice() {
  const books = PERSPECTIVES.flatMap(([id, why]) => { const book = guideReading(id); return book ? [{ ...book, why }] : []; });
  return <div className="shell reading-guide">
    <p className="crumbs"><Link href={READINGS_HREF}>Books and ideas for your work</Link></p>
    <p className="meta">Reading into practice</p>
    <h1>Make a service notice easier to use</h1>
    <p className="lede-text">Follow a practice example, consider three useful perspectives, then try a decision of your own.</p>
    <div className="reading">
      <p className="notice">This example was written for practice. It illustrates a way to think through a decision; it is not an actual DHS notice, a program requirement or a finding about people who use services.</p>
      <section aria-labelledby="task-title">
        <h2 id="task-title">Begin with the person’s task</h2>
        <p>{byUnit({ dsd: "Imagine a person receiving disability services who gets a notice about updating their contact information.", dhs: "Imagine someone using a public service who gets a notice about updating their contact information." })} The notice is accurate, but the main action is buried in several paragraphs. It points to a website without explaining how to get help or respond another way.</p>
        <p>The team’s question is: “Can people understand what they need to do and complete it in a way that works for them?”</p>
      </section>
      <details>
        <summary aria-label="Watch: Can I change my appointment?">Watch</summary>
        <p id="practice-video-help">This clip has no audio. Read the description below for the actions and example wording.</p>
        <MediaFailure message="This video could not be loaded. Its description is below.">
          <video aria-label="Can I change my appointment?" aria-describedby="practice-video-help" controls playsInline preload="none" poster={`${VIDEO}.jpg`} style={{ width: "100%", aspectRatio: "16 / 9" }}>
            <source src={`${VIDEO}.mp4`} type="video/mp4" />
            <a href={`${VIDEO}.mp4`}>Open the video</a>
          </video>
        </MediaFailure>
        <details>
          <summary>Read the video description</summary>
          <p>A person reads the North Crossing notice. “Your intake appointment is set for Tuesday at 10. Contact us if you need to change it.” She looks for a way to reschedule. The revised notice says, “Tuesday, May 18, at 10 a.m. Confirm, reschedule, or ask for language or access support. Call 651-555-0142.” She finds the number and picks up her phone.</p>
          <p>What would help you take the next step?</p>
        </details>
      </details>
      <section aria-labelledby="perspectives-title">
        <h2 id="perspectives-title">Look at the decision from three perspectives</h2>
        <ul>{books.map(book => <li key={book.id}><Link href={`/r/${book.slug}`}>{book.title}</Link><p>{book.why}</p></li>)}</ul>
        <p>These connections are our application of the readings to this practice situation. The books provide the fuller arguments.</p>
      </section>
      <section aria-labelledby="response-title">
        <h2 id="response-title">Work through one possible response</h2>
        <ol>
          <li><strong>Clarify the purpose.</strong> Identify the information genuinely needed, why it is needed, and any applicable requirements.</li>
          <li><strong>Learn where the difficulty occurs.</strong> Ask people with different communication and access needs to explain what they would do after reading the notice. Include appropriate language and access support.</li>
          <li><strong>Compare practical changes.</strong> Put the requested action first, explain the response options clearly, and test whether people can use those options. Confirm which changes the responsible program can make.</li>
          <li><strong>Make the reasoning visible.</strong> Record the alternatives, participants’ feedback, remaining uncertainties and proposed action in the Equity Analysis Toolkit.</li>
          <li><strong>Check the result.</strong> Look for clearer understanding and successful responses, alongside unresolved questions or barriers. Examine who is missing from the evidence.</li>
        </ol>
      </section>
      <section aria-labelledby="tools-title">
        <h2 id="tools-title">Use the tools that support the work</h2>
        <ul>
          <li><Link href="/learn/equity-toolkit/practice">Work through the Equity Analysis Toolkit</Link></li>
          <li><Link href="/practice/gp-13">Check a communication</Link></li>
          <li><a href="/practice/clas">Consider cultural and language access</a></li>
          <li><Link href="/practice/measurement">Plan how to learn from the result</Link></li>
        </ul>
        {byUnit({
          dsd: <p>This work can support the ADSA goal on communication and accessibility. <a href="/program/implementation#goal-6">Explore its action steps and related work.</a></p>,
          dhs: <p>Connect the proposed change to the priorities and responsibilities of your own program.</p>,
        })}
      </section>
      <ReadingPractice />
    </div>
  </div>;
}
