import Link from "next/link";
import walkthrough from "@/data/program-walkthrough-dsd.json";

/**
 * The One DSD tour, written out. Its ten chapters were recorded as a video on 2026-12-07; the owner retired the
 * video on 2026-12-20 (docs/RETIRED-AVATAR-VIDEOS.md). Each chapter keeps its points, the words of the recording
 * unchanged, and the pages it names.
 */
export function ProgramWalkthrough() {
  return <article className="program-walkthrough">
    <h2>After this tour, you can:</h2>
    <ul>
      <li>Find where each part of One DSD People, Access and Culture lives.</li>
      <li>Pick a first tool that fits the work on your desk this week.</li>
      <li>Go straight to the guide, checklist or course each chapter names.</li>
    </ul>
    <nav aria-label="Tour chapters"><h2>Choose a chapter</h2><ol className="walkthrough-chapters">
      {walkthrough.chapters.map(c => <li key={c.number}><a href={`#walkthrough-chapter-${c.number}`}>{c.title}</a></li>)}
    </ol></nav>
    <section aria-labelledby="walkthrough-written">
      <h2 id="walkthrough-written">The tour</h2>
      {walkthrough.chapters.map(c => <section key={c.number} aria-labelledby={`walkthrough-chapter-${c.number}`} className="walkthrough-chapter">
        <h3 id={`walkthrough-chapter-${c.number}`}>Chapter {c.number}: {c.title}</h3>
        <ul>{c.points.map(p => <li key={p.title}><strong>{p.title}.</strong> {p.detail}</li>)}</ul>
        <p>{c.narration}</p>
        <p className="walkthrough-goto"><strong>Go to:</strong> {c.links.map((l, i) => <span key={l.href + l.label}>{i ? " · " : ""}<Link href={l.href}>{l.label}</Link></span>)}</p>
      </section>)}
    </section>
  </article>;
}
