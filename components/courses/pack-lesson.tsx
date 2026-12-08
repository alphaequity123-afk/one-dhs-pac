"use client";

import Link from "next/link";
import { useEffect, useId, useState, type ReactNode } from "react";
import { CourseImage } from "@/components/courses/course-media";
import type { CourseBlock, CourseLesson } from "@/lib/courses/types";

/**
 * One lesson of a course moved from the original One DSD app (zone retirement phase 2 part B). Same activities as
 * the original: knowledge checks, sorting, situations to try, tabs, flashcards and examples to download. Answers and
 * progress stay in this browser (localStorage, the same keys as the original app), never on a server.
 * Lesson markup was sanitized when the data were written (scripts/zone/export-courses.mjs).
 */
type State = { schemaVersion: 1; fields: Record<string, string>; submitted: Record<string, boolean>; completed: boolean };
const blank = (): State => ({ schemaVersion: 1, fields: {}, submitted: {}, completed: false });
function validState(value: unknown): value is State {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const state = value as State;
  return state.schemaVersion === 1 && typeof state.completed === "boolean" && !!state.fields && typeof state.fields === "object" && !!state.submitted && typeof state.submitted === "object"
    && Object.values(state.fields).every(item => typeof item === "string") && Object.values(state.submitted).every(item => typeof item === "boolean");
}
export const lessonStorageKey = (courseId: string, lessonId: string) => `pac-course:${courseId}:${lessonId}`;
export const resumeStorageKey = (courseId: string) => `pac-course-resume:${courseId}`;

function Rich({ text }: { text: string }) {
  const bare = !/<(?:p|ul|ol|h[1-6]|blockquote)\b/i.test(text);
  return <div className="course-rich" dangerouslySetInnerHTML={{ __html: bare && text.length > 300 ? `<p>${text}</p>` : text }} />;
}
const plain = (html: string) => html.replace(/<[^>]*>/g, "");
const CLOSING = /^(continue your learning|put this lesson into practice|put this lesson to work)$/i;

function TabList({ id, label, labels, selected, choose }: { id: string; label: string; labels: string[]; selected: number; choose: (index: number) => void }) {
  return <div role="tablist" aria-label={label} className="course-tablist">{labels.map((text, i) => <button key={i} type="button" role="tab" id={`${id}-tab-${i}`} aria-controls={`${id}-panel-${i}`} aria-selected={selected === i} tabIndex={selected === i ? 0 : -1}
    onClick={() => choose(i)}
    onKeyDown={event => {
      const count = labels.length;
      const next = event.key === "ArrowRight" ? (i + 1) % count : event.key === "ArrowLeft" ? (i + count - 1) % count : event.key === "Home" ? 0 : event.key === "End" ? count - 1 : undefined;
      if (next !== undefined) { event.preventDefault(); choose(next); document.getElementById(`${id}-tab-${next}`)?.focus(); }
    }}>{text}</button>)}</div>;
}

export function PackLesson({ courseId, courseTitle, lesson, number, count, previous, next }: { courseId: string; courseTitle: string; lesson: CourseLesson; number: number; count: number; previous?: string; next?: string }) {
  const overview = `/courses/${courseId}`;
  const [state, setState] = useState<State>(blank);
  const [loaded, setLoaded] = useState(false);
  const [message, setMessage] = useState("");
  const uid = useId();
  const storageKey = lessonStorageKey(courseId, lesson.id);
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try { const raw = localStorage.getItem(storageKey); if (raw) { const saved: unknown = JSON.parse(raw); if (!validState(saved)) throw new Error("invalid"); setState(saved); } }
      catch { setMessage("Your saved progress could not be opened. You can still work through this lesson."); }
      setLoaded(true);
    });
    return () => { active = false; };
  }, [storageKey]);
  function save(nextState: State) {
    setState(nextState);
    try { localStorage.setItem(storageKey, JSON.stringify(nextState)); localStorage.setItem(resumeStorageKey(courseId), lesson.id); setMessage("Saved in this browser."); }
    catch { setMessage("Your progress could not be saved. You can continue while this page is open."); }
  }
  const field = (key: string, value: string) => save({ ...state, fields: { ...state.fields, [key]: value }, submitted: { ...state.submitted, [key]: false } });
  const submit = (key: string) => save({ ...state, submitted: { ...state.submitted, [key]: true } });
  const reset = (key: string) => save({ ...state, fields: { ...state.fields, [key]: "" }, submitted: { ...state.submitted, [key]: false } });
  function downloadExample(text: string, index: number) {
    let url: string | undefined;
    try {
      url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
      const link = document.createElement("a"); link.href = url; link.download = `${courseId}-${lesson.id}-${index}.txt`; document.body.appendChild(link); link.click(); link.remove();
      setMessage("Your download has started.");
    } catch { setMessage("The download could not start. You can copy the example shown above."); }
    finally { if (url) { const pending = url; setTimeout(() => URL.revokeObjectURL(pending), 1000); } }
  }

  function render(block: CourseBlock, index: number): ReactNode {
    const key = `block-${index}`, inputId = `${uid}-${key}`;
    switch (block.type) {
      case "text": return <section>{block.heading ? <h2>{block.heading}</h2> : null}<Rich text={block.body} /></section>;
      case "image": return block.withheld ? (block.caption ? <p className="course-image-note">{block.caption}</p> : null) : <CourseImage src={block.src} alt={block.alt} caption={block.caption ?? ""} />;
      case "statement": return <aside className="course-statement"><Rich text={block.body} /></aside>;
      case "quote": return <blockquote><Rich text={block.text} />{block.cite ? <cite>{block.cite}</cite> : null}</blockquote>;
      case "list": { const List = block.ordered ? "ol" : "ul"; return <section>{block.heading ? <h2>{block.heading}</h2> : null}<List>{block.items.map((item, i) => <li key={i}><Rich text={item} /></li>)}</List></section>; }
      case "leaderMove": return <section><h2>{block.heading ?? "Put it into practice"}</h2><h3>What you can change</h3><Rich text={block.control} /><h3>What to watch for</h3><Rich text={block.failure} /><h3>Your next step</h3><Rich text={block.next} /></section>;
      case "accordion": return <section>{block.heading ? <h2>{block.heading}</h2> : null}{block.items.map((item, i) => <details key={i}><summary>{plain(item.title)}</summary><Rich text={item.body} /></details>)}</section>;
      case "flashcards": return <section>{block.heading ? <h2>{block.heading}</h2> : null}<div className="course-flashcards">{block.cards.map((card, i) => <details key={i}><summary>{plain(card.front)}</summary><Rich text={card.back} /></details>)}</div></section>;
      case "tabs": {
        const saved = Number(state.fields[key] ?? 0), selected = Number.isInteger(saved) && saved >= 0 && saved < block.tabs.length ? saved : 0;
        return <section>{block.heading ? <h2>{block.heading}</h2> : null}
          <TabList id={inputId} label={block.heading ? plain(block.heading) : "Explore perspectives"} labels={block.tabs.map(tab => plain(tab.label))} selected={selected} choose={i => field(key, String(i))} />
          {block.tabs.map((tab, i) => <div key={i} role="tabpanel" id={`${inputId}-panel-${i}`} aria-labelledby={`${inputId}-tab-${i}`} hidden={selected !== i}><Rich text={tab.body} /></div>)}</section>;
      }
      case "timeline": return <section>{block.heading ? <h2>{block.heading}</h2> : null}<ol className="course-timeline">{block.events.map((event, i) => <li key={i}><h3>{event.year}: {plain(event.title)}</h3><Rich text={event.body} /></li>)}</ol></section>;
      case "knowledgeCheck": {
        const chosen = state.fields[key], checked = state.submitted[key], correct = block.options[Number(chosen)]?.correct;
        return <fieldset className="course-check"><legend>{plain(block.question)}</legend>
          {block.options.map((option, i) => <label key={i} className="course-choice"><input type="radio" name={inputId} checked={chosen === String(i)} onChange={() => field(key, String(i))} /><Rich text={option.text} /></label>)}
          <div className="course-buttons"><button type="button" disabled={!loaded || !chosen} onClick={() => submit(key)}>Check answer</button><button type="button" onClick={() => reset(key)}>Try again</button></div>
          <div role="status">{checked ? <Rich text={correct ? block.feedbackCorrect : block.feedbackIncorrect} /> : null}</div></fieldset>;
      }
      case "sorting": {
        const selections = block.items.map((_, i) => state.fields[`${key}-${i}`] ?? "");
        return <fieldset className="course-check"><legend>{block.heading ? plain(block.heading) : "Match each example"}</legend>
          {block.items.map((item, i) => <div className="course-sort" key={i}><label htmlFor={`${inputId}-${i}`}><Rich text={item.text} /></label>
            <select id={`${inputId}-${i}`} value={selections[i]} onChange={event => save({ ...state, fields: { ...state.fields, [`${key}-${i}`]: event.target.value }, submitted: { ...state.submitted, [key]: false } })}>
              <option value="">Choose a category</option>{block.categories.map(category => <option key={category}>{category}</option>)}</select>
            {state.submitted[key] ? <span role="status">{selections[i] === item.category ? "That fits." : `Consider: ${item.category}`}</span> : null}</div>)}
          <div className="course-buttons"><button type="button" disabled={!loaded || selections.some(value => !value)} onClick={() => submit(key)}>Check matches</button>
            <button type="button" onClick={() => save({ ...state, fields: { ...state.fields, ...Object.fromEntries(block.items.map((_, i) => [`${key}-${i}`, ""])) }, submitted: { ...state.submitted, [key]: false } })}>Reset</button></div></fieldset>;
      }
      case "artifact": return <section><h2>{plain(block.title)}</h2><Rich text={block.summary} />{block.fields.map((item, i) => <p className="course-note" key={i}><strong>{plain(item.label)}</strong> {plain(item.value)}</p>)}<Rich text={block.action} />
        <button type="button" onClick={() => downloadExample(plain(block.title) + "\n\n" + block.fields.map(item => `${plain(item.label)}: ${plain(item.value)}`).join("\n\n"), index)}>Download this example</button></section>;
      default: return null;
    }
  }

  // Closing parts share one "Finish this lesson" area with a tab for each part, as in the original.
  const closing = lesson.blocks.flatMap((block, index) => "heading" in block && typeof block.heading === "string" && CLOSING.test(plain(block.heading).trim()) ? [index] : []);
  const finish: Array<{ label: string; body: ReactNode }> = [
    ...(lesson.scenario ? [{ label: "Try a situation", body: <><Rich text={lesson.scenario.context} /><fieldset className="course-check"><legend>{plain(lesson.scenario.prompt)}</legend>
      {lesson.scenario.options.map((option, i) => <label className="course-choice" key={i}><input type="radio" name={`${uid}-scenario`} checked={state.fields.scenario === String(i)} onChange={() => field("scenario", String(i))} /><Rich text={option.label} /></label>)}
      <div className="course-buttons"><button type="button" disabled={!state.fields.scenario} onClick={() => submit("scenario")}>Consider your choice</button><button type="button" onClick={() => reset("scenario")}>Try another response</button></div>
      <div role="status">{state.submitted.scenario ? <Rich text={lesson.scenario.options[Number(state.fields.scenario)]?.response ?? ""} /> : null}</div></fieldset></> }] : []),
    ...(lesson.learning?.takeaways.length ? [{ label: "Carry this forward", body: <><ul>{lesson.learning.takeaways.map((item, i) => <li key={i}><Rich text={item} /></li>)}</ul><Rich text={lesson.learning.evidence} /><Rich text={lesson.learning.appliedNextStep} /></> }] : []),
    ...(lesson.transfer ? [{ label: "Your next step", body: <><Rich text={lesson.transfer.prompt} />{lesson.transfer.options.map((option, i) => <label className="course-choice" key={i}><input type="radio" name={`${uid}-transfer`} checked={state.fields.transfer === String(i)} onChange={() => field("transfer", String(i))} /><Rich text={option} /></label>)}</> }] : []),
    ...closing.map(index => { const block = lesson.blocks[index]; return { label: "heading" in block && block.heading ? plain(block.heading) : "More", body: render(block, index) }; }),
  ];
  const savedFinish = Number(state.fields.finish ?? 0), finishSelected = Number.isInteger(savedFinish) && savedFinish >= 0 && savedFinish < finish.length ? savedFinish : 0;
  const finishId = `${uid}-finish`;

  return <article className="course-lesson" aria-labelledby={`${uid}-title`}>
    <p className="eyebrow">Lesson {number} of {count}{lesson.minutes > 0 ? ` · ${lesson.minutes} minutes` : ""}</p>
    <h1 id={`${uid}-title`}>{plain(lesson.title)}</h1>
    <div className="lede"><Rich text={lesson.summary} /></div>
    <section><h2>What you&apos;ll be able to do</h2><ul>{lesson.objectives.map((objective, i) => <li key={i}>{plain(objective)}</li>)}</ul></section>
    <div className="course-activities">
      {lesson.blocks.map((block, index) => closing.includes(index) ? null : <div key={index} data-course-block={block.type}>{render(block, index)}</div>)}
      {finish.length ? <section className="course-finish" aria-labelledby={`${finishId}-title`}><h2 id={`${finishId}-title`}>Finish this lesson</h2>
        {finish.length > 1 ? <TabList id={finishId} label="Finish this lesson" labels={finish.map(part => part.label)} selected={finishSelected} choose={i => field("finish", String(i))} /> : <h3>{finish[0].label}</h3>}
        {finish.map((part, i) => <div key={i} className="course-finish-panel" role={finish.length > 1 ? "tabpanel" : undefined} id={`${finishId}-panel-${i}`} aria-labelledby={finish.length > 1 ? `${finishId}-tab-${i}` : undefined} hidden={finish.length > 1 && finishSelected !== i}>{part.body}</div>)}
      </section> : null}
    </div>
    <p className="notice" role="note">Your answers and progress are saved only in this browser. Keep personal reflections in your own document.</p>
    <div className="course-buttons">
      <label className="course-choice"><input type="checkbox" checked={state.completed} disabled={!loaded} onChange={event => save({ ...state, completed: event.target.checked })} />Mark this lesson complete</label>
      <button type="button" onClick={() => { if (window.confirm("Clear your answers and progress for this lesson?")) save(blank()); }}>Reset this lesson</button>
    </div>
    <p role="status" className="course-status">{message}</p>
    <nav aria-label="Lesson navigation" className="course-pager">
      {previous ? <Link href={previous} rel="prev">Previous lesson</Link> : <Link href={overview}>Course overview</Link>}
      {next ? <Link href={next} rel="next">Next lesson</Link> : <Link href={overview}>Back to {courseTitle}</Link>}
    </nav>
  </article>;
}
