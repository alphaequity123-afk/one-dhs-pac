import { GuidedReading } from "@/components/reading-place";
import Image from "next/image";
import Link from "next/link";
import type { AddedPart } from "@/lib/kb/added-courses";

/** The same chapter text feeds the lesson, transcript, and searchable knowledge base. */
export function GuidedLesson({ part }: { part: AddedPart }) {
  return <GuidedReading title={part.title} headings={part.sections.map(s => s.heading)}>
    {part.objectives?.length ? <section className="lesson-outcomes" aria-labelledby={`outcomes-${part.slug}`}>
      <h3 id={`outcomes-${part.slug}`}>What you’ll practice</h3>
      <ul>{part.objectives.map(objective => <li key={objective}>{objective}</li>)}</ul>
    </section> : null}
    <nav className="lesson-contents" aria-label={`Chapters in part ${part.number}`}>
      <h3>In this lesson</h3>
      <ol>{part.sections.map((section, i) => <li key={section.heading}>
        <a href={`#${part.slug}-chapter-${i + 1}`}>{section.heading}</a>
      </li>)}</ol>
    </nav>
    {part.sections.map((section, i) => <section className="teaching-chapter" id={`${part.slug}-chapter-${i + 1}`} key={section.heading} aria-labelledby={`${part.slug}-heading-${i + 1}`} tabIndex={-1}>

      <h3 id={`${part.slug}-heading-${i + 1}`}>{section.heading}</h3>
      {section.teaching ? <div className="teaching-screen">
        <div className="teaching-copy">
          <ul className="teaching-points">{section.teaching.points.map(point => <li key={point}>{point}</li>)}</ul>
          <h4>Questions to consider</h4>
          {section.teaching.ask.map(question => <p className="staff-question" key={question}>{question}</p>)}
          <h4>What you could try</h4>
          <ul>{section.teaching.actions.map(action => <li key={action}>{action}</li>)}</ul>
        </div>
        <Image className="teaching-portrait" src={`/images/learning-guides/${section.teaching.portrait}.upscaled-4k.webp`} alt="" width={941} height={1672} sizes="(max-width: 700px) 160px, 300px" />
      </div> : null}
      <div className="reading chapter-explanation">{section.paragraphs.map((paragraph, j) => <p key={j}>{paragraph}</p>)}</div>
      {section.teaching?.practice ? <div className="lesson-practice">
        <h4>What would you do?</h4>
        <p>{section.teaching.practice.situation}</p>
        <p><strong>{section.teaching.practice.question}</strong></p>
        <details><summary>One way to respond</summary><p>{section.teaching.practice.feedback}</p></details>
      </div> : null}
      {section.teaching ? <details className="chapter-sources"><summary>Sources and context</summary>
        <ul>{section.teaching.sources.map(source => <li key={source.href}>
          <Link href={source.href}>{source.title}</Link><p>{source.note}</p>
        </li>)}</ul>
      </details> : null}
    </section>)}
    {part.related?.length ? <section className="lesson-next" aria-labelledby={`next-${part.slug}`}>
      <h3 id={`next-${part.slug}`}>You might also find these useful</h3>
      <ul>{part.related.map(source => <li key={source.href}><Link href={source.href}>{source.title}</Link><p>{source.note}</p></li>)}</ul>
    </section> : null}
  </GuidedReading>;
}
