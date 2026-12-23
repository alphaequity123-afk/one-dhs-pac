"use client";

/**
 * The owner's slide courses: start a new course, start from a slide script, open a course file, and open, duplicate,
 * delete or restore a course. Each action says what happened, in one line that is shown at the foot of the window and
 * announced politely.
 *
 * The courses are the host's (lib/slides/host.ts). A page whose server has already read the list hands it over as
 * `initial`; without it the list is asked for once the screen is shown.
 *
 * The courses are a table, drawn as a list: each has its title on a line of its own, whatever its length, with what is
 * known of it under the title. A browser may stop treating a table drawn so as a table, so each part's role is written
 * out for a screen reader, which goes on reading it by its columns.
 */
import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type MouseEvent, type ReactNode } from "react";
import { WORDS } from "@/lib/slides/builder-words";
import type { ListedCourse, Place, SlideHost, Start } from "@/lib/slides/host";
import { firstUsable, useFocusKeeper } from "./focus";
import { PlaceLink } from "./nav";

export type { ListedCourse } from "@/lib/slides/host";

const when = (iso: string) => new Date(iso).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
/** A click that acts once: the second click of a double click could land on the row that has moved into this one's place. */
const once = (act: () => Promise<void>) => (event: MouseEvent) => { if (event.detail < 2) void act(); };

export function CourseList({ host, initial, place, notes }: {
  host: SlideHost; initial?: { courses: ListedCourse[]; deleted: ListedCourse[] };
  /** The place shown now, where one page shows every screen: going to the list again asks for the courses again. */
  place?: Place;
  /** What the page around the builder has to say about the courses, shown under the heading. */
  notes?: ReactNode;
}) {
  const [courses, setCourses] = useState(initial?.courses ?? []);
  const [deleted, setDeleted] = useState(initial?.deleted ?? []);
  // Whether the list is here: handed over, asked for and answered, or asked for and not answered.
  const [listed, setListed] = useState<"yes" | "asking" | "failed">(initial ? "yes" : "asking");
  // Why the list could not be read, where the host said why.
  const [unlisted, setUnlisted] = useState("");
  // What was last said. It is shown as well as announced, unless a box on the screen shows it already.
  const [message, setMessage] = useState({ text: "", shown: false });
  const [problems, setProblems] = useState<string[]>([]);
  // The course a file was added as, when there is something to know about the files that came with it.
  const [added, setAdded] = useState<{ title: string; notes: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const starting = useRef(false);
  const titleId = useId(), scriptId = useId(), fileId = useId(), problemsId = useId();
  const scriptInput = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  useFocusKeeper(rootRef);
  /** After a course moves between the lists, focus follows it: to the button that moves it back. */
  const focusSoon = (selector: string, fallback: string) => window.setTimeout(() => {
    const target = document.querySelector<HTMLElement>(selector) ?? (rootRef.current?.querySelector(fallback) ? firstUsable(rootRef.current.querySelector(fallback)!) : null);
    // Neither is there (the last course was deleted for good): the heading of the list, so focus is not lost.
    (target ?? rootRef.current?.querySelector<HTMLElement>("[data-list-heading]"))?.focus();
  }, 30);
  // Whether a deleted course can be brought back here. Where it cannot, no list of deleted courses is shown.
  const restorable = Boolean(host.courses.restore);

  // Emptied first, so the same words said twice are announced twice.
  const say = (text: string, shown = true) => { setMessage({ text: "", shown: false }); window.setTimeout(() => setMessage({ text, shown }), 30); };
  /** What went wrong with starting a course: in the box under the ways to start one, and announced. */
  const refuse = (said: string[]) => { setProblems(said); say(said.slice(0, 3).join(" "), false); };
  const refresh = useCallback(async () => {
    const body = await host.courses.list().catch(() => null);
    if (!body?.ok) { setUnlisted(body?.problem ?? ""); setListed("failed"); return; }
    setCourses(body.courses);
    setDeleted(body.deleted);
    setListed("yes");
  }, [host]);
  const ask = useCallback(async () => { setListed("asking"); await refresh(); }, [refresh]);
  useEffect(() => { if (!initial) void ask(); }, [initial, ask, place]);

  /** One course is started at a time, however often its button is pressed. */
  const begin = async (work: () => Promise<void>) => {
    if (starting.current) return;
    starting.current = true;
    setBusy(true);
    setProblems([]);
    setAdded(null);
    say(WORDS.list.working);
    try { await work(); } catch { refuse([WORDS.list.failed]); } finally { starting.current = false; setBusy(false); }
  };
  const start = (body: Start, open = true) => begin(async () => {
    const answer = await host.courses.start(body);
    if (!answer.ok) { refuse(answer.problems.length ? answer.problems : [WORDS.list.failed]); return; }
    if (body.start === "copy") { say(WORDS.list.duplicated(answer.course.title)); await refresh(); return; }
    const brought = body.start === "script" ? `${WORDS.list.imported(answer.slides ?? 0, answer.sections ?? 0, answer.notes ?? 0)} ` : "";
    say(`${brought}${WORDS.list.created(answer.course.title)}`);
    if (open) host.nav.go({ screen: "editor", course: answer.course.id });
  });

  const createNew = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void start({ start: "new", title: String(new FormData(event.currentTarget).get("title") ?? "") });
  };
  const fromScript = async () => {
    const files = [...(scriptInput.current?.files ?? [])];
    if (!files.length) { refuse([WORDS.uploads.noFile]); return; }
    try {
      const lessons = await Promise.all(files.map(async file => JSON.parse(await file.text()) as unknown));
      await start({ start: "script", lessons });
    } catch {
      refuse([WORDS.list.scriptUnreadable]);
    }
  };
  const openFile = async () => {
    const file = fileInput.current?.files?.[0];
    if (!file) { refuse([WORDS.uploads.noFile]); return; }
    try {
      await start({ start: "file", file: JSON.parse(await file.text()) as unknown });
    } catch {
      refuse([WORDS.list.unreadable]);
    }
  };
  // Where the host opens a course file itself: it shows the system's own window, reads the file and adds the course.
  const fileWindow = host.courses.openFile;
  const openInWindow = (choose: NonNullable<typeof fileWindow>) => begin(async () => {
    const answer = await choose();
    if (!answer.ok) {
      if ("canceled" in answer) say("", false);
      else refuse(answer.problems.length ? answer.problems : [WORDS.list.failed]);
      return;
    }
    // With something to know about its files, the course is listed here and the person opens it once they have read it.
    if (answer.notes?.length) { setAdded({ title: answer.course.title, notes: answer.notes }); say([WORDS.list.openFileNotes(answer.course.title), ...answer.notes].join(" "), false); await refresh(); return; }
    say(WORDS.list.created(answer.course.title));
    host.nav.go({ screen: "editor", course: answer.course.id });
  });
  const remove = async (course: ListedCourse) => {
    const done = await host.courses.remove(course.id).catch(() => null);
    // The host asked, and the person kept the course.
    if (done && !done.ok && "canceled" in done) return;
    if (!done?.ok) { say(done?.problem ?? WORDS.list.failed); return; }
    say(restorable ? WORDS.list.deleted(course.title) : WORDS.list.deletedForGood(course.title));
    await refresh();
    focusSoon(`[data-restore="${course.id}"]`, "[data-course-table]");
  };
  const restore = async (course: ListedCourse) => {
    const done = await host.courses.restore?.(course.id).catch(() => null);
    if (!done?.ok) { say(done?.problem ?? WORDS.list.failed); return; }
    say(WORDS.list.restored(course.title));
    await refresh();
    focusSoon(`[data-course-link="${course.id}"]`, "[data-deleted-list]");
  };

  return <div id="slide-builder" ref={rootRef} className="sb-root sb-list">
    <div className="sb-head">
      <h1>{WORDS.list.title}</h1>
      <p>{WORDS.list.lead}</p>
    </div>
    {notes}

    <div className="sb-home">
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
        <h2>{WORDS.list.openFile}</h2>
        {fileWindow ? <>
          <p className="sb-help" id={`${fileId}-help`}>{WORDS.list.openFileHelpWindow}</p>
          <button type="button" className="sb-button" data-open-file="" aria-describedby={`${fileId}-help`} onClick={() => { void openInWindow(fileWindow); }} aria-disabled={busy || undefined}>{WORDS.list.openFile}</button>
        </> : <>
          <div className="sb-field">
            <label htmlFor={fileId}>{WORDS.list.courseFile}</label>
            <input id={fileId} ref={fileInput} type="file" accept=".json,application/json" aria-describedby={`${fileId}-help`} />
            <p className="sb-help" id={`${fileId}-help`}>{WORDS.list.openFileHelp}</p>
          </div>
          <button type="button" className="sb-button" onClick={() => { void openFile(); }} aria-disabled={busy || undefined}>{WORDS.list.openFile}</button>
        </>}
      </div>
      <div className="sb-card">
        <h2>{WORDS.list.fromScript}</h2>
        <div className="sb-field">
          <label htmlFor={scriptId}>{WORDS.list.scriptFiles}</label>
          <input id={scriptId} ref={scriptInput} type="file" accept=".json,application/json" multiple aria-describedby={`${scriptId}-help`} />
          <p className="sb-help" id={`${scriptId}-help`}>{WORDS.list.fromScriptHelp}</p>
        </div>
        <button type="button" className="sb-button" onClick={() => { void fromScript(); }} aria-disabled={busy || undefined}>{WORDS.list.fromScript}</button>
      </div>
    </div>

    <div className="sb-home-courses">
    {problems.length ? <div className="sb-problems" id={problemsId}>
      <ul>{problems.slice(0, 12).map((problem, index) => <li key={index}>{problem}</li>)}</ul>
    </div> : null}
    {added ? <div className="sb-problems" data-added-notes="">
      <p>{WORDS.list.openFileNotes(added.title)}</p>
      <ul>{added.notes.map((note, index) => <li key={index}>{note}</li>)}</ul>
    </div> : null}

    <h2 data-list-heading="" tabIndex={-1}>{WORDS.list.heading}</h2>
    {listed === "asking" ? <p role="status" data-list-status="asking">{WORDS.shell.loading}</p>
      : listed === "failed" ? <div className="sb-problems" data-list-status="failed">
        <p>{WORDS.shell.listFailed}{unlisted ? ` ${unlisted}` : ""}</p>
        <button type="button" className="sb-button" onClick={() => { void ask(); }}>{WORDS.shell.tryAgain}</button>
      </div>
      : !courses.length ? <p>{WORDS.list.empty}</p> : <table className="sb-table" role="table" data-course-table>
      <caption>{WORDS.list.caption}</caption>
      <thead role="rowgroup"><tr role="row">
        <th role="columnheader" scope="col">{WORDS.list.columns.title}</th>
        <th role="columnheader" scope="col">{WORDS.list.columns.changed}</th>
        <th role="columnheader" scope="col">{WORDS.list.columns.version}</th>
        <th role="columnheader" scope="col">{WORDS.list.columns.actions}</th>
      </tr></thead>
      <tbody role="rowgroup">{courses.map(course => <tr key={course.id} role="row">
        <th role="rowheader" scope="row"><PlaceLink host={host} place={{ screen: "editor", course: course.id }} data-course-link={course.id}>{course.title}</PlaceLink></th>
        <td role="cell" data-name={WORDS.list.columns.changed}>{when(course.updatedAt)}</td>
        {course.shownVersion ? <td role="cell" data-name={WORDS.list.columns.version}>{course.shownVersion}</td> : <td role="cell">{WORDS.list.notPublished}</td>}
        <td role="cell"><div className="sb-row">
          <button type="button" className="sb-button" onClick={once(() => start({ start: "copy", id: course.id }, false))}>{WORDS.list.duplicate}<span className="sr-only">: {course.title}</span></button>
          <button type="button" className="sb-button" onClick={once(() => remove(course))}>{WORDS.list.delete}<span className="sr-only">: {course.title}</span></button>
        </div></td>
      </tr>)}</tbody>
    </table>}

    {restorable ? <>
      <h2>{WORDS.list.deletedTitle}</h2>
      <p className="sb-help">{WORDS.list.deletedLead}</p>
      {!deleted.length ? <p>{WORDS.list.noDeleted}</p> : <ul className="sb-deleted" data-deleted-list>
        {deleted.map(course => <li key={course.id}>
          <span>{course.title}</span>{" "}
          <button type="button" className="sb-button" data-restore={course.id} onClick={once(() => restore(course))}>{WORDS.list.restore}<span className="sr-only">: {course.title}</span></button>
        </li>)}
      </ul>}
    </> : null}
    </div>
    </div>

    <div className={message.shown ? "sb-notice" : "sr-only"} aria-live="polite" aria-atomic="true" data-live>{message.text}</div>
  </div>;
}
