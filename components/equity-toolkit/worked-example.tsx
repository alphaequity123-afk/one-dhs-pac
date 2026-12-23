import Link from "next/link";
import example from "@/data/equity-toolkit/worked-example.json";
import { DHS_EQUITY_TOOLKIT } from "@/lib/unit-redirects";
import type { LibraryLink } from "@/lib/equity-toolkit/library-links";
import { ExplainerWords } from "@/components/explainer-words";
import styles from "./worked-example.module.css";

/** A completed practice review of a CFSS notice, with the words of its walkthrough. Links to library items show only when published. */
export function WorkedExample({ library = [] }: { library?: LibraryLink[] }) {
  const plain = library.find(item => item.id === "ja-plain-language");
  const language = library.find(item => item.id === "ja-language-access-checklist");
  return <section id="worked-example" className={styles.section} aria-labelledby="worked-example-title">
    <p className={styles.eyebrow}>An optional worked example</p>
    <h2 id="worked-example-title">See how a useful analysis takes shape</h2>
    <p className={styles.intro}>See how a team could review a Community First Services and Supports (CFSS) notice, then try the approach with a different decision. The example comes from the Disability Services Division.</p>
    <div className="media-panel"><h3>{example.title}</h3><ExplainerWords id="worked-example" title="how the team works through the notice" /></div>
    <p className={styles.note}>Use these five questions to build confidence alongside the Equity Analysis Toolkit training. For an actual review, follow the official toolkit and the approval steps that apply to your work.</p>
    <details className={styles.example}>
      <summary>Read the completed example</summary>
      <p className={styles.exampleIntro}>This example shows how a notice review could begin. The notes raise questions for the team to explore; they are not findings about CFSS participants or an approved decision.</p>
      <ol className={styles.fields}>
        {example.fields.map(field => <li key={field.fieldId}>
          <h3>{field.label}</h3>
          <p className={styles.startingPoint}><span>Starting point:</span> “{field.weakResponse}”</p>
          <blockquote>{field.fieldResponse}</blockquote>
          <p className={styles.reason}><strong>Why this is more useful:</strong> {field.reasoning}</p>
        </li>)}
      </ol>
      <p className={styles.synthesis}>Together, these notes can inform an equity impact statement. Evidence and engagement are still needed. Check alignment with current guidance, assign responsibility, and plan the resources needed to sustain the change.</p>
    </details>
    <div className={styles.next}>
      <h3>Now try a different decision</h3>
      <p>Consider a service team that wants to replace mailed appointment reminders with texts. What might become easier, and who might need another way to respond? Use the CFSS review as a guide rather than copying its answers.</p>
      <a href="#try-a-practice-decision">Try the appointment-reminder example</a>
    </div>
    <p className={styles.resources}>Return to the <Link href={DHS_EQUITY_TOOLKIT}>DHS Equity Analysis Toolkit</Link> and the <Link href="/learn/equity-toolkit/policy-review">equity analysis training</Link> for the broader framework and the review your work requires.{plain || language ? <> For communication choices, use {plain ? <Link href={plain.href}>{plain.title}</Link> : null}{plain && language ? " and " : null}{language ? <Link href={language.href}>{language.title}</Link> : null}.</> : null}</p>
  </section>;
}
