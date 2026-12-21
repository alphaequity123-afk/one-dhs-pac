"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import type { RiseBlock } from "@/lib/rise/types";
import { Rich, type RichLinks } from "./rich";
import { Heading, Section, StaticBlock, Sub, inner } from "./static-blocks";

type Of<K extends RiseBlock["kind"]> = Extract<RiseBlock, { kind: K }>;

/** The full text of an activity, kept out of sight on screen and set out in print, so a printed lesson is whole. */
function PrintCopy({ block, links }: { block: RiseBlock; links?: RichLinks }) {
  return <div className="rise-print" aria-hidden="true"><StaticBlock block={block} links={links} /></div>;
}
/**
 * A closed part of the page. The server sends it with the class `rise-closed` (not shown on screen, shown in print
 * and without scripts). In a browser that supports it, the part becomes `hidden="until-found"` instead, so the
 * browser's own "find in page" can reach the text; `onFound` runs when a match lands inside, just before it opens.
 */
export function useClosed<T extends HTMLElement>(closed: boolean, onFound?: () => void) {
  const ref = useRef<T>(null);
  const handler = useRef(onFound);
  useEffect(() => { handler.current = onFound; });
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (closed && "onbeforematch" in node) node.setAttribute("hidden", "until-found"); else node.removeAttribute("hidden");
  }, [closed]);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const found = () => handler.current?.();
    node.addEventListener("beforematch", found);
    return () => node.removeEventListener("beforematch", found);
  }, []);
  return ref;
}

export function Block({ block, links, format = "interactive" }: { block: RiseBlock; links?: RichLinks; format?: "interactive" | "reading" }) {
  if (format === "reading") return <StaticBlock block={block} links={links} />;
  switch (block.kind) {
    case "accordion": return <Accordion block={block} links={links} />;
    case "tabs": return <><Tabs block={block} links={links} /><PrintCopy block={block} links={links} /></>;
    case "flashcards": return <><Flashcards block={block} links={links} /><PrintCopy block={block} links={links} /></>;
    case "check": return <><Check block={block} links={links} /><PrintCopy block={block} links={links} /></>;
    case "sorting": return <><Sorting block={block} links={links} /><PrintCopy block={block} links={links} /></>;
    case "scenario": return <><Scenario block={block} links={links} /><PrintCopy block={block} links={links} /></>;
    default: return <StaticBlock block={block} links={links} />;
  }
}

/* The browser's own disclosure: its marker, its keyboard behaviour, and closed text that "find in page" can open. */
function Accordion({ block, links }: { block: Of<"accordion">; links?: RichLinks }) {
  return <Section><Heading text={block.heading} />
    <div className="rise-card rise-acc">{block.items.map((item, i) => <details key={i}><summary>{item.title}</summary><div className="rise-acc-body"><Rich html={item.body} links={links} level={inner(block.heading)} /></div></details>)}</div>
  </Section>;
}

function Tabs({ block, links }: { block: Of<"tabs">; links?: RichLinks }) {
  const id = useId();
  const [on, setOn] = useState(0);
  const count = block.items.length;
  const move = (event: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const next = event.key === "ArrowRight" ? (i + 1) % count : event.key === "ArrowLeft" ? (i + count - 1) % count : event.key === "Home" ? 0 : event.key === "End" ? count - 1 : undefined;
    if (next === undefined) return;
    event.preventDefault();
    setOn(next);
    document.getElementById(`${id}-t${next}`)?.focus();
  };
  return <Section className="rise-screen"><Heading text={block.heading} />
    <div className="rise-card">
      <div className="rise-tabs" role="tablist" aria-label={block.heading || "Sections"}>{block.items.map((item, i) => <button key={i} type="button" role="tab" id={`${id}-t${i}`} aria-controls={`${id}-p${i}`} aria-selected={on === i} tabIndex={on === i ? 0 : -1} onClick={() => setOn(i)} onKeyDown={event => move(event, i)}>{item.label}</button>)}</div>
      {block.items.map((item, i) => <TabPanel key={i} id={`${id}-p${i}`} labelledBy={`${id}-t${i}`} closed={on !== i} open={() => setOn(i)}><Rich html={item.body} links={links} level={inner(block.heading)} /></TabPanel>)}
    </div>
  </Section>;
}
function TabPanel({ id, labelledBy, closed, open, children }: { id: string; labelledBy: string; closed: boolean; open: () => void; children: ReactNode }) {
  const ref = useClosed<HTMLDivElement>(closed, open);
  return <div ref={ref} role="tabpanel" id={id} aria-labelledby={labelledBy} tabIndex={0} className={`rise-tabpanel${closed ? " rise-closed" : ""}`}>{children}</div>;
}

/* A card has two faces. Both are on the page for a screen reader; the button says whether the card is turned. */
function Flashcards({ block, links }: { block: Of<"flashcards">; links?: RichLinks }) {
  const id = useId();
  const [turned, setTurned] = useState<number[]>([]);
  return <Section className="rise-band rise-screen"><Heading text={block.heading} />
    <ul className="rise-flash">{block.cards.map((card, i) => {
      const isTurned = turned.includes(i);
      return <li key={i} className={`rise-fc${isTurned ? " is-turned" : ""}`}>
        <div className="rise-fc-front" id={`${id}-f${i}`}><Rich html={card.front} links={links} inline /></div>
        <div className="rise-fc-back" id={`${id}-b${i}`}><Rich html={card.back} links={links} level={inner(block.heading)} /></div>
        <button type="button" className="rise-fc-turn" aria-pressed={isTurned} aria-describedby={`${id}-f${i}`} aria-controls={`${id}-b${i}`} onClick={() => setTurned(isTurned ? turned.filter(x => x !== i) : [...turned, i])}>{isTurned ? "Turn back" : "Turn over"}</button>
      </li>;
    })}</ul>
  </Section>;
}

/* One marked answer from the course. Feedback is given; nothing is scored or kept, and the question can be tried again. */
function Check({ block, links }: { block: Of<"check">; links?: RichLinks }) {
  const name = useId();
  const [pick, setPick] = useState<number | null>(null);
  const [sent, setSent] = useState(false);
  const first = useRef<HTMLInputElement>(null);
  const matches = pick !== null && !!block.options[pick].correct;
  return <Section className="rise-screen"><form className="rise-card rise-kc" onSubmit={event => { event.preventDefault(); if (pick !== null) setSent(true); }}>
    <Heading text={block.heading} />
    <fieldset><legend className="rise-q"><Rich html={block.question} links={links} inline /></legend>
      {block.options.map((option, i) => <label key={i} className="rise-choice"><input ref={i === 0 ? first : undefined} type="radio" name={name} checked={pick === i} onChange={() => { setPick(i); setSent(false); }} /><span><Rich html={option.text} links={links} inline /></span></label>)}
    </fieldset>
    <div className="rise-actions">
      <button type="submit" className="rise-pill" aria-disabled={pick === null}>Check answer</button>
      {sent ? <button type="button" className="rise-pill rise-pill--plain" onClick={() => { setSent(false); setPick(null); first.current?.focus(); }}>Try again</button> : null}
    </div>
    <div className="rise-fb" role="status" aria-live="polite">{sent ? <div className={matches ? "is-match" : "is-other"}>
      <p className="rise-fb-h">{matches ? "Feedback for the correct response" : "Feedback for another response"}</p>
      <Rich html={matches ? block.right : block.wrong} links={links} />
    </div> : null}</div>
  </form></Section>;
}

/* One item at a time; each category is a button. The result lists every item with the category the course gives it. */
function Sorting({ block, links }: { block: Of<"sorting">; links?: RichLinks }) {
  const [at, setAt] = useState(0);
  const [message, setMessage] = useState("");
  const result = useRef<HTMLDivElement>(null);
  const finished = at >= block.items.length;
  const level = inner(block.heading);
  useEffect(() => { if (finished && message) result.current?.focus(); }, [finished, message]);
  const place = (category: number) => {
    if (block.items[at].category === category) { setMessage(`The course places this under “${block.categories[category]}”.`); setAt(at + 1); }
    else setMessage(`The course places this under a different category than “${block.categories[category]}”. Choose again.`);
  };
  return <Section className="rise-band rise-screen"><Heading text={block.heading} />{block.intro ? <Rich html={block.intro} links={links} /> : null}
    {finished ? <div ref={result} tabIndex={-1} className="rise-card rise-sort-done">
      <Sub level={level}>{block.done}</Sub>
      <ul className="rise-ul">{block.items.map((item, i) => <li key={i}><Rich html={item.text} links={links} inline /> <span className="rise-cat">Category: {block.categories[item.category]}</span></li>)}</ul>
      <button type="button" className="rise-pill rise-pill--plain" onClick={() => { setAt(0); setMessage(""); }}>Sort again</button>
    </div> : <div role="group" aria-label={block.heading || "Sorting activity"}>
      <p className="rise-label">Item {at + 1} of {block.items.length}</p>
      <div className="rise-card rise-sort-card"><Rich html={block.items[at].text} links={links} inline /></div>
      <p className="rise-label">Choose a category</p>
      <div className="rise-bins">{block.categories.map((category, i) => <button key={i} type="button" className="rise-bin" onClick={() => place(i)}>{category}</button>)}</div>
    </div>}
    <p className="rise-sort-msg" role="status" aria-live="polite">{message}</p>
  </Section>;
}

/* A situation from the course with the course's own response to each choice. Every choice can be read. */
function Scenario({ block, links }: { block: Of<"scenario">; links?: RichLinks }) {
  const [choice, setChoice] = useState<number | null>(null);
  const chosen = choice === null ? undefined : block.options[choice];
  return <Section className="rise-band rise-screen"><div className="rise-card rise-scen">
    <h2>{block.title}</h2>
    <Rich html={block.setup} links={links} />
    <div role="group" aria-label="Your choice" className="rise-scen-ask">
      <p className="rise-q"><Rich html={block.question} links={links} inline /></p>
      <div className="rise-opts">{block.options.map((option, i) => <button key={i} type="button" aria-pressed={choice === i} onClick={() => setChoice(i)}><Rich html={option.text} links={links} inline /></button>)}</div>
    </div>
    <div className="rise-fb" role="status" aria-live="polite">{chosen ? <div className={chosen.best ? "is-match" : "is-other"}>
      <p className="rise-fb-h">Response to this choice{chosen.best ? " (the course’s recommended response)" : ""}</p>
      <Rich html={chosen.feedback} links={links} />
    </div> : null}</div>
  </div></Section>;
}
