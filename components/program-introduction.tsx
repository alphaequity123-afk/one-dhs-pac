import Link from "next/link";
import introductionData from "@/data/program-introduction.json";
import { isPlayable, type ProgramIntroduction } from "@/lib/program-introduction/types";
import { ProgramIntroductionPlayer } from "@/components/program-introduction-player";

const introduction = introductionData as ProgramIntroduction;

/**
 * The program introduction, written out in full. A server component on purpose: with no recording
 * yet there is nothing to interact with, so the page carries no client JavaScript. The player is a
 * separate client component, mounted only once a recording exists.
 */
export function ProgramIntroduction() {
  const playable = isPlayable(introduction);
  const { segments, approxMinutes } = introduction;
  return <article className="program-introduction">
    <h2>What this introduction covers</h2>
    <ul>
      <li>Why the program exists, and the one question everything in it is judged by.</li>
      <li>Who it is for — including the two groups who never open it.</li>
      <li>What it holds, what it gives you on an ordinary day, and what it keeps private.</li>
    </ul>
    <p id="introduction-help">Twelve short segments, about {approxMinutes} minutes read end to end. Every segment is written out below with links to the pages it names. Read it in order for the whole picture, or take the one segment you came for.</p>

    {playable
      ? <ProgramIntroductionPlayer />
      : <p className="introduction-note">This is the written introduction, and it is complete — it is the whole thing, not a summary of a recording. A narrated version is planned; when it is ready it will appear here, with captions and a transcript, and these segments will become its chapters.</p>}

    <nav aria-label="Introduction segments"><h2>The twelve segments</h2><ol className="introduction-contents">
      {segments.map(s => <li key={s.number}><a href={`#segment-${s.number}`}>{s.title}</a></li>)}
    </ol></nav>

    {segments.map(s => <section key={s.number} id={`segment-${s.number}`} aria-labelledby={`segment-${s.number}-title`} className="introduction-segment">
      <h2 id={`segment-${s.number}-title`}><span className="introduction-number">{s.number}</span> {s.title}</h2>
      <ul className="introduction-points">
        {s.points.map(p => <li key={p.title}><strong>{p.title}.</strong> {p.detail}</li>)}
      </ul>
      <p className="introduction-narration">{s.narration}</p>
      <p className="introduction-goto"><strong>Go to:</strong> {s.links.map((l, i) => <span key={l.href + l.label}>{i ? " · " : ""}<Link href={l.href}>{l.label}</Link></span>)}</p>
    </section>)}
  </article>;
}
