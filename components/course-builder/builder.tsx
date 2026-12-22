"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useWorkspaceStorage } from "@/components/use-workspace-storage";
import { apply, newCourse, openFile, toCourse, toFile, type Action, type CourseFile, type Draft } from "@/lib/courses/builder/draft";
import { checks as runChecks, RULE_NAME, summary, type Check, type ContrastFinding, type Media, type Rule } from "@/lib/courses/builder/checks";
import { BuilderContext, focusSoon, type Outcome } from "./context";
import { LessonEditor } from "./lesson-editor";
import { Outline } from "./outline";
import "@/app/learn/course-builder/builder.css";

const KEY = "course-builder-draft-v1";
const PREVIEW = "/learn/course-builder/preview";
const WIDTHS = [{ id: "desktop", name: "Desktop", width: 1280 }, { id: "tablet", name: "Tablet", width: 768 }, { id: "phone", name: "Phone", width: 390 }] as const;
type Device = (typeof WIDTHS)[number]["id"];
type View = "write" | "preview" | "checks";
/** `course` is the course details page; otherwise a lesson's id. */
type Place = "course" | string;
type History = { draft: Draft; past: Draft[]; future: Draft[]; merge: string; at: number };

declare global {
  interface Window { courseBuilderPreview?: () => { course: CourseFile["course"]; look: CourseFile["look"] }; }
}

const fileName = (title: string) => `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "course"}.course.json`;
const clock = () => new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

/** A question before something that cannot be taken back by Undo, or that removes a lot at once. */
function Confirm({ ask, onClose }: { ask: { title: string; body: string; yes: string; act: () => void } | null; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (ask && !element.open) element.showModal();
    if (!ask && element.open) element.close();
  }, [ask]);
  return <dialog ref={dialog} className="cb-dialog" aria-labelledby="cb-confirm-title" aria-describedby="cb-confirm-body" onClose={onClose}>
    <h2 id="cb-confirm-title">{ask?.title}</h2>
    <p id="cb-confirm-body">{ask?.body}</p>
    <div className="cb-row">
      <button type="button" className="cb-small cb-strong" data-confirm="yes" onClick={() => { ask?.act(); onClose(); }}>{ask?.yes}</button>
      <button type="button" className="cb-small" data-confirm="no" onClick={onClose}>Keep it as it is</button>
    </div>
  </dialog>;
}

/** The course drawn by the application's own player, at the width of a desktop, a tablet or a phone. */
function Preview({ draft, place, version }: { draft: Draft; place: Place; version: number }) {
  const lessons = draft.course.lessons;
  const [device, setDevice] = useState<Device>("desktop");
  const [shown, setShown] = useState<Place>(place);
  const [room, setRoom] = useState(0);
  const holder = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = holder.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setRoom(element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const width = WIDTHS.find(item => item.id === device)!.width;
  const scale = room ? Math.min(1, room / width) : 1;
  const index = lessons.findIndex(lesson => lesson.id === shown);
  const hash = index < 0 ? "#overview" : `#lesson-${index + 1}`;
  const height = Math.round(Math.max(520, 760) / scale);
  return <section className="cb-preview" aria-labelledby="cb-preview-title">
    <h2 id="cb-preview-title">Preview</h2>
    <p className="cb-help">This is the course as a learner sees it, drawn by the application’s own course player. Everything in it works: recordings, cards, questions.</p>
    <div className="cb-row">
      <div className="cb-field cb-short">
        <label htmlFor="cb-preview-shown">Show</label>
        <select id="cb-preview-shown" value={index < 0 ? "course" : shown} onChange={event => setShown(event.target.value)}>
          <option value="course">Course cover and outline</option>
          {lessons.map((lesson, i) => <option key={lesson.id} value={lesson.id}>Lesson {i + 1}: {lesson.title}</option>)}
        </select>
      </div>
      <fieldset className="cb-devices">
        <legend>Width</legend>
        {WIDTHS.map(item => <label key={item.id}><input type="radio" name="cb-device" value={item.id} checked={device === item.id} onChange={() => setDevice(item.id)} /><span>{item.name} <small>{item.width} pixels</small></span></label>)}
      </fieldset>
    </div>
    <div className="cb-frame-holder" ref={holder}>
      <div className="cb-frame" data-device={device} style={{ width: Math.round(width * scale), height: Math.round(height * scale) }}>
        {/* The address changes with what is shown and with the width, so the player starts again with the course as it is now. */}
        <iframe key={`${version}-${hash}-${device}`} title={`Preview at ${WIDTHS.find(item => item.id === device)!.name.toLowerCase()} width`} src={`${PREVIEW}?v=${version}${hash}`}
          style={{ width, height, transform: `scale(${scale})` }} />
      </div>
    </div>
  </section>;
}

/** The checks, as a plain list. Each one goes to the place it is about. */
function Checks({ list, measuring, unmeasured, onGo }: { list: Check[]; measuring: boolean; unmeasured: string[]; onGo: (check: Check) => void }) {
  const rules = [...new Set(list.map(item => item.rule))] as Rule[];
  return <section className="cb-checks" aria-labelledby="cb-checks-title">
    <h2 id="cb-checks-title">Checks</h2>
    <p>{list.length || !(measuring || unmeasured.length) ? summary(list) : "Nothing else to look at so far."} The course can be saved at any time; these are the gaps a learner would meet.</p>
    {measuring ? <p className="cb-help" role="status">Measuring the contrast of blocks with a coloured background…</p> : null}
    {unmeasured.length ? <p>Contrast could not be measured in {unmeasured.join("; ")}. Open another view and come back here to try again.</p> : null}
    {rules.map(rule => <section key={rule} aria-labelledby={`cb-rule-${rule}`}>
      <h3 id={`cb-rule-${rule}`}>{RULE_NAME[rule]} ({list.filter(item => item.rule === rule).length})</h3>
      <ul>
        {list.filter(item => item.rule === rule).map(item => <li key={item.id}>
          <button type="button" className="cb-check" data-rule={rule} onClick={() => onGo(item)}><strong>{item.where}</strong><span>{item.message}</span></button>
        </li>)}
      </ul>
    </section>)}
  </section>;
}

/**
 * The course builder. An author writes a course as an outline of lessons, each a stack of blocks; sees it in the
 * application's own player; and keeps it as a course file. The draft stays in this browser. Nothing is sent anywhere.
 */
export function CourseBuilder({ media }: { media: Media }) {
  const storage = useWorkspaceStorage("local");
  const [history, setHistory] = useState<History | null>(null);
  const [ready, setReady] = useState(false);
  const [view, setView] = useState<View>("write");
  const [place, setPlace] = useState<Place>("course");
  const [status, setStatus] = useState("");
  const [saved, setSaved] = useState("");
  const [ask, setAsk] = useState<Parameters<typeof Confirm>[0]["ask"]>(null);
  const [publishing, setPublishing] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [version, setVersion] = useState(0);
  const [measured, setMeasured] = useState<Record<string, { signature: string; failures: ContrastFinding[]; failed?: boolean }>>({});
  const [measure, setMeasure] = useState<{ lesson: string; index: number; token: number; signature: string } | null>(null);
  const latest = useRef<History | null>(null);
  const publish = useRef<HTMLDialogElement>(null);
  const token = useRef(0);
  latest.current = history;
  const draft = history?.draft ?? null;

  const say = useCallback((message: string) => setStatus(message), []);

  /** Start from a course: a new one, a file, or the draft kept in this browser. */
  const begin = useCallback((next: Draft, message: string) => {
    setHistory({ draft: next, past: [], future: [], merge: "", at: 0 });
    setPlace("course"); setView("write"); setMeasured({}); setStatus(message);
    focusSoon("#cb-title");
  }, []);

  useEffect(() => {
    let message = "";
    try {
      const kept = storage.getItem(KEY);
      if (kept) {
        const envelope = JSON.parse(kept) as { file?: unknown; openedOrder?: string[] };
        const opened = openFile(envelope.file);
        if (opened.ok) {
          const restored = envelope.openedOrder ? { ...opened.draft, openedOrder: envelope.openedOrder } : opened.draft;
          setHistory({ draft: restored, past: [], future: [], merge: "", at: 0 });
          message = "Your draft is open, as you left it.";
        } else message = "The draft kept in this browser could not be opened. It has not been replaced.";
      }
    } catch { message = "The draft kept in this browser could not be read."; }
    setStatus(message); setReady(true);
  }, [storage]);

  // Keep the draft in this browser a moment after each change.
  useEffect(() => {
    if (!ready || !draft) return;
    const keep = () => {
      try {
        storage.setItem(KEY, JSON.stringify({ file: toFile(draft), openedOrder: draft.openedOrder }));
        setSaved(storage.shared ? "This device does not keep drafts between visits. Download the course file to keep your work." : `Draft kept in this browser at ${clock()}.`);
      } catch { setSaved("This browser could not keep the draft. Download the course file to keep your work."); }
    };
    const timer = setTimeout(keep, 400);
    // Leaving the page straight after a change keeps it too.
    window.addEventListener("pagehide", keep);
    return () => { clearTimeout(timer); window.removeEventListener("pagehide", keep); };
  }, [draft, ready, storage]);

  // The preview asks this page for the course when it loads (lib/courses/builder/preview.ts).
  useEffect(() => {
    window.courseBuilderPreview = () => { const file = toFile(latest.current!.draft); return { course: file.course, look: file.look }; };
    return () => { delete window.courseBuilderPreview; };
  }, []);

  const edit = useCallback((action: Action): Outcome => {
    const now = latest.current;
    if (!now) return { ok: false, message: "No course is open.", draft: newCourse() };
    const result = apply(now.draft, action);
    if (result.refused) return { ok: false, message: result.refused, draft: now.draft };
    // Typing in one place is one step to undo, not one for every letter.
    const merge = action.type === "cover" ? JSON.stringify(["cover", action.photo?.base, action.photo?.focus]) : action.type === "set" || action.type === "renameSection" ? JSON.stringify([action.type, "target" in action ? action.target : "", "path" in action ? action.path : action.index]) : "";
    const time = Date.now();
    const joins = merge !== "" && merge === now.merge && time - now.at < 3000;
    const next: History = { draft: result.draft, past: joins ? now.past : [...now.past.slice(-49), now.draft], future: [], merge, at: time };
    latest.current = next;
    setHistory(next);
    return { ok: true, message: "", draft: result.draft };
  }, []);

  function step(back: boolean) {
    const now = latest.current;
    if (!now) return;
    const from = back ? now.past : now.future;
    if (!from.length) { say(back ? "There is nothing to undo." : "There is nothing to redo."); return; }
    const target = from[from.length - 1];
    const next: History = back
      ? { draft: target, past: now.past.slice(0, -1), future: [...now.future, now.draft], merge: "", at: 0 }
      : { draft: target, past: [...now.past, now.draft], future: now.future.slice(0, -1), merge: "", at: 0 };
    latest.current = next; setHistory(next);
    if (place !== "course" && !target.course.lessons.some(lesson => lesson.id === place)) setPlace("course");
    // The preview draws the course once, when it opens, so it starts again to show the change.
    if (view === "preview") setVersion(n => n + 1);
    say(back ? "Undone." : "Redone.");
  }

  const list = useMemo(() => draft ? runChecks(draft, media, Object.fromEntries(Object.entries(measured).map(([lesson, item]) => [lesson, item.failures]))) : [], [draft, media, measured]);

  // Measure contrast where a block has a coloured background: one lesson at a time, in a player kept off screen.
  useEffect(() => {
    if (!draft || measure) return;
    const timer = setTimeout(() => {
      const lessons = draft.course.lessons;
      for (const [index, lesson] of lessons.entries()) {
        const coloured = lesson.blocks.some(entry => entry.background !== "white");
        const signature = coloured ? JSON.stringify(lesson.blocks) : "";
        if ((measured[lesson.id]?.signature ?? "") === signature) continue;
        if (!coloured) { setMeasured(all => { const { [lesson.id]: _gone, ...rest } = all; return rest; }); return; }
        setMeasure({ lesson: lesson.id, index, token: ++token.current, signature });
        return;
      }
    }, 900);
    return () => clearTimeout(timer);
  }, [draft, measured, measure]);
  useEffect(() => {
    if (!measure) return;
    const done = (failures: ContrastFinding[], failed = false) => { setMeasured(all => ({ ...all, [measure.lesson]: { signature: measure.signature, failures, failed } })); setMeasure(null); };
    const hear = (event: MessageEvent) => {
      const data = event.data as { type?: string; token?: string; failures?: ContrastFinding[] } | null;
      if (event.origin === location.origin && data?.type === "course-builder-contrast" && data.token === String(measure.token)) done(data.failures ?? []);
    };
    window.addEventListener("message", hear);
    // A lesson that cannot be measured is named in the checks list as not measured, and does not hold the rest up.
    const timer = setTimeout(() => done([], true), 12000);
    return () => { window.removeEventListener("message", hear); clearTimeout(timer); };
  }, [measure]);

  useEffect(() => {
    const element = publish.current;
    if (!element) return;
    if (publishing && !element.open) element.showModal();
    if (!publishing && element.open) element.close();
  }, [publishing]);

  function go(next: Place) { setPlace(next); setView("write"); focusSoon(next === "course" ? "#cb-main" : "#cb-main"); }
  function show(next: View) {
    if (next === "preview") setVersion(n => n + 1);
    if (next === "checks") setMeasured(all => Object.fromEntries(Object.entries(all).filter(([, item]) => !item.failed)));
    setView(next);
    focusSoon("#cb-main");
  }
  function goToCheck(check: Check) {
    setPlace(check.lesson ?? "course"); setView("write");
    focusSoon(check.block ? `#cb-block-${check.block}` : check.lesson ? `#cb-introduction-${CSS.escape(check.lesson)}` : "#cb-main");
  }

  function download() {
    if (!draft) return;
    const link = document.createElement("a");
    const address = URL.createObjectURL(new Blob([JSON.stringify(toFile(draft), null, 2) + "\n"], { type: "application/json" }));
    link.href = address; link.download = fileName(draft.course.title);
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(address), 1000);
    say(`Course file downloaded: ${link.download}. Open it here again at any time.`);
  }
  const replacing = (act: () => void) => {
    if (!draft) { act(); return; }
    setAsk({ title: "Replace the course you are writing?", body: `“${draft.course.title}” is kept in this browser only. Opening another course replaces it. Download the course file first if you want to keep it.`, yes: "Replace it", act });
  };
  async function readFile(file: File | undefined) {
    if (!file) return;
    let opened: ReturnType<typeof openFile>;
    try { opened = openFile(JSON.parse(await file.text())); } catch { opened = { ok: false, problem: "This file could not be read as a course file." }; }
    if (!opened.ok) { say(opened.problem); return; }
    const next = opened.draft;
    replacing(() => begin(next, `Opened “${next.course.title}” from ${file.name}.`));
  }
  async function openToolkit() {
    try {
      const response = await fetch("/learn/course-builder/toolkit-course");
      const opened = openFile(await response.json());
      if (!opened.ok) { say(opened.problem); return; }
      replacing(() => begin(opened.draft, `Opened “${opened.draft.course.title}”.`));
    } catch { say("The Equity Analysis Toolkit course could not be loaded. Try again."); }
  }
  function deleteLesson(id: string) {
    if (!draft) return;
    const index = draft.course.lessons.findIndex(lesson => lesson.id === id);
    const lesson = draft.course.lessons[index];
    if (!lesson) return;
    setAsk({
      title: `Delete lesson ${index + 1}?`,
      body: `“${lesson.title}” and its ${lesson.blocks.length} ${lesson.blocks.length === 1 ? "block" : "blocks"} will be deleted. Undo brings the lesson back while this page stays open.`,
      yes: "Delete the lesson",
      act: () => {
        const result = edit({ type: "deleteLesson", lesson: id });
        say(result.ok ? `Lesson ${index + 1}, ${lesson.title}, deleted. Undo brings it back.` : result.message);
        if (result.ok) { setPlace("course"); focusSoon(`[data-lesson-row="${Math.min(index, result.draft.course.lessons.length - 1)}"] [data-tool="open"]`); }
      },
    });
  }

  const openInput = <label className="cb-small cb-file">Open a course file<input type="file" accept=".json,application/json" className="cb-visually-hidden" onChange={event => { void readFile(event.target.files?.[0]); event.target.value = ""; }} /></label>;
  const statusLine = <p className="cb-status" role="status" aria-live="polite">{status}</p>;

  if (!ready) return <div className="course-builder"><h1>Course builder</h1><p>Opening…</p></div>;

  if (!draft) return <div className="course-builder">
    <header className="cb-head"><h1 id="cb-title" tabIndex={-1}>Course builder</h1>
      <p className="cb-lead">Write a course as a list of lessons. Build each lesson from blocks: text, photographs, recordings, cards, questions. See it as a learner will, then keep it as a course file.</p></header>
    {statusLine}
    <div className="cb-start">
      <section aria-labelledby="cb-start-new">
        <h2 id="cb-start-new">Start a new course</h2>
        <form className="cb-add-line" onSubmit={event => { event.preventDefault(); if (!newTitle.trim()) { say("Give the course a title to start."); return; } begin(newCourse(newTitle.trim()), `Started “${newTitle.trim()}”.`); setNewTitle(""); }}>
          <div className="cb-field"><label htmlFor="cb-new-title">Course title</label><input id="cb-new-title" type="text" className="cb-words" value={newTitle} onChange={event => setNewTitle(event.target.value)} /></div>
          <button type="submit" className="cb-small cb-strong">Start the course</button>
        </form>
      </section>
      <section aria-labelledby="cb-start-open">
        <h2 id="cb-start-open">Open a course</h2>
        <p>Open a course file you downloaded from here, or the course that is already in the application.</p>
        <div className="cb-row">{openInput}<button type="button" className="cb-small" onClick={() => void openToolkit()}>Open the Equity Analysis Toolkit course</button></div>
      </section>
    </div>
    <Confirm ask={ask} onClose={() => setAsk(null)} />
  </div>;

  const lessons = draft.course.lessons;
  const waiting = lessons.some(lesson => lesson.blocks.some(entry => entry.background !== "white") && measured[lesson.id]?.signature !== JSON.stringify(lesson.blocks));
  const unmeasured = lessons.flatMap((lesson, i) => measured[lesson.id]?.failed ? [`lesson ${i + 1}, ${lesson.title}`] : []);
  const lessonIndex = lessons.findIndex(lesson => lesson.id === place);
  const current = lessonIndex >= 0 ? lessons[lessonIndex] : null;
  const views: { id: View; name: string }[] = [{ id: "write", name: "Write" }, { id: "preview", name: "Preview" }, { id: "checks", name: `Checks (${list.length})` }];

  return <BuilderContext.Provider value={{ draft, media, edit, say }}>
    <div className="course-builder">
      <header className="cb-head">
        <div>
          <h1 id="cb-title" tabIndex={-1}>Course builder</h1>
          <p className="cb-course-name">{draft.course.title}</p>
        </div>
        <div className="cb-bar" role="group" aria-label="Course file">
          <button type="button" className="cb-small" aria-disabled={!history!.past.length || undefined} onClick={() => step(true)}>Undo</button>
          <button type="button" className="cb-small" aria-disabled={!history!.future.length || undefined} onClick={() => step(false)}>Redo</button>
          <button type="button" className="cb-small" onClick={download}>Download the course file</button>
          {openInput}
          <button type="button" className="cb-small" onClick={() => replacing(() => { setHistory(null); latest.current = null; try { storage.removeItem(KEY); } catch { /* The next draft replaces it. */ } setSaved(""); setStatus("The course was closed. Start a new one or open a file."); focusSoon("#cb-title"); })}>Close this course</button>
          <button type="button" className="cb-small cb-strong" onClick={() => setPublishing(true)}>Publish</button>
        </div>
      </header>
      <p className="cb-saved">{saved}</p>
      {statusLine}

      <nav className="cb-views" aria-label="Builder views">
        <ul>{views.map(item => <li key={item.id}><button type="button" data-view={item.id} aria-current={view === item.id ? "page" : undefined} onClick={() => show(item.id)}>{item.name}</button></li>)}</ul>
      </nav>

      <div className={`cb-body${view === "write" ? "" : " cb-wide"}`}>
        {view === "write" ? <nav className="cb-nav" aria-label="Course outline">
          <div className="cb-nav-list">
            <button type="button" aria-current={place === "course" ? "page" : undefined} onClick={() => go("course")}>Course details and lessons</button>
            <ol>{lessons.map((lesson, index) => <li key={lesson.id}><button type="button" aria-current={place === lesson.id ? "page" : undefined} onClick={() => go(lesson.id)}><span className="cb-number">{index + 1}</span><span>{lesson.title}</span></button></li>)}</ol>
          </div>
          <div className="cb-field cb-nav-select">
            <label htmlFor="cb-go">Go to</label>
            <select id="cb-go" value={current ? current.id : "course"} onChange={event => go(event.target.value)}>
              <option value="course">Course details and lessons</option>
              {lessons.map((lesson, index) => <option key={lesson.id} value={lesson.id}>Lesson {index + 1}: {lesson.title}</option>)}
            </select>
          </div>
        </nav> : null}
        <div className="cb-main" id="cb-main" tabIndex={-1}>
          {view === "write" && !current ? <Outline onOpen={go} onDelete={deleteLesson} /> : null}
          {view === "write" && current ? <LessonEditor key={current.id} lesson={current} number={lessonIndex + 1} total={lessons.length} /> : null}
          {view === "preview" ? <Preview draft={draft} place={place} version={version} /> : null}
          {view === "checks" ? <Checks list={list} measuring={waiting} unmeasured={unmeasured} onGo={goToCheck} /> : null}
        </div>
      </div>

      {measure ? <iframe className="cb-measure" title="Contrast measurement" aria-hidden="true" tabIndex={-1} src={`${PREVIEW}?measure=${measure.token}#lesson-${measure.index + 1}`} /> : null}

      <dialog ref={publish} className="cb-dialog" aria-labelledby="cb-publish-title" onClose={() => setPublishing(false)}>
        <h2 id="cb-publish-title">Publish</h2>
        <p>Publishing makes two things from a finished course: a web copy that opens in a browser, and a SCORM file for a learning management system. Both come from the export step, which is being built separately and is not part of the builder yet.</p>
        <p>What the builder gives that step is the course file. {list.length ? `The checks list has ${list.length} ${list.length === 1 ? "thing" : "things"} to look at first.` : waiting || unmeasured.length ? "Open the checks first: contrast is still to be measured." : "Every check passes."}</p>
        <div className="cb-row">
          <button type="button" className="cb-small cb-strong" onClick={() => { download(); setPublishing(false); }}>Download the course file</button>
          <button type="button" className="cb-small" onClick={() => { setPublishing(false); show("checks"); }}>Open the checks</button>
          <button type="button" className="cb-small" onClick={() => setPublishing(false)}>Close</button>
        </div>
      </dialog>
      <Confirm ask={ask} onClose={() => setAsk(null)} />
    </div>
  </BuilderContext.Provider>;
}
