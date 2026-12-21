import type { Metadata } from "next";
import Link from "next/link";
import { PageDownloads } from "@/components/community-outreach/page-downloads";
import { READINGS_HREF, opensOriginal, readingGuide } from "@/lib/legacy-readings";
import "../readings.css";

export const metadata: Metadata = {
  title: "Put a reading to work",
  description: "Start with a situation, explore a few perspectives and try a thoughtful next step.",
};

const PATH = "/learn/readings/pathways";

/** The reading guide, moved from the original One DSD application on 2026-12-21 (one-codebase plan, step 4). */
export default function ReadingPathwaysPage() {
  const { sections, pathways } = readingGuide();
  return <div className="shell reading-guide">
    <p className="crumbs"><Link href={READINGS_HREF}>Books and ideas for your work</Link></p>
    <p className="meta">Choose a question that matters to you</p>
    <h1>Put a reading to work</h1>
    <p className="lede-text">Start with a situation, explore a few perspectives and try a thoughtful next step. There is no required reading order.</p>
    <PageDownloads path={PATH} title="Put a reading to work" noun="reading guide" />
    <div className="reading">
      <p>Directors, managers, supervisors and staff can use these suggestions individually or with colleagues. Choose by the work you are doing, not by your job title. Use practice examples or information appropriate to share.</p>
      <nav aria-label="Reading questions"><ul>{pathways.map(path => <li key={path.section}><a href={`#collection-${path.section}`}>{path.title}</a></li>)}</ul></nav>
      {pathways.map(path => {
        const section = sections.find(item => item.number === path.section)!;
        return <section id={`collection-${path.section}`} key={path.section} aria-labelledby={`collection-${path.section}-title`}>
          <p className="meta">{section.name}</p>
          <h2 id={`collection-${path.section}-title`}>{path.title}</h2>
          <p><strong>{path.question}</strong></p>
          <p>{path.tryIt}</p>
          <h3>Check your thinking</h3>
          <p>{path.check}</p>
          <details>
            <summary>Choose readings from this collection ({section.readings.length})</summary>
            <ul>{section.readings.map(book => <li key={book.id}><Link href={`/r/${book.slug}`}>{book.title}</Link>{book.authors ? <>, {book.authors}</> : null}</li>)}</ul>
          </details>
          <ul>
            <li><Link href={`/r/${path.course.slug}`}>{path.course.title}</Link></li>
            <li>{opensOriginal(path.tool.href) ? <a href={path.tool.href}>{path.tool.title}</a> : <Link href={path.tool.href}>{path.tool.title}</Link>}</li>
          </ul>
        </section>;
      })}
      <section aria-labelledby="return-title">
        <h2 id="return-title">Return to what you tried</h2>
        <p>Before reopening your notes, explain the idea in your own words. After trying it, write down what happened, what remains uncertain and one adjustment you would make. Revisit the question after your next relevant task or team conversation.</p>
        <p>These activities are suggestions written for this program. They do not replace the authors’ arguments, official guidance or the perspectives of people affected by a decision.</p>
      </section>
    </div>
  </div>;
}
