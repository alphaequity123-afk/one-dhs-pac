"use client";

import { useId, useState } from "react";
import type { Target } from "@/lib/courses/builder/draft";
import { carriedParts, STARTER } from "@/lib/courses/builder/draft";
import { focusSoon, useBuilder } from "./context";
import { Count, Items, Parts, PhotoField, Words } from "./fields";
import type { Field } from "@/lib/courses/builder/kinds";

const COURSE: Target = { at: "course" };
const SOURCES: Field[] = [{
  type: "list", key: "sources", label: "Sources and further reading", item: "Source", min: 0,
  starter: () => ({ title: STARTER.sourceTitle, href: "/learn", note: STARTER.sourceNote }),
  fields: [
    { type: "line", key: "title", label: "Name of the source" },
    { type: "address", key: "href", label: "Address", help: "An address on this site, starting with /, or a full address starting with https://." },
    { type: "area", key: "note", label: "What a person will find there" },
  ],
}];

/** The course outline: what the course is, its lessons in order, and the sections that group them. */
export function Outline({ onOpen, onDelete }: { onOpen: (lesson: string) => void; onDelete: (lesson: string) => void }) {
  const { draft, edit, say } = useBuilder();
  const course = draft.course;
  const [title, setTitle] = useState("");
  const [section, setSection] = useState("");
  const id = useId();
  const carried = carriedParts(draft);
  const used = new Set<string>();

  function addLesson() {
    const result = edit({ type: "addLesson", title });
    say(result.ok ? `Lesson ${course.lessons.length + 1}, ${title.trim()}, added.` : result.message);
    if (result.ok) { setTitle(""); focusSoon(`[data-lesson-row="${course.lessons.length}"] input`); }
    else focusSoon(`#${CSS.escape(id)}-new`);
  }
  function move(lesson: string, index: number, by: -1 | 1) {
    const result = edit({ type: "moveLesson", lesson, by });
    say(result.ok ? `Lesson moved ${by < 0 ? "up" : "down"}. It is now lesson ${index + by + 1} of ${course.lessons.length}.` : result.message);
    if (result.ok) focusSoon(`[data-lesson-row="${index + by}"] [data-tool="${by < 0 ? "up" : "down"}"]`);
  }
  function addSection() {
    const result = edit({ type: "addSection", name: section });
    say(result.ok ? `Section added: ${section.trim()}.` : result.message);
    if (result.ok) setSection("");
  }

  return <div className="cb-outline">
    <section aria-labelledby={`${id}-details`}>
      <h2 id={`${id}-details`}>Course details</h2>
      <Words target={COURSE} path={["title"]} value={course.title} label="Course title" look="title" />
      <Words target={COURSE} path={["shortTitle"]} value={course.shortTitle} label="Short title, shown on the cover and beside the lessons" optional
        help="Leave it empty to show the course title there." />
      <Words target={COURSE} path={["summary"]} value={course.summary} label="Summary, shown beside the cover" long />
      <Items target={COURSE} path={["description"]} label="About the course" item="Paragraph" min={1} count={course.description.length} starter={() => "Describe the course: who it is for and what it covers."}>
        {index => <Words target={COURSE} path={["description", index]} value={course.description[index]} label={`Paragraph ${index + 1}`} long />}
      </Items>
      <Items target={COURSE} path={["outcomes"]} label="What a person will be able to do" item="Outcome" min={1} count={course.outcomes.length} starter={() => "Name one thing a person can do after this course."}>
        {index => <Words target={COURSE} path={["outcomes", index]} value={course.outcomes[index]} label={`Outcome ${index + 1}`} long />}
      </Items>
      <fieldset className="cb-list">
        <legend>Cover photograph</legend>
        <PhotoField target={COURSE} path={["cover"]} value={course.cover} used={used} name="Cover photograph" removable
          set={photo => { const r = edit({ type: "cover", photo }); return { ok: r.ok, message: r.message }; }} />
      </fieldset>
      <Parts target={COURSE} base={[]} value={course as unknown as Record<string, unknown>} fields={SOURCES} root={{}} name="course" />
      {carried.length ? <p className="cb-help">This course also carries parts the builder does not edit ({carried.join(", ")}). They are kept exactly as they are.</p> : null}
    </section>

    <section aria-labelledby={`${id}-lessons`}>
      <h2 id={`${id}-lessons`}>Lessons</h2>
      <ol className="cb-lessons">
        {course.lessons.map((lesson, index) => {
          const target: Target = { at: "lesson", lesson: lesson.id };
          const first = index === 0, last = index === course.lessons.length - 1;
          return <li key={lesson.id} data-lesson-row={index}>
            <span className="cb-number" aria-hidden="true">{index + 1}</span>
            <div className="cb-lesson-row">
              <Words target={target} path={["title"]} value={lesson.title} label={`Title of lesson ${index + 1}`} look="heading" />
              <div className="cb-row">
                <Count target={target} path={["minutes"]} value={lesson.minutes} label="Minutes" min={1} />
                <div className="cb-field cb-short">
                  <label htmlFor={`${id}-section-${lesson.id}`}>Section</label>
                  <select id={`${id}-section-${lesson.id}`} value={lesson.section} onChange={event => edit({ type: "set", target, path: ["section"], value: event.target.value })}>
                    {course.sections.map(name => <option key={name}>{name}</option>)}
                  </select>
                </div>
                <p className="cb-count">{lesson.blocks.length} {lesson.blocks.length === 1 ? "block" : "blocks"}</p>
              </div>
              <div className="cb-tools" role="group" aria-label={`Lesson ${index + 1}, ${lesson.title}`}>
                <button type="button" className="cb-small cb-strong" data-tool="open" aria-label={`Open lesson ${index + 1}, ${lesson.title}`} onClick={() => onOpen(lesson.id)}>Open lesson</button>
                <button type="button" className="cb-small" data-tool="up" aria-disabled={first || undefined} aria-label={`Move up: lesson ${index + 1}, ${lesson.title}`} onClick={() => { if (!first) move(lesson.id, index, -1); }}>Move up</button>
                <button type="button" className="cb-small" data-tool="down" aria-disabled={last || undefined} aria-label={`Move down: lesson ${index + 1}, ${lesson.title}`} onClick={() => { if (!last) move(lesson.id, index, 1); }}>Move down</button>
                <button type="button" className="cb-small" data-tool="delete" aria-label={`Delete: lesson ${index + 1}, ${lesson.title}`} onClick={() => onDelete(lesson.id)}>Delete</button>
              </div>
            </div>
          </li>;
        })}
      </ol>
      <form className="cb-add-line" onSubmit={event => { event.preventDefault(); addLesson(); }}>
        <div className="cb-field"><label htmlFor={`${id}-new`}>Title of a new lesson</label><input id={`${id}-new`} type="text" className="cb-words" value={title} onChange={event => setTitle(event.target.value)} /></div>
        <button type="submit" className="cb-small cb-strong">Add the lesson</button>
      </form>
    </section>

    <section aria-labelledby={`${id}-sections`}>
      <h2 id={`${id}-sections`}>Sections</h2>
      <p className="cb-help">Sections group the lessons in the learner’s menu, in this order.</p>
      <ol className="cb-sections">
        {course.sections.map((name, index) => <li key={index}>
          <Words target={COURSE} path={["sections", index]} value={name} label={`Name of section ${index + 1}`} action={value => ({ type: "renameSection", index, name: value })} />
          {course.sections.length > 1 ? <button type="button" className="cb-small" aria-label={`Remove: section ${index + 1}, ${name}`} onClick={() => {
            const result = edit({ type: "removeSection", index });
            say(result.ok ? `Section removed. Its lessons moved to ${result.draft.course.sections[0]}.` : result.message);
          }}>Remove</button> : null}
        </li>)}
      </ol>
      <form className="cb-add-line" onSubmit={event => { event.preventDefault(); addSection(); }}>
        <div className="cb-field"><label htmlFor={`${id}-new-section`}>Name of a new section</label><input id={`${id}-new-section`} type="text" className="cb-words" value={section} onChange={event => setSection(event.target.value)} /></div>
        <button type="submit" className="cb-small">Add the section</button>
      </form>
    </section>
  </div>;
}
