import Link from "next/link";
import { ReadingPractice } from "@/components/readings/reading-practice";
import { READINGS_HOME, SERVICE_NOTICE_READINGS, readingById, readingHref } from "@/lib/readings/collection";
import { currentUnit } from "@/lib/unit";
import "../../readings.css";

export const metadata = { title: "Make a service notice easier to use", description: "A practice example: follow a service notice through three readings, then try a decision of your own." };

const PERSPECTIVE: Record<string, string> = {
  "reading-196": "Consider the learning, practical effort and stress involved in completing the task.",
  "reading-198": "Examine the whole service experience, including where responsibility passes between teams.",
  "reading-105": "Consider accessibility throughout the design, rather than as a final check.",
};

/**
 * Moved from the original One DSD app on 2026-12-07. The example video stays in the original app and is not shown
 * here. On One DHS the example is framed for any public service and division-only planning tools are left out.
 */
export default function ServiceNoticePractice() {
  const dsd = currentUnit().id === "dsd";
  const books = SERVICE_NOTICE_READINGS.map(id => readingById(id)).filter(book => book !== undefined);
  return <div className="shell">
    <p className="crumbs"><Link href="/learn">Learn</Link> › <Link href={READINGS_HOME}>Books and ideas</Link> › Make a service notice easier to use</p>
    <p className="eyebrow">Reading into practice</p>
    <h1>Make a service notice easier to use</h1>
    <p>Follow a practice example, consider three useful perspectives, then try a decision of your own.</p>
    <article className="reading reading-article">
      <p className="notice">This example was written for practice. It illustrates a way to think through a decision; it is not an actual DHS notice, a requirement or a finding about people who use services.</p>
      <section><h2>Begin with the person’s task</h2>
        <p>{dsd ? "Imagine a person receiving disability services who gets a notice about updating their contact information." : "Imagine someone using a public service who gets a notice about updating their contact information."} The notice is accurate, but the main action is buried in several paragraphs. It points to a website without explaining how to get help or respond another way.</p>
        <p>The team’s question is: “Can people understand what they need to do and complete it in a way that works for them?”</p>
      </section>
      <section><h2>Look at the decision from three perspectives</h2>
        <ul>{books.map(book => <li key={book.id}><Link href={readingHref(book.id)}>{book.title}</Link><p>{PERSPECTIVE[book.id]}</p></li>)}</ul>
        <p>These connections apply the readings to this practice situation. The books provide the fuller arguments.</p>
      </section>
      <section><h2>Work through one possible response</h2><ol>
        <li><strong>Clarify the purpose.</strong> Identify the information genuinely needed, why it is needed, and any applicable requirements.</li>
        <li><strong>Learn where the difficulty occurs.</strong> Ask people with different communication and access needs to explain what they would do after reading the notice. Include appropriate language and access support.</li>
        <li><strong>Compare practical changes.</strong> Put the requested action first, explain the response options clearly, and test whether people can use those options. Confirm which changes the responsible team can make.</li>
        <li><strong>Make the reasoning visible.</strong> Record the alternatives, participants’ feedback, remaining uncertainties and proposed action in the Equity Analysis Toolkit.</li>
        <li><strong>Check the result.</strong> Look for clearer understanding and successful responses, alongside unresolved questions or barriers. Examine who is missing from the evidence.</li>
      </ol></section>
      <section><h2>Use the tools that support the work</h2>
        <ul>
          <li><Link href="/learn/equity-toolkit/practice">Work through the Equity Analysis Toolkit</Link></li>
          <li><Link href="/practice/gp-13">Check a communication</Link></li>
          {dsd ? <li><Link href="/practice/clas">Consider cultural and language access</Link></li> : null}
          <li><Link href="/practice/measurement">Plan how to learn from the result</Link></li>
        </ul>
        {dsd ? <p>This work can support the ADSA goal on communication and accessibility. <Link href="/learn/equity-toolkit/goals">Explore the six equity goals.</Link></p> : <p>Connect the proposed change to the priorities and responsibilities of your own area.</p>}
      </section>
      <ReadingPractice />
    </article>
  </div>;
}
