"use client";

import { APPLICATIONS, applicationOf, type Application } from "@/lib/courses/engine/packages";
import { useId, useState, type ReactNode } from "react";
import { countedPhoto, type CoverLayout } from "@/lib/courses/schema";
import type { Target } from "@/lib/courses/builder/draft";
import { carriedName, carriedParts, STARTER } from "@/lib/courses/builder/draft";
import { titleNotes } from "@/lib/courses/builder/checks";
import { LESSON_PATTERNS, patternBlocks, patternName, type LessonPattern } from "@/lib/courses/builder/patterns";
import { focusSoon, useBuilder } from "./context";
import { useDialog } from "./dialogs";
import { Count, Items, Parts, PhotoField, Words } from "./fields";
import type { Field } from "@/lib/courses/builder/kinds";
import { NotesFor } from "./notes";
import { PasteBox, type Pasted } from "./paste-box";

const COURSE: Target = { at: "course" };
const SOURCES: Field[] = [{
  type: "list", key: "sources", label: "Sources and further reading", item: "Source", min: 0, help: "Shown under Sources and further reading.",
  starter: () => ({ title: STARTER.sourceTitle, href: "/learn", note: STARTER.sourceNote }),
  fields: [
    { type: "line", key: "title", label: "Name of the source" },
    { type: "address", key: "href", label: "Address", help: "An address on this site, starting with /, or a full address starting with https://." },
    { type: "area", key: "note", label: "What a person will find there" },
  ],
}];

/** How the first page shows the cover. No color or font is chosen here: the course keeps the application’s look. */
const LAYOUTS: { value: CoverLayout; label: string; help: string }[] = [
  { value: "beside", label: "Photograph beside the title", help: "The title and summary on one side, the photograph on the other." },
  { value: "above", label: "Photograph across the top", help: "The photograph across the page, with the title and summary below it." },
  { value: "none", label: "No photograph", help: "The title and summary alone. A photograph chosen below is kept for later." },
];

/** The course outline: what the course is, its lessons in order, and the sections that group them. */
export function Outline({ onOpen, onDelete }: { onOpen: (lesson: string) => void; onDelete: (lesson: string) => void }) {
  const { draft, edit, say } = useBuilder();
  const course = draft.course;
  const id = useId();
  const carried = carriedParts(draft);
  const used = new Set<string>();
  const length = [...course.title.trim()].length;
  const layout = course.coverLayout ?? "beside";

  return <div className="cb-outline">
    <section aria-labelledby={`${id}-details`}>
      <h2 id={`${id}-details`}>Course details</h2>
      <Words target={COURSE} path={["title"]} value={course.title} label="Course title" look="title"
        help={[`${length} ${length === 1 ? "character" : "characters"}. Shown on the cover when there is no short name, and as the course’s name in a learning system.`, ...titleNotes(course.title)].join(" ")} />
      <Words target={COURSE} path={["shortTitle"]} value={course.shortTitle} label="Short name for the cover and lesson list" optional
        help="Shown on the cover and above the lesson list. Leave it empty to show the course title there." />
      <Words target={COURSE} path={["summary"]} value={course.summary} label="Summary" long help="Shown on the cover, under the title." />
      <Items target={COURSE} path={["description"]} label="About the course" item="Paragraph" min={1} count={course.description.length} starter={() => "Describe the course: who it is for and what it covers."}
        help="Shown under About the course.">
        {index => <Words target={COURSE} path={["description", index]} value={course.description[index]} label={`Paragraph ${index + 1}`} long list={{ path: ["description"], list: course.description, index, part: [], item: "Paragraph" }} />}
      </Items>
      <Items target={COURSE} path={["outcomes"]} label="What a person will be able to do" item="Outcome" min={1} count={course.outcomes.length} starter={() => "Name one thing a person can do after this course."}
        help="Shown under Learning objectives.">
        {index => <Words target={COURSE} path={["outcomes", index]} value={course.outcomes[index]} label={`Outcome ${index + 1}`} long list={{ path: ["outcomes"], list: course.outcomes, index, part: [], item: "Outcome" }} />}
      </Items>
      <fieldset className="cb-list cb-layouts">
        <legend>Cover layout</legend>
        {LAYOUTS.map(option => <div key={option.value} className="cb-choice">
          <input type="radio" id={`${id}-layout-${option.value}`} name={`${id}-layout`} value={option.value} checked={layout === option.value} aria-describedby={`${id}-layout-${option.value}-help`}
            onChange={() => {
              const result = edit({ type: "set", target: COURSE, path: ["coverLayout"], value: option.value === "beside" ? undefined : option.value });
              say(result.ok ? `Cover layout: ${option.label.toLowerCase()}.` : result.message);
            }} />
          <label htmlFor={`${id}-layout-${option.value}`}>{option.label}</label>
          <p className="cb-help" id={`${id}-layout-${option.value}-help`}>{option.help}</p>
        </div>)}
      </fieldset>
      <fieldset className="cb-list cb-layouts">
        <legend>Application this course is for</legend>
        {(Object.keys(APPLICATIONS) as Application[]).map(option => <div key={option} className="cb-choice">
          <input type="radio" id={`${id}-for-${option}`} name={`${id}-for`} value={option} checked={applicationOf(course) === option} aria-describedby={`${id}-for-${option}-help`}
            onChange={() => {
              const result = edit({ type: "set", target: COURSE, path: ["application"], value: option === "dsd" ? undefined : option });
              say(result.ok ? `This course is for ${APPLICATIONS[option].name}.` : result.message);
            }} />
          <label htmlFor={`${id}-for-${option}`}>{APPLICATIONS[option].name}</label>
          <p className="cb-help" id={`${id}-for-${option}-help`}>The published course says {APPLICATIONS[option].name}, {APPLICATIONS[option].organization} at the top, and its links to the application open {APPLICATIONS[option].address.replace("https://", "")}.</p>
        </div>)}
      </fieldset>
      <fieldset className="cb-list" id="cb-cover" tabIndex={-1}>
        <legend>Cover photograph</legend>
        <PhotoField target={COURSE} path={["cover"]} value={course.cover} used={used} name="Cover photograph" removable
          set={photo => { const r = edit({ type: "cover", photo }); return { ok: r.ok, message: r.message }; }} />
      </fieldset>
      <Parts target={COURSE} base={[]} value={course as unknown as Record<string, unknown>} fields={SOURCES} root={{}} name="course" />
      {carried.length ? <p className="cb-help">This course also carries parts the builder does not edit: {carried.map(carriedName).join("; ")}. They are kept exactly as they are, and a copy of the course leaves them out.</p> : null}
    </section>

    <Lessons onOpen={onOpen} onDelete={onDelete} />
  </div>;
}

/** Where a lesson can be moved to, as Move to lists them: "Position 5, after “Who to ask”". */
export function placesFor(course: { sections: string[]; lessons: { id: string; title: string; section: string }[] }, lesson: string): { value: string; label: string }[] {
  const others = course.lessons.filter(item => item.id !== lesson);
  const own = course.lessons.find(item => item.id === lesson)?.section;
  const places: { value: string; label: string }[] = [];
  for (let i = 0; i <= others.length; i++) {
    const before = others[i - 1], after = others[i];
    const sections = [...new Set([before?.section, after?.section].filter((name): name is string => Boolean(name)))];
    for (const section of sections) {
      const label = before && before.section === section ? `Position ${i + 1}, after “${before.title}”` : `Position ${i + 1}, first in “${section}”`;
      places.push({ value: `${i}|${section}`, label });
    }
  }
  // A section none of the other lessons are in: the lesson goes where the section's place in the outline puts it.
  for (const section of course.sections) if (section !== own && !others.some(item => item.section === section) && !places.some(place => place.value.endsWith(`|${section}`))) places.push({ value: `-|${section}`, label: `In “${section}”` });
  return places;
}

type AddLessonAt = { index: number; section: string; where: string } | null;

/** Adding a lesson at one place: blank, from a starting pattern, or from pasted text. */
function AddLessonDialog({ at, onClose }: { at: AddLessonAt; onClose: () => void }) {
  const { draft, edit, say } = useBuilder();
  const id = useId();
  const { dialog, giveBack } = useDialog(Boolean(at), `[id="${id}-title"]`);
  const [title, setTitle] = useState("");
  const [pattern, setPattern] = useState<LessonPattern | "paste">("blank");
  const [pasted, setPasted] = useState<Pasted | null>(null);
  const [problem, setProblem] = useState("");
  const usesTool = draft.course.lessons.some(lesson => lesson.blocks.some(entry => entry.block.kind === "useAtWork"));
  function add() {
    if (!at) return;
    if (pattern === "paste" && !pasted) { setProblem("Paste some text first, or choose another way to start."); return; }
    const blocks = pattern === "paste" ? pasted!.blocks : patternBlocks(pattern, draft.course);
    const name = title.trim() || (pattern === "blank" || pattern === "paste" ? "New lesson" : patternName(pattern));
    const result = edit({ type: "addLesson", title: name, index: at.index, section: at.section, blocks });
    if (!result.ok) { setProblem(result.message); return; }
    const added = result.draft.course.lessons[at.index];
    dialog.current?.close();
    say(`Lesson ${at.index + 1} added: “${added.title}”, in “${added.section}”, with ${added.blocks.length} ${added.blocks.length === 1 ? "block" : "blocks"}.`);
    focusSoon(`[data-fid="${CSS.escape(`lesson/${added.id}//title`)}"]`);
  }
  return <dialog ref={dialog} className="cb-dialog" aria-labelledby={`${id}-heading`} onClose={() => { giveBack(); setTitle(""); setPattern("blank"); setPasted(null); setProblem(""); onClose(); }}>
    {at ? <>
    <div className="cb-dialog-head">
      <h2 id={`${id}-heading`}>Add a lesson</h2>
      <button type="button" className="cb-small" onClick={() => dialog.current?.close()}>Close</button>
    </div>
    {at ? <p>It goes {at.where}, in the section “{at.section}”.</p> : null}
    <div className="cb-field">
      <label htmlFor={`${id}-title`}>Title of the lesson<span className="cb-optional"> (optional)</span></label>
      <input id={`${id}-title`} type="text" className="cb-words" value={title} onChange={event => setTitle(event.target.value)} aria-describedby={`${id}-title-help`} />
      <p className="cb-help" id={`${id}-title-help`}>Leave it empty to name it in the outline afterwards.</p>
    </div>
    <fieldset className="cb-list cb-patterns">
      <legend>Start with</legend>
      {LESSON_PATTERNS.map(option => <div key={option.id} className="cb-choice">
        <input type="radio" id={`${id}-${option.id}`} name={`${id}-pattern`} value={option.id} checked={pattern === option.id} onChange={() => setPattern(option.id)} aria-describedby={`${id}-${option.id}-about`} />
        <label htmlFor={`${id}-${option.id}`}>{option.name}</label>
        <p className="cb-help" id={`${id}-${option.id}-about`}>{option.id === "work" && !usesTool ? "Text, numbered steps and a download. This course does not link to the analysis tool, so no link is added." : option.about}</p>
      </div>)}
      <div className="cb-choice">
        <input type="radio" id={`${id}-paste`} name={`${id}-pattern`} value="paste" checked={pattern === "paste"} onChange={() => setPattern("paste")} aria-describedby={`${id}-paste-about`} />
        <label htmlFor={`${id}-paste`}>Start a lesson from pasted text</label>
        <p className="cb-help" id={`${id}-paste-about`}>Paste text from a document or a web page. Its headings, paragraphs and lists become blocks.</p>
      </div>
    </fieldset>
    {pattern === "paste" ? <PasteBox kinds={false} onChange={setPasted} /> : null}
    {pattern !== "blank" && pattern !== "paste" ? <p className="cb-help">The starter words are listed in the checks until you replace them.</p> : null}
    {problem ? <p className="cb-problem" role="alert">{problem}</p> : null}
    <div className="cb-row"><button type="button" className="cb-small cb-strong" data-tool="add-lesson" onClick={add}>Add the lesson</button></div>
    </> : null}
  </dialog>;
}

type AddSectionAt = { at: number; end: boolean; where: string } | null;

/** A new section: from a lesson to the end of its section, or at the end of the course with a first lesson. */
function AddSectionDialog({ at, onClose }: { at: AddSectionAt; onClose: () => void }) {
  const { edit, say } = useBuilder();
  const id = useId();
  const { dialog, giveBack } = useDialog(Boolean(at), `[id="${id}-name"]`);
  const [name, setName] = useState("");
  const [lesson, setLesson] = useState("");
  const [problem, setProblem] = useState("");
  function add() {
    if (!at) return;
    const result = edit({ type: "addSection", name, at: at.at, ...(at.end ? { lesson: lesson.trim() || "New lesson" } : {}) });
    if (!result.ok) { setProblem(result.message); return; }
    dialog.current?.close();
    const first = result.draft.course.lessons[at.at];
    const moved = result.draft.course.lessons.filter(item => item.section === name.trim()).length;
    say(`Section added: “${name.trim()}”. It starts at lesson ${at.at + 1}, “${first.title}”, and has ${moved} ${moved === 1 ? "lesson" : "lessons"}.`);
    focusSoon(`[data-section-name="${CSS.escape(name.trim())}"] input`);
  }
  return <dialog ref={dialog} className="cb-dialog" aria-labelledby={`${id}-heading`} onClose={() => { giveBack(); setName(""); setLesson(""); setProblem(""); onClose(); }}>
    {at ? <>
    <div className="cb-dialog-head">
      <h2 id={`${id}-heading`}>Add a section</h2>
      <button type="button" className="cb-small" onClick={() => dialog.current?.close()}>Close</button>
    </div>
    {at ? <p>{at.end ? "It goes at the end of the course, with a first lesson." : `It starts ${at.where}. That lesson and the ones after it in its section move into the new section.`}</p> : null}
    <div className="cb-field"><label htmlFor={`${id}-name`}>Name of the section</label><input id={`${id}-name`} type="text" className="cb-words" value={name} onChange={event => setName(event.target.value)} /></div>
    {at?.end ? <div className="cb-field"><label htmlFor={`${id}-lesson`}>Title of its first lesson</label><input id={`${id}-lesson`} type="text" className="cb-words" value={lesson} onChange={event => setLesson(event.target.value)} /></div> : null}
    {problem ? <p className="cb-problem" role="alert">{problem}</p> : null}
    <div className="cb-row"><button type="button" className="cb-small cb-strong" onClick={add}>Add the section</button></div>
    </> : null}
  </dialog>;
}

/** One lesson in the outline, with its tools. */
function LessonRow({ index, onOpen, onDelete, after }: { index: number; onOpen: (lesson: string) => void; onDelete: (lesson: string) => void; after?: ReactNode }) {
  const { draft, edit, say } = useBuilder();
  const id = useId();
  const course = draft.course;
  const lesson = course.lessons[index];
  const [to, setTo] = useState("");
  const target: Target = { at: "lesson", lesson: lesson.id };
  const name = `lesson ${index + 1}, ${lesson.title}`;
  const sectionAt = course.sections.indexOf(lesson.section);
  const first = index === 0 && sectionAt <= 0, last = index === course.lessons.length - 1 && sectionAt >= course.sections.length - 1;
  const titleOf = (lessonId: string) => `[data-fid="${CSS.escape(`lesson/${lessonId}//title`)}"]`;
  function said(result: { ok: boolean; message: string; draft: typeof draft }, what: string) {
    if (!result.ok) { say(result.message); return null; }
    const at = result.draft.course.lessons.findIndex(item => item.id === lesson.id);
    const now = result.draft.course.lessons[at];
    const crossed = now.section !== lesson.section ? `, into the section “${now.section}”` : `, in “${now.section}”`;
    say(`Lesson ${what}. It is now lesson ${at + 1} of ${result.draft.course.lessons.length}${crossed}.`);
    return at;
  }
  function move(by: -1 | 1) {
    const at = said(edit({ type: "moveLesson", lesson: lesson.id, by }), `moved ${by < 0 ? "up" : "down"}`);
    if (at !== null) focusSoon(`[data-lesson-id="${CSS.escape(lesson.id)}"] [data-tool="${by < 0 ? "up" : "down"}"]`, `[data-lesson-id="${CSS.escape(lesson.id)}"] [data-tool="open"]`);
  }
  function moveTo() {
    if (!to) { say(`Choose where to move ${name} first.`); return; }
    const [place, section] = [to.split("|")[0], to.slice(to.indexOf("|") + 1)];
    const at = said(edit({ type: "placeLesson", lesson: lesson.id, section, ...(place === "-" ? {} : { index: Number(place) }) }), "moved");
    if (at !== null) { setTo(""); focusSoon(`[data-lesson-id="${CSS.escape(lesson.id)}"] [data-tool="move-to"]`); }
  }
  function duplicate() {
    const result = edit({ type: "duplicateLesson", lesson: lesson.id });
    if (!result.ok) { say(result.message); return; }
    const copy = result.draft.course.lessons[index + 1];
    say(`Lesson ${index + 1} duplicated. The copy is lesson ${index + 2}, “${copy.title}”.${lesson.blocks.some(entry => countedPhoto(entry.block)) ? " Its photograph blocks wait for photographs of their own: each is used once in a course." : ""}`);
    focusSoon(titleOf(copy.id));
  }
  return <li data-lesson-row={index} data-lesson-id={lesson.id} value={index + 1}>
    <span className="cb-number" aria-hidden="true">{index + 1}</span>
    <div className="cb-lesson-row">
      <Words target={target} path={["title"]} value={lesson.title} label={`Title of lesson ${index + 1}`} look="heading" />
      <div className="cb-row">
        <Count target={target} path={["minutes"]} value={lesson.minutes} label={`Minutes, lesson ${index + 1}`} min={1} />
        <p className="cb-count">{lesson.blocks.length} {lesson.blocks.length === 1 ? "block" : "blocks"}</p>
        <div className="cb-field cb-short cb-move-to">
          <label htmlFor={`${id}-to`}>Move to<span className="cb-visually-hidden">: {name}</span></label>
          <select id={`${id}-to`} value={to} onChange={event => setTo(event.target.value)}>
            <option value="">Where it is now (position {index + 1})</option>
            {placesFor(course, lesson.id).filter(option => option.value !== `${index}|${lesson.section}`).map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </div>
        <button type="button" className="cb-small" data-tool="move-to" aria-label={`Move ${name} to the chosen place`} onClick={moveTo}>Move</button>
      </div>
      <div className="cb-tools" role="group" aria-label={`Lesson ${index + 1}, ${lesson.title}`}>
        <button type="button" className="cb-small cb-strong" data-tool="open" aria-label={`Open lesson ${index + 1}, ${lesson.title}`} onClick={() => onOpen(lesson.id)}>Open lesson</button>
        <button type="button" className="cb-small" data-tool="up" aria-disabled={first || undefined} aria-label={`Move up: lesson ${index + 1}, ${lesson.title}`} onClick={() => { if (!first) move(-1); }}>Move up</button>
        <button type="button" className="cb-small" data-tool="down" aria-disabled={last || undefined} aria-label={`Move down: lesson ${index + 1}, ${lesson.title}`} onClick={() => { if (!last) move(1); }}>Move down</button>
        <button type="button" className="cb-small" data-tool="duplicate" aria-label={`Duplicate: lesson ${index + 1}, ${lesson.title}`} onClick={duplicate}>Duplicate</button>
        <button type="button" className="cb-small" data-tool="delete" aria-label={`Delete: lesson ${index + 1}, ${lesson.title}`} onClick={() => onDelete(lesson.id)}>Delete</button>
      </div>
      <NotesFor lesson={lesson.id} place={name} />
    </div>
    {after ? <div className="cb-between">{after}</div> : null}
  </li>;
}

/** The lessons as one ordered outline: each section, its name and tools, and its lessons beneath it. */
function Lessons({ onOpen, onDelete }: { onOpen: (lesson: string) => void; onDelete: (lesson: string) => void }) {
  const { draft, edit, say } = useBuilder();
  const id = useId();
  const course = draft.course;
  const [lessonAt, setLessonAt] = useState<AddLessonAt>(null);
  const [sectionAt, setSectionAt] = useState<AddSectionAt>(null);
  // Runs of lessons in one section. A course that keeps the outline's rule has one run for each section.
  const runs: { section: string; lessons: number[] }[] = [];
  course.lessons.forEach((lesson, i) => {
    const last = runs.at(-1);
    if (last && last.section === lesson.section) last.lessons.push(i); else runs.push({ section: lesson.section, lessons: [i] });
  });
  const empty = course.sections.filter(name => !course.lessons.some(lesson => lesson.section === name));
  const lessonName = (i: number) => `lesson ${i + 1}, ${course.lessons[i].title}`;

  function moveSection(index: number, by: -1 | 1) {
    const name = course.sections[index];
    const result = edit({ type: "moveSection", index, by });
    if (!result.ok) { say(result.message); return; }
    const lessons = result.draft.course.lessons.filter(lesson => lesson.section === name).length;
    say(`Section “${name}” moved ${by < 0 ? "up" : "down"}, with its ${lessons === 1 ? "lesson" : `${lessons} lessons`}. It is now section ${index + by + 1} of ${course.sections.length}.`);
    focusSoon(`[data-section-name="${CSS.escape(name)}"] [data-tool="${by < 0 ? "up" : "down"}"]`, `[data-section-name="${CSS.escape(name)}"] input`);
  }
  function removeSection(index: number) {
    const name = course.sections[index];
    const result = edit({ type: "removeSection", index });
    if (!result.ok) { say(result.message); return; }
    const into = result.draft.course.sections[Math.max(0, index - 1)];
    say(`Section “${name}” removed. Its lessons are now in “${into}”. Undo brings it back.`);
    focusSoon(`[data-section-name="${CSS.escape(into)}"] input`);
  }
  const addLessonHere = (index: number, section: string, where: string, label: string) =>
    <button type="button" className="cb-small" data-add-lesson={index} aria-label={label} onClick={() => setLessonAt({ index, section, where })}>Add a lesson here</button>;
  const sectionHead = (name: string, key: string) => {
    const index = course.sections.indexOf(name);
    return <div className="cb-section-head" data-section-name={name} key={key}>
      <Words target={COURSE} path={["sections", index]} value={name} label={`Name of section ${index + 1}`} look="heading" action={value => ({ type: "renameSection", index, name: value })} />
      <div className="cb-tools" role="group" aria-label={`Section ${index + 1}, ${name}`}>
        <button type="button" className="cb-small" data-tool="up" aria-disabled={index === 0 || undefined} aria-label={`Move up: section ${index + 1}, ${name}, with its lessons`} onClick={() => { if (index > 0) moveSection(index, -1); }}>Move up</button>
        <button type="button" className="cb-small" data-tool="down" aria-disabled={index === course.sections.length - 1 || undefined} aria-label={`Move down: section ${index + 1}, ${name}, with its lessons`} onClick={() => { if (index < course.sections.length - 1) moveSection(index, 1); }}>Move down</button>
        {course.sections.length > 1 ? <button type="button" className="cb-small" data-tool="remove" aria-label={`Remove: section ${index + 1}, ${name}. Its lessons join the section ${index ? "before" : "after"} it`} onClick={() => removeSection(index)}>Remove</button> : null}
      </div>
    </div>;
  };

  return <section aria-labelledby={`${id}-lessons`}>
    <h2 id={`${id}-lessons`}>Lessons and sections</h2>
    <p className="cb-help">Sections group the lessons in the learner’s menu, in this order, each with its lessons beneath it. Moving a lesson past a section’s name moves it into that section; moving a section moves its lessons with it.</p>
    <ol className="cb-outline-list">
      {runs.map((run, r) => <li key={`${run.section}-${r}`} className="cb-outline-section" aria-label={`Section: ${run.section}`}>
        {sectionHead(run.section, `${run.section}-${r}`)}
        <div className="cb-add-here">{addLessonHere(run.lessons[0], run.section, `at the top of “${run.section}”`, `Add a lesson here, at the top of the section “${run.section}”`)}</div>
        <ol className="cb-lessons" start={run.lessons[0] + 1}>
          {run.lessons.map((i, n) => <LessonRow key={course.lessons[i].id} index={i} onOpen={onOpen} onDelete={onDelete} after={n < run.lessons.length - 1 ? <>
            {addLessonHere(i + 1, run.section, `after ${lessonName(i)}`, `Add a lesson here, after ${lessonName(i)}`)}
            <button type="button" className="cb-small" data-add-section={i + 1} aria-label={`Add a section here, after ${lessonName(i)}`} onClick={() => setSectionAt({ at: i + 1, end: false, where: `at ${lessonName(i + 1)}` })}>Add a section here</button>
          </> : undefined} />)}
        </ol>
        <div className="cb-add-here">{addLessonHere(run.lessons.at(-1)! + 1, run.section, `at the end of “${run.section}”`, `Add a lesson here, at the end of the section “${run.section}”`)}</div>
      </li>)}
      {empty.map(name => <li key={`empty-${name}`} className="cb-outline-section" aria-label={`Section: ${name}`}>
        {sectionHead(name, `empty-${name}`)}
        <p className="cb-help">No lessons in this section yet. Remove it, or move a lesson into it with Move to.</p>
      </li>)}
    </ol>
    <div className="cb-row cb-outline-end">
      <button type="button" className="cb-small" data-tool="add-section-end" onClick={() => setSectionAt({ at: course.lessons.length, end: true, where: "at the end of the course" })}>Add a section at the end</button>
    </div>
    <AddLessonDialog at={lessonAt} onClose={() => setLessonAt(null)} />
    <AddSectionDialog at={sectionAt} onClose={() => setSectionAt(null)} />
  </section>;
}
