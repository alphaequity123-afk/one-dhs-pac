import practice from "@/data/legacy/lesson-practice.json";
import { MediaFailure } from "@/components/media-failure";
import { courseIdOf } from "@/lib/rise/page";

type Item = { title?: string; text?: string; strong?: string; more?: { summary: string; text: string }; time?: string; dialogue?: string; question?: string; feedback?: string; src?: string; date?: string; href?: string; label?: string };
type Block = {
  kind: "p" | "h3" | "question" | "steps" | "audio" | "moments" | "timeline" | "table" | "figure" | "link" | "details" | "choice" | "list";
  text?: string; ordered?: boolean; items?: Item[]; label?: string; src?: string; transcript?: string; caption?: string; head?: string[]; rows?: string[][];
  alt?: string; link?: { href: string; label: string }; href?: string; summary?: string; legend?: string; options?: { label: string; response: string }[];
};
export type LessonPracticeEntry = { courseId: string; lessonId: string; kicker: string; title: string; blocks: Block[] };
const ENTRIES = (practice as { lessons: LessonPracticeEntry[] }).lessons;

/** The practice material the original lesson player showed beside this lesson, if any (data/legacy/lesson-practice.json). */
export function lessonPracticeFor(legacyHref: string | null | undefined): LessonPracticeEntry | undefined {
  const id = courseIdOf(legacyHref);
  return id?.lessonId ? ENTRIES.find(entry => entry.courseId === id.courseId && entry.lessonId === id.lessonId) : undefined;
}

const outside = (href: string) => /^https?:\/\//.test(href) ? { rel: "noreferrer" } : {};

function Recording({ src, label }: { src?: string; label: string }) {
  if (!src) return null;
  return <MediaFailure message="This recording could not be loaded. Its words are on this page."><audio controls preload="none" src={src} aria-label={label}>Your browser cannot play this recording.</audio></MediaFailure>;
}

function PracticeBlock({ block }: { block: Block }) {
  switch (block.kind) {
    case "p": return <p>{block.text}</p>;
    case "h3": return <h3>{block.text}</h3>;
    case "question": return <p><strong>{block.text}</strong></p>;
    case "link": return <p><a href={block.href} {...outside(block.href ?? "")}>{block.label}</a></p>;
    case "details": return <details><summary>{block.summary}</summary><p>{block.text}</p></details>;
    case "figure": return <figure className="legacy-practice-figure">
      {/* eslint-disable-next-line @next/next/no-img-element -- the original's picture, served at its own address */}
      <img src={block.src} alt={block.alt ?? ""} loading="lazy" />
      <figcaption>{block.caption}{block.link ? <> <a href={block.link.href} rel="noreferrer">{block.link.label}</a>.</> : null}</figcaption>
    </figure>;
    case "audio": return <figure className="legacy-practice-figure"><figcaption><strong>{block.label}</strong></figcaption>
      <Recording src={block.src} label={block.label ?? ""} />
      <details><summary>Read the complete transcript</summary><p>{block.transcript}</p></details>
    </figure>;
    case "list": {
      const items = (block.items ?? []).map((item, i) => <li key={i}>{item.strong ? <><strong>{item.strong}</strong> </> : null}{item.text}</li>);
      return block.ordered ? <ol>{items}</ol> : <ul>{items}</ul>;
    }
    case "steps": {
      const items = (block.items ?? []).map(item => <li key={item.title}><h4>{item.title}</h4><p>{item.text}</p>{item.more ? <details><summary>{item.more.summary}</summary><p>{item.more.text}</p></details> : null}</li>);
      return block.ordered ? <ol className="legacy-practice-steps">{items}</ol> : <ul className="legacy-practice-steps">{items}</ul>;
    }
    case "moments": return <ol className="legacy-practice-steps" aria-label="Conversation moments">{(block.items ?? []).map((item, i) => <li key={item.title}>
      {item.time ? <p className="meta">{item.time}</p> : null}
      <h4>{i + 1}. {item.title}</h4>
      {item.text ? <p>{item.text}</p> : null}
      <Recording src={item.src} label={`Listen: ${item.title}`} />
      {item.dialogue ? <blockquote>{item.dialogue}</blockquote> : null}
      {item.question ? <p><strong>{item.question}</strong></p> : null}
      {item.feedback ? <details><summary>Consider the response</summary><p>{item.feedback}</p></details> : null}
    </li>)}</ol>;
    case "timeline": return <ol className="legacy-practice-steps" aria-label="Selected historical timeline">{(block.items ?? []).map(item => <li key={item.date}>
      <h4>{item.date}</h4><p>{item.text}</p>{item.href ? <p><a href={item.href} rel="noreferrer">{item.label}</a></p> : null}
    </li>)}</ol>;
    case "table": return <div className="legacy-practice-table" role="region" aria-label={block.caption} tabIndex={0}><table className="reading-table">
      <caption>{block.caption}</caption>
      {block.head ? <thead><tr>{block.head.map(cell => <th scope="col" key={cell}>{cell}</th>)}</tr></thead> : null}
      <tbody>{(block.rows ?? []).map(row => <tr key={row[0]}><th scope="row">{row[0]}</th>{row.slice(1).map((cell, i) => <td key={i}>{cell}</td>)}</tr>)}</tbody>
    </table></div>;
    case "choice": return <fieldset className="legacy-practice-choice"><legend>{block.legend}</legend>
      <ul>{(block.options ?? []).map((option, i) => <li key={i}><p>{option.label}</p><details><summary>{block.summary ?? "Consider this choice"}<span className="sr-only">: option {i + 1}</span></summary><p>{option.response}</p></details></li>)}</ul>
    </fieldset>;
    default: return null;
  }
}

/**
 * The worked example, practice conversation or source timeline the original lesson player showed beside a lesson
 * (owner, 2026-12-21: old lesson addresses open this page, and nothing is lost). Wording as written; recordings keep
 * their addresses and their cast. Shown after the lesson, in the page's own reading column.
 */
export function LessonPractice({ legacyHref }: { legacyHref: string | null | undefined }) {
  const entry = lessonPracticeFor(legacyHref);
  if (!entry) return null;
  const id = `practice-${entry.courseId}-${entry.lessonId}`;
  return <section className="legacy-practice reading" aria-labelledby={id}>
    <p className="meta">{entry.kicker}</p>
    <h2 id={id}>{entry.title}</h2>
    {entry.blocks.map((block, i) => <PracticeBlock key={i} block={block} />)}
  </section>;
}
