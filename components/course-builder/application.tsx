"use client";

/**
 * What belongs to Course Builder as an application on a person's own computer, rather than to a course: where courses
 * are kept, moving them to another folder, and About. The words and the choices are here; the folder itself is reached
 * through the host (lib/courses/builder/host.ts).
 */
import type { FolderNote, MovePlan, OpenTrouble, WayOn } from "@/lib/courses/builder/host";
import { Panel } from "./dialogs";

export type Folder = { path: string; usual: boolean };
export type About = { name: string; version: string; parts: string[] };

const count = (n: number) => n === 1 ? "1 course" : `${n} courses`;

/** Where courses are kept. Moving them is asked about first, and says what was done after. */
export function WherePanel({ open, where, plan, status, canMove, onOpenFolder, onChoose, onMove, onUse, onForget, onClose }: {
  open: boolean; where: Folder | null; plan: MovePlan | null; status: string; canMove: boolean;
  onOpenFolder: () => void; onChoose: () => void; onMove: () => void; onUse: () => void; onForget: () => void; onClose: () => void;
}) {
  return <Panel open={open} title="Where courses are kept" id="cb-where-title" onClose={onClose} status={status} first="#cb-where-title">
    <p>Your courses are ordinary files in this folder on your computer{where?.usual ? ", inside your Documents folder" : ""}:</p>
    <p className="cb-path" id="cb-where-path">{where?.path ?? "…"}</p>
    <p className="cb-help">Each course has a folder of its own under Courses, with its kept versions and the photographs, recordings and documents you added. What you publish goes under Published. Nothing is sent anywhere.</p>
    <div className="cb-row">
      <button type="button" className="cb-small" onClick={onOpenFolder}>Open the courses folder</button>
      {canMove && !plan ? <button type="button" className="cb-small" onClick={onChoose}>Move the courses to another place</button> : null}
    </div>
    {!canMove ? <p className="cb-help">To move the courses to another place, close the open course first.</p> : null}
    {plan ? <section aria-labelledby="cb-move-title">
      <h3 id="cb-move-title">{plan.problem ? "That folder cannot be used" : plan.unfinished ? "An earlier move into that folder did not finish" : plan.there ? "That folder already holds courses" : "Move the courses?"}</h3>
      <dl className="cb-move">
        <dt>Kept now in</dt><dd className="cb-path">{plan.from}</dd>
        <dt>The folder you chose</dt><dd className="cb-path">{plan.to}</dd>
      </dl>
      {plan.problem ? <p>{plan.problem}</p> : plan.unfinished
        ? <p>Course Builder was moving your courses into that folder before and was stopped part-way, so what is there is not complete. Your courses are still whole where they are kept now. Moving them again first clears away the copies the earlier move left there, and only those, then copies every course afresh and checks each file.</p>
        : plan.there
        ? <p>It holds {count(plan.there)}. Course Builder can keep courses there from now on, showing those courses. Nothing is moved: {plan.courses ? `your ${count(plan.courses)} kept now` : "the folder used now"} will stay where {plan.courses === 1 ? "it is" : "they are"}, and you can come back to {plan.courses === 1 ? "it" : "them"} by choosing that folder again.</p>
        : <p>{plan.courses ? `Your ${count(plan.courses)}, with ${plan.courses === 1 ? "its" : "their"} versions and files, and everything you have published,` : "Everything in the courses folder"} will be copied to the folder you chose. Each file is checked after it is copied. Only then are the old copies removed. If anything goes wrong, your courses stay where they are.</p>}
      <div className="cb-row">
        {!plan.problem && (plan.unfinished || !plan.there) && !plan.stuck ? <button type="button" className="cb-small cb-strong" onClick={onMove}>{plan.unfinished ? "Clear those copies and move the courses there" : "Move the courses there"}</button> : null}
        {!plan.problem && !plan.unfinished && (plan.there || plan.stuck) ? <button type="button" className="cb-small cb-strong" onClick={onUse}>Keep courses in that folder</button> : null}
        <button type="button" className="cb-small" onClick={onChoose}>Choose a different folder</button>
        <button type="button" className="cb-small" onClick={onForget}>Leave the courses where they are</button>
      </div>
    </section> : null}
  </Panel>;
}

/**
 * The courses folder was not opened: what happened, and the ways on. Nothing was made or changed, and no way on moves
 * or removes a course. Shown in place of Your courses, never as an empty list.
 */
export function TroublePanel({ trouble, onWay }: { trouble: OpenTrouble; onWay: (way: WayOn) => void }) {
  return <section className="cb-note cb-trouble" aria-labelledby="cb-trouble-title">
    <h2 id="cb-trouble-title" tabIndex={-1}>{trouble.title}</h2>
    {trouble.words.map(words => <p key={words}>{words}</p>)}
    <div className="cb-row">{trouble.ways.map((way, index) => <button key={way.label} type="button" className={index ? "cb-small" : "cb-small cb-strong"} data-tool="way-on" onClick={() => onWay(way)}>{way.label}</button>)}</div>
  </section>;
}

/** Files in the courses folder that need the author's eye: a course that could not be read, or another copy of one. */
export function FolderNotes({ notes, onAgain }: { notes: FolderNote[]; onAgain: () => void }) {
  const unread = notes.filter(note => note.part !== "copy"), copies = notes.filter(note => note.part === "copy");
  if (!notes.length) return null;
  return <section className="cb-note" aria-labelledby="cb-folder-notes">
    <h2 id="cb-folder-notes">{unread.length ? unread.length === 1 ? "One course could not be read just now" : `${unread.length} courses could not be read just now` : "Another copy of a course was found"}</h2>
    {unread.length ? <>
      <p>{unread.length === 1 ? "It is" : "They are"} not on the list below, and {unread.length === 1 ? "its file is" : "their files are"} left exactly as {unread.length === 1 ? "it is" : "they are"}:</p>
      <ul>{unread.map(note => <li key={note.file}><span className="cb-path">{note.file}</span> {note.why}</li>)}</ul>
      <div className="cb-row"><button type="button" className="cb-small" data-tool="read-again" onClick={onAgain}>Try again</button></div>
    </> : null}
    {copies.length ? <>
      {unread.length ? <h3>Another copy of a course was found</h3> : null}
      <ul>{copies.map(note => <li key={note.file}><span className="cb-path">{note.file}</span> {note.why}</li>)}</ul>
    </> : null}
  </section>;
}

/** Courses that could not be kept when Course Builder last closed, set aside in its own data: each is offered back. */
export function SetAsideList({ items, onPutBack, onSave, onRemove }: { items: { id: string; title: string }[]; onPutBack: (id: string) => void; onSave: (id: string) => void; onRemove: (id: string) => void }) {
  if (!items.length) return null;
  return <section className="cb-note" aria-labelledby="cb-aside-title">
    <h2 id="cb-aside-title">{items.length === 1 ? "A course could not be kept last time" : `${items.length} courses could not be kept last time`}</h2>
    <p>When Course Builder last closed, the changes to {items.length === 1 ? "this course" : "these courses"} could not be written to the courses folder. A copy of {items.length === 1 ? "it" : "each"} as it was then was set aside on this computer. Put it back to go on from it; the course as it is kept now is kept as a version first, so nothing is lost either way.</p>
    <ul className="cb-versions">
      {items.map(item => <li key={item.id} className="cb-version">
        <p className="cb-version-name"><strong>{item.title || "A course"}</strong></p>
        <div className="cb-row">
          <button type="button" className="cb-small cb-strong" data-tool="put-back" onClick={() => onPutBack(item.id)}>Put it back in Your courses<span className="cb-visually-hidden">: {item.title}</span></button>
          <button type="button" className="cb-small" data-tool="save-aside" onClick={() => onSave(item.id)}>Save it as a course file<span className="cb-visually-hidden">: {item.title}</span></button>
          <button type="button" className="cb-small" data-tool="remove-aside" onClick={() => onRemove(item.id)}>Remove this copy<span className="cb-visually-hidden">: {item.title}</span></button>
        </div>
      </li>)}
    </ul>
  </section>;
}

/** About: the application's name and version. */
export function AboutPanel({ about, onClose }: { about: About | null; onClose: () => void }) {
  return <Panel open={Boolean(about)} title={`About ${about?.name ?? "Course Builder"}`} id="cb-about-title" onClose={onClose} first="#cb-about-title">
    <p><strong>{about?.name}</strong>, version {about?.version}</p>
    <p>Write a course on your own computer, and publish it as a web copy and a TrainLink file (SCORM 1.2). Courses are kept as files in your courses folder. Course Builder works without an internet connection and sends nothing anywhere.</p>
    {about?.parts.length ? <p className="cb-help">Built with {about.parts.join(", ")}.</p> : null}
  </Panel>;
}
