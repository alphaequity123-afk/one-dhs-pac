import Link from "next/link";
import { ResourceDownloads } from "@/components/resource-downloads";
import { DSD_ONLY_LINKS } from "@/lib/equity-toolkit/in-practice";
import { READINGS_HOME, sectionTitle } from "@/lib/readings/collection";
import { readingPathways } from "@/lib/readings/pathways";
import { currentUnit } from "@/lib/unit";
import "../readings.css";

export const metadata = { title: "Put a reading to work", description: "Choose a question from your work, explore a few perspectives from the readings and try a thoughtful next step." };

/**
 * Moved from the original One DSD app on 2026-12-07. Course links still open the original app's course pages until
 * courses move (zone retirement phase 2, part B). On One DHS, division-only planning tools are left out.
 */
export default function ReadingPathwaysPage() {
  const dhs = currentUnit().id === "dhs";
  const path = `${READINGS_HOME}/pathways`;
  return <div className="shell">
    <p className="crumbs"><Link href="/learn">Learn</Link> › <Link href={READINGS_HOME}>Books and ideas</Link> › Put a reading to work</p>
    <p className="eyebrow">Choose a question that matters to you</p>
    <h1>Put a reading to work</h1>
    <p>Start with a situation, explore a few perspectives and try a thoughtful next step. There is no required reading order.</p>
    <details className="reading-downloads"><summary>Download or share this reading guide</summary>
      <ResourceDownloads slug="reading-pathways" title="Put a reading to work" noun="reading guide" download={`/api/downloads/page?path=${encodeURIComponent(path)}`} share={path} />
    </details>
    <article className="reading reading-article">
      <p>Directors, managers, supervisors and staff can use these suggestions on their own or with colleagues. Choose by the work you are doing, not by your job title. Use practice examples or information that is appropriate to share.</p>
      <nav aria-label="Reading questions"><ul>{readingPathways.map(item => <li key={item.section}><a href={`#collection-${item.section}`}>{item.title}</a></li>)}</ul></nav>
      {readingPathways.map(item => <section id={`collection-${item.section}`} key={item.section} className="reading-path">
        <p className="eyebrow">{sectionTitle(item.section)}</p>
        <h2>{item.title}</h2>
        <p><strong>{item.question}</strong></p>
        <p>{item.tryIt}</p>
        <h3>Check your thinking</h3>
        <p>{item.check}</p>
        <p><Link href={`${READINGS_HOME}?section=${item.section}`}>Choose readings from this collection</Link></p>
        <ul>
          <li><Link href={`/courses/${item.course}`}>{item.courseTitle}</Link></li>
          {dhs && DSD_ONLY_LINKS.has(item.tool) ? null : <li><Link href={item.tool}>{item.toolTitle}</Link></li>}
        </ul>
      </section>)}
      <section><h2>Return to what you tried</h2>
        <p>Before reopening your notes, explain the idea in your own words. After trying it, write down what happened, what remains uncertain and one adjustment you would make. Revisit the question after your next relevant task or team conversation.</p>
        <p>These activities are suggestions. They do not replace the authors’ arguments, official guidance or the perspectives of people affected by a decision.</p>
      </section>
    </article>
  </div>;
}
