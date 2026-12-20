import type { ReactNode } from "react";
import type { RiseBlock, RiseSource } from "@/lib/rise/types";
import { Rich, type RichLinks } from "./rich";

/**
 * Every block written out in full, with nothing to open, turn or answer: the reading format of a course, and
 * the copy of each activity that printing uses. The labels are the ones the reading view already prints.
 */
const READING = { answer: "Answer review", correct: "Correct response:", right: "Feedback for the correct response", wrong: "Feedback for another response",
  categories: "Available categories", category: "Category:", prompt: "Prompt", explanation: "Explanation", response: "Response to this choice", recommended: "recommended response" };

export function Section({ className = "", children, id }: { className?: string; children: ReactNode; id?: string }) {
  return <section className={`rise-b${className ? ` ${className}` : ""}`} id={id}><div className="rise-col">{children}</div></section>;
}
/** A block's own heading is a Heading 2; anything under it starts at Heading 3. Without one, the inside starts at Heading 2. */
export const inner = (heading: string | undefined) => heading ? 3 : 2;
export function Heading({ text }: { text: string | undefined }) { return text ? <h2>{text}</h2> : null; }
export function Sub({ level, children }: { level: number; children: ReactNode }) { return level === 2 ? <h2>{children}</h2> : <h3>{children}</h3>; }

export function StaticBlock({ block, links }: { block: RiseBlock; links?: RichLinks }) {
  const rich = (html: string, level = 3) => <Rich html={html} links={links} level={level} />;
  const line = (html: string) => <Rich html={html} links={links} inline />;
  switch (block.kind) {
    case "html": return <Section><Heading text={block.heading} />{rich(block.html, inner(block.heading))}</Section>;
    // Owner rule (2026-12-01): a picture of people appears only where it was chosen for that page, so the catalog shows the caption alone.
    case "image": return block.caption ? <Section><p className="rise-caption">{block.caption}</p></Section> : null;
    case "statement": return <Section><div className="rise-statement">{rich(block.text)}</div></Section>;
    case "quote": return <Section><blockquote className="rise-quote">{rich(block.text)}{block.who ? <footer>{block.who}</footer> : null}</blockquote></Section>;
    case "numbered": return <Section><Heading text={block.heading} /><ol className="rise-num">{block.items.map((item, i) => <li key={i}>{line(item)}</li>)}</ol></Section>;
    case "list": return <Section className={block.role ? `rise-list--${block.role}` : ""}><Heading text={block.heading} />{block.intro ? rich(block.intro) : null}
      {block.role === "practice" ? block.items.map((item, i) => <div key={i}>{rich(item)}</div>) : <ul className="rise-ul">{block.items.map((item, i) => <li key={i}>{line(item)}</li>)}</ul>}</Section>;
    case "accordion": return <Section><Heading text={block.heading} />{block.items.map((item, i) => <div key={i} className="rise-open"><Sub level={inner(block.heading)}>{item.title}</Sub>{rich(item.body, inner(block.heading) + 1)}</div>)}</Section>;
    case "tabs": return <Section><Heading text={block.heading} />{block.items.map((item, i) => <div key={i} className="rise-open"><Sub level={inner(block.heading)}>{item.label}</Sub>{rich(item.body, inner(block.heading) + 1)}</div>)}</Section>;
    case "flashcards": return <Section><Heading text={block.heading} /><dl className="rise-pairs">{block.cards.map((card, i) => <div key={i}><dt><span className="rise-label">{READING.prompt}</span> {line(card.front)}</dt><dd><span className="rise-label">{READING.explanation}</span> {rich(card.back)}</dd></div>)}</dl></Section>;
    case "timeline": return <Section><Heading text={block.heading} /><ol className="rise-timeline">{block.events.map((event, i) => <li key={i}><p className="rise-when"><span>{event.year}</span> <strong>{event.title}</strong></p>{rich(event.body)}</li>)}</ol></Section>;
    case "check": return <Section><Heading text={block.heading} /><p className="rise-q">{line(block.question)}</p>
      <ol className="rise-options">{block.options.map((option, i) => <li key={i}>{line(option.text)}</li>)}</ol>
      <Sub level={3}>{READING.answer}</Sub>{block.options.filter(option => option.correct).map((option, i) => <p key={i}>{READING.correct} {line(option.text)}</p>)}
      <p className="rise-label">{READING.right}</p>{rich(block.right)}<p className="rise-label">{READING.wrong}</p>{rich(block.wrong)}</Section>;
    case "reflection": return <Section><Heading text={block.heading} /><p className="rise-q">{line(block.question)}</p><ul className="rise-ul">{block.options.map((option, i) => <li key={i}>{line(option)}</li>)}</ul>{block.notes.map((note, i) => <div key={i}>{rich(note)}</div>)}</Section>;
    case "sorting": return <Section><Heading text={block.heading} />{block.intro ? rich(block.intro) : null}
      <p className="rise-label">{READING.categories}</p><ul className="rise-ul">{block.categories.map((category, i) => <li key={i}>{category}</li>)}</ul>
      <Sub level={inner(block.heading)}>{READING.answer}</Sub><ul className="rise-ul">{block.items.map((item, i) => <li key={i}>{line(item.text)} <span className="rise-cat">{READING.category} {block.categories[item.category]}</span></li>)}</ul></Section>;
    case "leaderMove": return <Section><Heading text={block.heading} />{block.parts.map((part, i) => <div key={i}><Sub level={inner(block.heading)}>{part.label}</Sub>{rich(part.text, inner(block.heading) + 1)}</div>)}</Section>;
    case "artifact": return <Section><div className="rise-card rise-artifact"><p className="rise-label">{block.label}</p><h2>{block.title}</h2>{rich(block.summary)}
      <dl className="rise-fields">{block.fields.map((field, i) => <div key={i}><dt>{field.label}</dt><dd>{rich(field.value)}</dd></div>)}</dl>{rich(block.action)}</div></Section>;
    case "scenario": return <Section><h2>{block.title}</h2>{rich(block.setup)}<p className="rise-q">{line(block.question)}</p>
      <ol className="rise-options">{block.options.map((option, i) => <li key={i}><p>{line(option.text)}{option.best ? <span className="rise-cat"> ({READING.recommended})</span> : null}</p><p className="rise-label">{READING.response}</p>{rich(option.feedback)}</li>)}</ol></Section>;
    case "continue": return null;
  }
}

/** The course's sources, as the pack lists them. */
export function RiseSources({ sources }: { sources: RiseSource[] }) {
  if (!sources.length) return null;
  return <Section className="rise-sources"><h2>Sources</h2><ul className="rise-ul">{sources.map((source, i) => <li key={i}>
    {/^https?:\/\//.test(source.href) ? <a href={source.href} rel="noreferrer">{source.title}</a> : <span>{source.title}{source.href && source.href !== "#" ? ` (${source.href})` : ""}</span>}
    {source.note ? <p>{source.note}</p> : null}</li>)}</ul></Section>;
}
