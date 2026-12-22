"use client";

/**
 * The owner's slide courses: start a new course, start from a slide script, open a course file, and open, duplicate,
 * delete or restore a course. Each action says what happened in a polite announcement.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, type FormEvent } from "react";
import { WORDS } from "@/lib/slides/builder-words";
import { firstUsable, useFocusKeeper } from "./focus";

export type ListedCourse = { id: string; slug: string; title: string; revision: number; updatedAt: string; deletedAt: string | null; shownVersion: number | null };

const when = (iso: string) => new Date(iso).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });

export function CourseList({ initialCourses, initialDeleted }: { initialCourses: ListedCourse[]; initialDeleted: ListedCourse[] }) {
  const router = useRouter();
  const [courses, setCourses] = useState(initialCourses);
  const [deleted, setDeleted] = useState(initialDeleted);
  const [message, setMessage] = useState("");
  const [problems, setProblems] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const titleId = useId(), scriptId = useId(), fileId = useId(), problemsId = useId();
  const scriptInput = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  useFocusKeeper(rootRef);
  /** After a course moves between the lists, focus follows it: to the button that moves it back. */
  const focusSoon = (selector: string, fallback: string) => window.setTimeout(() => {
    const target = document.querySelector<HTMLElement>(selector) ?? (rootRef.current?.querySelector(fallback) ? firstUsable(rootRef.current.querySelector(fallback)!) : null);
    target?.focus();
  }, 30);

  const say = (text: string) => { setMessage(""); window.setTimeout(() => setMessage(text), 30); };
  const refresh = async () => {
    const response = await fetch("/manage/slide-builder/api/courses");
    if (!response.ok) return;
    const body = await response.json() as { courses: ListedCourse[]; deleted: ListedCourse[] };
    setCourses(body.courses);
    setDeleted(body.deleted);
  };

  const start = async (body: Record<string, unknown>, open = true) => {
    setBusy(true);
    setProblems([]);
    say(WORDS.list.working);
    try {
      const response = await fetch("/manage/slide-builder/api/courses", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const answer = await response.json().catch(() => ({ problems: [WORDS.list.failed] })) as { course?: ListedCourse; problems?: string[]; slides?: number; sections?: number; notes?: number };
      if (!response.ok || !answer.course) {
        setProblems(answer.problems ?? [WORDS.list.failed]);
        say((answer.problems ?? [WORDS.list.failed]).slice(0, 3).join(" "));
        return;
      }
      if (body.start === "copy") { say(WORDS.list.duplicated(answer.course.title)); await refresh(); return; }
      const brought = body.start === "script" ? `${WORDS.list.imported(answer.slides ?? 0, answer.sections ?? 0, answer.notes ?? 0)} ` : "";
      say(`${brought}${WORDS.list.created(answer.course.title)}`);
      if (open) router.push(`/manage/slide-builder/${answer.course.id}`);
    } catch {
      setProblems([WORDS.list.failed]);
      say(WORDS.list.failed);
    } finally {
      setBusy(false);
    }
  };

  const createNew = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void start({ start: "new", title: String(new FormData(event.currentTarget).get("title") ?? "") });
  };
  const fromScript = async () => {
    const files = [...(scriptInput.current?.files ?? [])];
    if (!files.length) { setProblems([WORDS.uploads.noFile]); say(WORDS.uploads.noFile); return; }
    try {
      const lessons = await Promise.all(files.map(async file => JSON.parse(await file.text()) as unknown));
      await start({ start: "script", lessons });
    } catch {
      setProblems([WORDS.list.scriptUnreadable]);
      say(WORDS.list.scriptUnreadable);
    }
  };
  const openFile = async () => {
    const file = fileInput.current?.files?.[0];
    if (!file) { setProblems([WORDS.uploads.noFile]); say(WORDS.uploads.noFile); return; }
    try {
      await start({ start: "file", file: JSON.parse(await file.text()) as unknown });
    } catch {
      setProblems([WORDS.list.unreadable]);
      say(WORDS.list.unreadable);
    }
  };
  const remove = async (course: ListedCourse) => {
    const response = await fetch(`/manage/slide-builder/api/courses/${course.id}`, { method: "DELETE" });
    if (!response.ok) { say(WORDS.list.failed); return; }
    say(WORDS.list.deleted(course.title));
    await refresh();
    focusSoon(`[data-restore="${course.id}"]`, "[data-course-table]");
  };
  const restore = async (course: ListedCourse) => {
    const response = await fetch(`/manage/slide-builder/api/courses/${course.id}/restore`, { method: "POST" });
    if (!response.ok) { say(WORDS.list.failed); return; }
    say(WORDS.list.restored(course.title));
    await refresh();
    focusSoon(`[data-course-link="${course.id}"]`, "[data-deleted-list]");
  };

  return <div id="slide-builder" ref={rootRef} className="sb-root sb-list">
    <h1>{WORDS.list.title}</h1>
    <p>{WORDS.list.lead}</p>

    <div className="sb-starts">
      <form className="sb-card" onSubmit={createNew}>
        <h2>{WORDS.list.newCourse}</h2>
        <div className="sb-field">
          <label htmlFor={titleId}>{WORDS.list.newTitleLabel}</label>
          <input id={titleId} name="title" type="text" defaultValue={WORDS.starter.courseTitle} />
        </div>
        <button type="submit" className="sb-button is-primary" aria-disabled={busy || undefined}>{WORDS.list.create}</button>
      </form>
      <div className="sb-card">
        <h2>{WORDS.list.fromScript}</h2>
        <div className="sb-field">
          <label htmlFor={scriptId}>{WORDS.list.scriptFiles}</label>
          <input id={scriptId} ref={scriptInput} type="file" accept=".json,application/json" multiple aria-describedby={`${scriptId}-help`} />
          <p className="sb-help" id={`${scriptId}-help`}>{WORDS.list.fromScriptHelp}</p>
        </div>
        <button type="button" className="sb-button" onClick={() => { void fromScript(); }} aria-disabled={busy || undefined}>{WORDS.list.fromScript}</button>
      </div>
      <div className="sb-card">
        <h2>{WORDS.list.openFile}</h2>
        <div className="sb-field">
          <label htmlFor={fileId}>{WORDS.list.courseFile}</label>
          <input id={fileId} ref={fileInput} type="file" accept=".json,application/json" aria-describedby={`${fileId}-help`} />
          <p className="sb-help" id={`${fileId}-help`}>{WORDS.list.openFileHelp}</p>
        </div>
        <button type="button" className="sb-button" onClick={() => { void openFile(); }} aria-disabled={busy || undefined}>{WORDS.list.openFile}</button>
      </div>
    </div>

    {problems.length ? <div className="sb-problems" id={problemsId}>
      <ul>{problems.slice(0, 12).map((problem, index) => <li key={index}>{problem}</li>)}</ul>
    </div> : null}

    <h2>{WORDS.list.title}</h2>
    {!courses.length ? <p>{WORDS.list.empty}</p> : <table className="sb-table" data-course-table>
      <caption>{WORDS.list.caption}</caption>
      <thead><tr>
        <th scope="col">{WORDS.list.columns.title}</th>
        <th scope="col">{WORDS.list.columns.changed}</th>
        <th scope="col">{WORDS.list.columns.version}</th>
        <th scope="col">{WORDS.list.columns.actions}</th>
      </tr></thead>
      <tbody>{courses.map(course => <tr key={course.id}>
        <th scope="row"><Link href={`/manage/slide-builder/${course.id}`} data-course-link={course.id}>{course.title}</Link></th>
        <td>{when(course.updatedAt)}</td>
        <td>{course.shownVersion ?? WORDS.list.notPublished}</td>
        <td><div className="sb-row">
          <button type="button" className="sb-button" onClick={() => { void start({ start: "copy", id: course.id }, false); }}>{WORDS.list.duplicate}<span className="sr-only">: {course.title}</span></button>
          <button type="button" className="sb-button" onClick={() => { void remove(course); }}>{WORDS.list.delete}<span className="sr-only">: {course.title}</span></button>
        </div></td>
      </tr>)}</tbody>
    </table>}

    <h2>{WORDS.list.deletedTitle}</h2>
    <p className="sb-help">{WORDS.list.deletedLead}</p>
    {!deleted.length ? <p>{WORDS.list.noDeleted}</p> : <ul className="sb-deleted" data-deleted-list>
      {deleted.map(course => <li key={course.id}>
        <span>{course.title}</span>{" "}
        <button type="button" className="sb-button" data-restore={course.id} onClick={() => { void restore(course); }}>{WORDS.list.restore}<span className="sr-only">: {course.title}</span></button>
      </li>)}
    </ul>}

    <div className="sr-only" aria-live="polite" aria-atomic="true" data-live>{message}</div>
  </div>;
}
