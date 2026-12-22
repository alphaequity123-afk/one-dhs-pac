"use client";

import type { ReactNode } from "react";
import { pictureAddress, type Portrait, type Recording } from "@/lib/courses/schema";
import type { Step } from "@/lib/courses/builder/conversation";
import { isToAdd, type DraftLesson } from "@/lib/courses/builder/draft";
import { kindEntry, type Field } from "@/lib/courses/builder/kinds";
import { BACKGROUND } from "@/lib/courses/builder/look";
import { useBuilder } from "./context";
import { NotesFor } from "./notes";

/**
 * A copy for review, read and not edited: every word is shown as text, and each lesson and block has its notes for
 * authors. The preview and the checks work as they do for an author.
 */
function Said({ label, children }: { label: string; children: ReactNode }) {
  return <div className="cb-read"><p className="cb-read-label">{label}</p>{children}</div>;
}

function RecordingWords({ value, label }: { value: Recording; label: string }) {
  return <Said label={label}>
    <p><strong>{value.title}</strong>{isToAdd(value.src) ? " (recording still to make)" : ""}</p>
    {value.transcript.map((line, i) => <p key={i}>{line}</p>)}
  </Said>;
}

/** The words of a block, part by part, as its fields name them. */
function Words({ fields, value, root }: { fields: Field[]; value: Record<string, unknown>; root: Record<string, unknown> }) {
  return <>{fields.map(field => {
    const at = value[field.key];
    switch (field.type) {
      case "line": case "area": case "address":
        return at === undefined || at === "" ? null : <Said key={field.key} label={field.label}><p>{String(at)}</p></Said>;
      case "number": case "choice": case "amount":
        return at === undefined ? null : <Said key={field.key} label={field.label}><p>{String(at)}{field.type === "amount" && value.unit ? ` ${String(value.unit)}` : ""}</p></Said>;
      case "pick": return <Said key={field.key} label={field.label}><p>{(field.options.find(option => option.value === at) ?? field.options[0]).label}</p></Said>;
      case "toggle": return at ? <p key={field.key} className="cb-read-mark">{field.label}</p> : null;
      case "face": {
        const face = at as Portrait | undefined;
        return face ? <Said key={field.key} label={field.label}><p>{"cast" in face ? `Portrait ${face.cast}` : `Own picture${face.alt ? `. Description: ${face.alt}` : ""}`}</p></Said> : null;
      }
      case "table": {
        const columns = root.columns as string[], rows = root.rows as string[][];
        return <Said key={field.key} label={field.label}><table className="cb-read-table"><thead><tr>{columns.map((column, c) => <th key={c} scope="col">{column}</th>)}</tr></thead>
          <tbody>{rows.map((row, r) => <tr key={r}>{row.map((cell, c) => <td key={c}>{cell}</td>)}</tr>)}</tbody></table></Said>;
      }
      case "conversation": {
        const steps = at as Step[];
        const where = (next?: string) => next === undefined ? "Ends the conversation." : `Goes to step ${steps.findIndex(step => step.id === next) + 1}.`;
        return <Said key={field.key} label={field.label}><ol>{steps.map(step => <li key={step.id}>
          <p><strong>{step.role}:</strong> {step.says}</p>
          <ul>{step.choices.map((choice, c) => <li key={c}><p>{choice.text}</p><p>Response: {choice.response}</p><p>{where(choice.next)}{choice.end !== undefined ? ` Closing message: ${choice.end}` : ""}</p></li>)}</ul>
        </li>)}</ol></Said>;
      }
      case "category": return <Said key={field.key} label={field.label}><p>{(root.categories as string[])[at as number]}</p></Said>;
      case "portrait": return <Said key={field.key} label={field.label}><p>Portrait {String(at)}</p></Said>;
      case "mark": return at ? <p key={field.key} className="cb-read-mark">{field.label}</p> : null;
      case "lines": return <Said key={field.key} label={field.label}><ol>{(at as string[]).map((line, i) => <li key={i}>{line}</li>)}</ol></Said>;
      case "list": {
        const list = (at as Record<string, unknown>[] | undefined) ?? [];
        return list.length ? <Said key={field.key} label={field.label}><ol>{list.map((item, i) => <li key={i}><p className="cb-item-name">{field.item} {i + 1}</p><Words fields={field.fields} value={item} root={root} /></li>)}</ol></Said> : null;
      }
      case "photo": {
        const photo = at as { alt: string; base?: string; src?: string } | undefined;
        if (!photo) return null;
        return <Said key={field.key} label={field.optional ? "Picture" : "Photograph"}><p>{isToAdd(pictureAddress(photo as { base: string })) ? "Photograph still to add. " : ""}Description: {photo.alt}</p></Said>;
      }
      case "recording": return <RecordingWords key={field.key} value={at as Recording} label="Recording and its transcript" />;
      default: return field satisfies never;
    }
  })}</>;
}

/** One lesson of a copy for review. */
export function ReviewLesson({ lesson, number, total, reviewer }: { lesson: DraftLesson; number: number; total: number; reviewer?: string }) {
  const place = `lesson ${number}, ${lesson.title}`;
  return <div className="cb-lesson cb-review">
    <p className="cb-eyebrow">Lesson {number} of {total}</p>
    <h2 id="cb-lesson-title" tabIndex={-1}>{lesson.title}</h2>
    <p className="cb-help">{lesson.minutes} {lesson.minutes === 1 ? "minute" : "minutes"}. Section: {lesson.section}.</p>
    <NotesFor lesson={lesson.id} place={place} reviewer={reviewer} />
    {lesson.introduction ? <RecordingWords value={lesson.introduction} label="Spoken introduction" /> : null}
    {lesson.narration ? <RecordingWords value={lesson.narration} label="Main points read aloud" /> : null}
    <h3 className="cb-stack-title">Blocks</h3>
    {lesson.blocks.map((entry, index) => {
      const kind = kindEntry(entry.block.kind);
      const name = `block ${index + 1}, ${kind.name}`;
      return <section key={entry.key} className="cb-block" id={`cb-block-${entry.key}`} tabIndex={-1} aria-labelledby={`cb-block-${entry.key}-name`} data-tone={entry.background}>
        <header className="cb-block-head"><h3 id={`cb-block-${entry.key}-name`}><span className="cb-number">Block {index + 1}</span> {kind.name}</h3></header>
        <div className="cb-block-body">
          {kind.fields.length ? <Words fields={kind.fields} value={entry.block as unknown as Record<string, unknown>} root={entry.block as unknown as Record<string, unknown>} /> : <p className="cb-help">{kind.about}</p>}
          {entry.background !== "white" ? <p className="cb-help">Background: {BACKGROUND[entry.background].name}.</p> : null}
        </div>
        <NotesFor lesson={lesson.id} block={entry.key} place={`${place}: ${name}`} reviewer={reviewer} />
      </section>;
    })}
  </div>;
}

/** The course details and the outline of a copy for review. */
export function ReviewOutline({ onOpen }: { onOpen: (lesson: string) => void }) {
  const { draft } = useBuilder();
  const course = draft.course;
  return <div className="cb-outline cb-review">
    <p className="cb-note">This is a copy for review. Its words cannot be changed here. Read it, preview it, look at the checks, and add notes for the authors on any lesson or block. Then download the course file and send it back.</p>
    <section aria-labelledby="cb-review-details">
      <h2 id="cb-review-details">Course details</h2>
      <Said label="Course title"><p>{course.title}</p></Said>
      {course.shortTitle ? <Said label="Short name"><p>{course.shortTitle}</p></Said> : null}
      <Said label="Summary"><p>{course.summary}</p></Said>
      <Said label="About the course">{course.description.map((line, i) => <p key={i}>{line}</p>)}</Said>
      <Said label="What a person will be able to do"><ol>{course.outcomes.map((line, i) => <li key={i}>{line}</li>)}</ol></Said>
      {course.cover ? <Said label="Cover photograph"><p>Description: {course.cover.alt}</p></Said> : null}
      {course.sources.length ? <Said label="Sources and further reading"><ul>{course.sources.map((source, i) => <li key={i}><strong>{source.title}</strong>: {source.note}</li>)}</ul></Said> : null}
    </section>
    <section aria-labelledby="cb-review-lessons">
      <h2 id="cb-review-lessons">Lessons</h2>
      <ol className="cb-lessons">
        {course.lessons.map((lesson, index) => <li key={lesson.id} data-lesson-row={index} data-lesson-id={lesson.id}>
          <span className="cb-number" aria-hidden="true">{index + 1}</span>
          <div className="cb-lesson-row">
            <p className="cb-read-title">{lesson.title}</p>
            <p className="cb-help">{lesson.section}. {lesson.blocks.length} {lesson.blocks.length === 1 ? "block" : "blocks"}, {lesson.minutes} {lesson.minutes === 1 ? "minute" : "minutes"}.</p>
            <div className="cb-tools"><button type="button" className="cb-small cb-strong" data-tool="open" aria-label={`Open lesson ${index + 1}, ${lesson.title}`} onClick={() => onOpen(lesson.id)}>Open lesson</button></div>
            <NotesFor lesson={lesson.id} place={`lesson ${index + 1}, ${lesson.title}`} reviewer={draft.review?.name} />
          </div>
        </li>)}
      </ol>
    </section>
  </div>;
}
