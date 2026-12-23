"use client";

import { useState } from "react";
import { COURSE_PATTERNS, type CoursePattern } from "@/lib/courses/builder/patterns";
import { changedSinceDownload, CHANGED_MESSAGE, ONE_COURSE_MESSAGE, ROOM_MESSAGE, type CourseRecord, type VersionRecord } from "@/lib/courses/builder/store";
import type { FolderNote, FoundCopy } from "@/lib/courses/builder/host";
import { Panel } from "./dialogs";

/** When something was kept or changed, as a person reads it. */
export const when = (time: number) => new Date(time).toLocaleString([], { day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit" });
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
/** Words only a screen reader reads, so every button names the course it is for. */
const about = (words: string) => <span className="cb-visually-hidden">{words}</span>;

export type CoursesProps = {
  courses: CourseRecord[];
  /** "one": one course is kept at a time; "shared": nothing is kept once the application closes. */
  mode: "kept" | "one" | "shared";
  room: boolean;
  /** A new course: one blank lesson, or the lessons of a starting pattern. */
  onStart: (title: string, pattern?: CoursePattern) => void;
  onOpenFile: (file: File) => void;
  onToolkit: () => void;
  onOpen: (id: string) => void;
  onDownload: (id: string) => void;
  onCopy: (id: string) => void;
  onVersions: (id: string) => void;
  onDelete: (id: string) => void;
  say: (message: string) => void;
};

/** The builder's start page: the courses kept on this computer, and three ways to add one. */
export function Courses({ courses, mode, room, onStart, onOpenFile, onToolkit, onOpen, onDownload, onCopy, onVersions, onDelete, say }: CoursesProps) {
  const [title, setTitle] = useState("");
  const [pattern, setPattern] = useState<CoursePattern | "">("");
  return <div className="cb-courses-page">
    <section aria-labelledby="cb-courses-title">
      <h2 id="cb-courses-title">Your courses</h2>
      {mode === "one" ? <p className="cb-note">{ONE_COURSE_MESSAGE}</p> : null}
      {mode === "shared" ? <p className="cb-note">Drafts are not kept here after Course Builder closes. Download the course file to keep your work.</p> : null}
      {room ? <p className="cb-note">{ROOM_MESSAGE}</p> : null}
      {courses.length ? <ul className="cb-courses">
        {courses.map(course => <li key={course.id} className="cb-course">
          <h3 id={`cb-course-${course.id}`}>{course.title}</h3>
          {course.file.review ? <p className="cb-course-facts"><strong>A copy for review.</strong> Its words stay as they are; add notes and send it back.</p> : null}
          <p className="cb-course-facts">{plural(course.lessons, "lesson", "lessons")}. Last changed {when(course.changed)}.</p>
          {changedSinceDownload(course) ? <p className="cb-changed">{CHANGED_MESSAGE}</p> : null}
          <div className="cb-row cb-course-tools">
            <button type="button" className="cb-small cb-strong" data-tool="open" data-course={course.id} onClick={() => onOpen(course.id)}>Open{about(` ${course.title}`)}</button>
            <button type="button" className="cb-small" data-tool="download" data-course={course.id} onClick={() => onDownload(course.id)}>Download the course file{about(` of ${course.title}`)}</button>
            <button type="button" className="cb-small" data-tool="copy" data-course={course.id} onClick={() => onCopy(course.id)}>Make a copy{about(` of ${course.title}`)}</button>
            <button type="button" className="cb-small" data-tool="versions" data-course={course.id} onClick={() => onVersions(course.id)}>Versions{about(` of ${course.title}`)}</button>
            <button type="button" className="cb-small" data-tool="delete" data-course={course.id} onClick={() => onDelete(course.id)}>Delete{about(` ${course.title}`)}</button>
          </div>
        </li>)}
      </ul> : <p>No course is kept here yet. Start a new course, or open one below.</p>}
    </section>

    <div className="cb-start">
      <section aria-labelledby="cb-start-new">
        <h2 id="cb-start-new">Start a new course</h2>
        <form className="cb-add-line" onSubmit={event => {
          event.preventDefault();
          if (!title.trim()) { say("Give the course a title to start."); return; }
          onStart(title.trim(), pattern || undefined); setTitle(""); setPattern("");
        }}>
          <div className="cb-field"><label htmlFor="cb-new-title">Course title</label><input id="cb-new-title" type="text" className="cb-words" value={title} onChange={event => setTitle(event.target.value)} /></div>
          <fieldset className="cb-list cb-patterns">
            <legend>Start from a pattern<span className="cb-optional"> (optional)</span></legend>
            <div className="cb-choice">
              <input type="radio" id="cb-new-blank" name="cb-new-pattern" value="" checked={pattern === ""} onChange={() => setPattern("")} aria-describedby="cb-new-blank-about" />
              <label htmlFor="cb-new-blank">One blank lesson</label>
              <p className="cb-help" id="cb-new-blank-about">Build the course lesson by lesson.</p>
            </div>
            {COURSE_PATTERNS.map(option => <div key={option.id} className="cb-choice">
              <input type="radio" id={`cb-new-${option.id}`} name="cb-new-pattern" value={option.id} checked={pattern === option.id} onChange={() => setPattern(option.id)} aria-describedby={`cb-new-${option.id}-about`} />
              <label htmlFor={`cb-new-${option.id}`}>{option.name}</label>
              <p className="cb-help" id={`cb-new-${option.id}-about`}>{option.about}</p>
            </div>)}
          </fieldset>
          <button type="submit" className="cb-small cb-strong">Start the course</button>
        </form>
      </section>
      <section aria-labelledby="cb-start-file">
        <h2 id="cb-start-file">Open a course file</h2>
        <p>A course file saved from Course Builder is added to your courses. It never takes the place of another course.</p>
        <label className="cb-small cb-file">Open a course file<input type="file" accept=".json,application/json" className="cb-visually-hidden" onChange={event => { const file = event.target.files?.[0]; if (file) onOpenFile(file); event.target.value = ""; }} /></label>
      </section>
      <section aria-labelledby="cb-start-toolkit">
        <h2 id="cb-start-toolkit">Open the Equity Analysis Toolkit course</h2>
        <p>A copy of the Equity Analysis Toolkit course, which comes with Course Builder, is added to your courses. The course in One DSD stays as it is.</p>
        <button type="button" className="cb-small" onClick={onToolkit}>Open the Equity Analysis Toolkit course</button>
      </section>
    </div>
  </div>;
}

/** How a version is named in the list: the author's name for it, or why it was kept. */
export function versionName(version: VersionRecord) {
  if (version.name) return version.name;
  if (!version.reason) return "Kept without a name";
  return `Kept automatically${{ restore: ", before a restore", replace: ", before a course file replaced it", daily: ", at the start of a day’s changes", elsewhere: ", as it was left somewhere else" }[version.reason]}`;
}

export type VersionsProps = {
  course: CourseRecord | null;
  versions: VersionRecord[];
  /** The version kept just before the last restore, while that restore can be undone. */
  undo: VersionRecord | null;
  status: string;
  /** Other copies of the course that a sync program left beside it: each can be kept as a version. */
  copies?: FoundCopy[];
  /** Kept versions that cannot be read just now, each with where it is and why. */
  unread?: FolderNote[];
  onKeepCopy?: (copy: FoundCopy) => void;
  onClose: () => void;
  onKeep: (name: string) => void;
  onRestore: (version: VersionRecord) => void;
  onUndo: () => void;
  onDownload: (version: VersionRecord) => void;
  onDelete: (version: VersionRecord) => void;
};

/** A course's versions: keep one now, and restore, download or delete an earlier one. */
export function Versions({ course, versions, undo, status, copies = [], unread = [], onKeepCopy, onClose, onKeep, onRestore, onUndo, onDownload, onDelete }: VersionsProps) {
  const [name, setName] = useState("");
  return <Panel open={Boolean(course)} id="cb-versions-title" title={course ? `Versions of “${course.title}”` : "Versions"} onClose={() => { setName(""); onClose(); }} status={status} first="#cb-version-name">
    <p className="cb-help">A version is the course as it was at one time. Versions are also kept automatically: before a restore, before a course file takes the course’s place, and once a day while the course is written. Up to 20 of those are kept; versions you name stay until you delete them.</p>
    <form className="cb-add-line" onSubmit={event => { event.preventDefault(); onKeep(name); setName(""); }}>
      <div className="cb-field"><label htmlFor="cb-version-name">Name for this version (optional)</label><input id="cb-version-name" type="text" className="cb-words" value={name} onChange={event => setName(event.target.value)} /></div>
      <button type="submit" className="cb-small cb-strong">Keep this version</button>
    </form>
    {undo ? <div className="cb-row"><button type="button" className="cb-small" data-tool="undo-restore" onClick={onUndo}>Undo the restore</button></div> : null}
    {copies.length ? <section className="cb-note" aria-labelledby="cb-copies-title">
      <h3 id="cb-copies-title">{copies.length === 1 ? "Another copy of this course was found" : `${copies.length} other copies of this course were found`}</h3>
      <p>A sync program such as OneDrive makes a second copy when a course is changed on two computers at once. Course Builder opens only one. Keep the other as a version, so nothing written in it is lost; you can then restore it or download it.</p>
      <ul className="cb-versions">
        {copies.map(copy => <li key={`${copy.where}/${copy.name}`} className="cb-version">
          <p className="cb-version-name"><strong>{copy.title || "A copy with no title"}</strong></p>
          <p className="cb-course-facts">{copy.where === "course" ? "A copy of the course" : "A copy of a kept version"}{copy.changed ? `, changed ${when(copy.changed)}` : ""}. File: {copy.name}</p>
          <div className="cb-row"><button type="button" className="cb-small" data-tool="keep-copy" onClick={() => onKeepCopy?.(copy)}>Keep as a version{about(`: ${copy.title || copy.name}`)}</button></div>
        </li>)}
      </ul>
    </section> : null}
    {unread.length ? <section className="cb-note" aria-labelledby="cb-unread-versions">
      <h3 id="cb-unread-versions">{unread.length === 1 ? "One kept version could not be read just now" : `${unread.length} kept versions could not be read just now`}</h3>
      <ul>{unread.map(note => <li key={note.file}><span className="cb-path">{note.file}</span> {note.why}</li>)}</ul>
    </section> : null}
    <h3>Kept versions ({versions.length})</h3>
    {versions.length ? <ul className="cb-versions">
      {versions.map(version => {
        const label = `${versionName(version)}, ${when(version.time)}`;
        return <li key={version.time} className="cb-version">
          <p className="cb-version-name"><strong>{versionName(version)}</strong></p>
          <p className="cb-course-facts">{when(version.time)}. {plural(version.lessons, "lesson", "lessons")}, {plural(version.blocks, "block", "blocks")}.</p>
          <div className="cb-row">
            <button type="button" className="cb-small" data-tool="restore" data-time={version.time} onClick={() => onRestore(version)}>Restore{about(` ${label}`)}</button>
            <button type="button" className="cb-small" data-tool="download-version" data-time={version.time} onClick={() => onDownload(version)}>Download{about(` ${label}`)}</button>
            <button type="button" className="cb-small" data-tool="delete-version" data-time={version.time} onClick={() => onDelete(version)}>Delete{about(` ${label}`)}</button>
          </div>
        </li>;
      })}
    </ul> : <p>No version is kept yet.</p>}
  </Panel>;
}

/**
 * Asks for the copy's title before making it. A title that cannot be used is said inside the dialog, beside the field,
 * as the rest of the page is set aside while the dialog is open.
 */
export function CopyDialog({ course, onClose, onCopy }: { course: CourseRecord | null; onClose: () => void; onCopy: (title: string) => string }) {
  // Until the author changes it, the title offered is the course's own with "(copy)" after it.
  const [title, setTitle] = useState<string | null>(null);
  const [problem, setProblem] = useState("");
  const shown = course ? title ?? `${course.title} (copy)` : "";
  return <Panel open={Boolean(course)} id="cb-copy-title" title={course ? `Make a copy of “${course.title}”` : "Make a copy"} onClose={() => { setTitle(null); setProblem(""); onClose(); }} first="#cb-copy-name">
    <form onSubmit={event => {
      event.preventDefault();
      const next = shown.trim();
      const refused = next ? onCopy(next) : "Give the copy a title.";
      setProblem(refused);
      if (refused) document.getElementById("cb-copy-name")?.focus();
    }}>
      <p className="cb-help">The copy has its own title and course file. It keeps the lessons and backgrounds.</p>
      <div className="cb-field">
        <label htmlFor="cb-copy-name">Title of the copy</label>
        <input id="cb-copy-name" type="text" className="cb-words" value={shown} aria-describedby="cb-copy-problem" aria-invalid={problem ? true : undefined} onChange={event => { setTitle(event.target.value); setProblem(""); }} />
        <p id="cb-copy-problem" className="cb-problem" role="alert">{problem}</p>
      </div>
      <div className="cb-row"><button type="submit" className="cb-small cb-strong">Make the copy</button></div>
    </form>
  </Panel>;
}
