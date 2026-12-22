"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useWorkspaceStorage } from "@/components/use-workspace-storage";
import { apply, newCourse, openFile, toFile, type Action, type CourseFile, type Draft } from "@/lib/courses/builder/draft";
import { checks as runChecks, RULE_NAME, summary, type Check, type ContrastFinding, type Media, type Rule } from "@/lib/courses/builder/checks";
import { pictureAddress } from "@/lib/courses/schema";
import {
  addCourse, CHANGED_MESSAGE, changedSinceDownload, copyCourse, deleteCourse, draftOf, fileId, fileName, fileText, fingerprint, isQuotaError, keepCourse,
  keepVersion, listed, markDownloaded, moveDraft, newId, openStore, replaceCourse, restoreVersion, ROOM_MESSAGE, shortOfRoom, undoRestore,
  type CourseRecord, type CourseStore, type VersionRecord,
} from "@/lib/courses/builder/store";
import { BuilderContext, focusSoon, type Outcome } from "./context";
import { CopyDialog, Courses, Versions, versionName, when } from "./courses";
import { Confirm, type Ask } from "./dialogs";
import { LessonEditor } from "./lesson-editor";
import { Outline } from "./outline";
import "@/app/learn/course-builder/builder.css";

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

const SHARED = "This device does not keep drafts between visits. Download the course file to keep your work.";
const clock = () => new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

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
 * The course builder. An author keeps several courses in this browser, writes each as an outline of lessons, each a
 * stack of blocks; sees it in the application's own player; and keeps it as a course file. Nothing is sent anywhere.
 */
export function CourseBuilder({ media }: { media: Media }) {
  const storage = useWorkspaceStorage("local");
  const [history, setHistory] = useState<History | null>(null);
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<"kept" | "one" | "shared">("kept");
  const [courses, setCourses] = useState<CourseRecord[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [room, setRoom] = useState(false);
  const [view, setView] = useState<View>("write");
  const [place, setPlace] = useState<Place>("course");
  const [status, setStatus] = useState("");
  const [saved, setSaved] = useState("");
  const [ask, setAsk] = useState<Ask | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [versionsOf, setVersionsOf] = useState<string | null>(null);
  const [versions, setVersions] = useState<VersionRecord[]>([]);
  const [undo, setUndo] = useState<VersionRecord | null>(null);
  const [copying, setCopying] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [measured, setMeasured] = useState<Record<string, { signature: string; failures: ContrastFinding[]; failed?: boolean }>>({});
  const [measure, setMeasure] = useState<{ lesson: string; index: number; token: number; signature: string } | null>(null);
  const latest = useRef<History | null>(null);
  const store = useRef<CourseStore | null>(null);
  const opened = useRef<string | null>(null);
  /** Writes wait for the one before, so two keeps of the same course never cross. */
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const publish = useRef<HTMLDialogElement>(null);
  const token = useRef(0);
  latest.current = history;
  opened.current = openId;
  const draft = history?.draft ?? null;

  const say = useCallback((message: string) => setStatus(message), []);
  const queued = useCallback(<T,>(work: () => Promise<T>): Promise<T> => {
    const next = queue.current.then(work, work);
    queue.current = next.catch(() => undefined);
    return next;
  }, []);
  const refresh = useCallback(async () => { if (store.current) setCourses(await store.current.list()); }, []);
  /** After a refused write, or when the browser is nearly full, the author is asked to make room. */
  const checkRoom = useCallback(async (error?: unknown) => {
    const short = (error !== undefined && isQuotaError(error)) || await shortOfRoom();
    setRoom(short);
    return short;
  }, []);
  const failed = useCallback(async (error: unknown, otherwise: string) => { say(await checkRoom(error) ? ROOM_MESSAGE : otherwise); }, [checkRoom, say]);

  // Open the store, move the single draft an earlier visit kept into the list, and show Your courses.
  useEffect(() => {
    let gone = false;
    void (async () => {
      const chosen = await openStore(storage);
      let message = "";
      try {
        const moved = await moveDraft(chosen.store, storage);
        if (moved) message = `Your draft, “${moved.title}”, is now in Your courses.`;
      } catch (error) {
        message = isQuotaError(error) ? ROOM_MESSAGE : "The draft kept in this browser could not be moved into Your courses. It is still kept, as it was.";
      }
      const list = await chosen.store.list().catch(() => []);
      if (gone) return;
      store.current = chosen.store;
      setMode(chosen.mode); setCourses(list); setStatus(message); setReady(true);
      void checkRoom();
    })();
    return () => { gone = true; };
  }, [storage, checkRoom]);

  /** Keeps the open course now. Saving waits a moment after each change; leaving or closing keeps it at once. */
  const keepNow = useCallback(() => queued(async () => {
    const id = opened.current, now = latest.current, kept = store.current;
    if (!id || !now || !kept) return;
    try {
      const { record } = await keepCourse(kept, id, now.draft);
      setCourses(list => [record, ...list.filter(item => item.id !== id)]);
      setSaved(storage.shared ? SHARED : `Draft kept in this browser at ${clock()}.`);
      void checkRoom();
    } catch (error) {
      const short = await checkRoom(error);
      setSaved(short ? ROOM_MESSAGE : "This browser could not keep the draft. Download the course file to keep your work.");
    }
  }), [queued, storage, checkRoom]);

  useEffect(() => {
    if (!ready || !draft || !openId) return;
    const keep = () => { void keepNow(); };
    const timer = setTimeout(keep, 400);
    // Leaving the page straight after a change keeps it too.
    window.addEventListener("pagehide", keep);
    return () => { clearTimeout(timer); window.removeEventListener("pagehide", keep); };
  }, [draft, ready, openId, keepNow]);

  // The preview asks this page for the course when it loads (lib/courses/builder/preview.ts).
  useEffect(() => {
    window.courseBuilderPreview = () => { const file = toFile(latest.current!.draft); return { course: file.course, look: file.look }; };
    return () => { delete window.courseBuilderPreview; };
  }, []);

  /** Opens a kept course to write in. Whoever calls it keeps the course open before first (keepNow). */
  const begin = useCallback((record: CourseRecord, message: string) => {
    const next = draftOf(record);
    if (!next) { say(`“${record.title}” could not be opened. Download its course file to keep it.`); return; }
    opened.current = record.id;
    const fresh: History = { draft: next, past: [], future: [], merge: "", at: 0 };
    latest.current = fresh;
    setOpenId(record.id); setHistory(fresh);
    setPlace("course"); setView("write"); setMeasured({}); setSaved(""); setStatus(message);
    focusSoon("#cb-title");
  }, [say]);

  /** In a browser that keeps one course, a new course takes the place of the one kept: the author is asked first. */
  const makeRoom = useCallback((title: string, act: () => void) => {
    const other = courses[0];
    if (mode !== "one" || !other) { act(); return; }
    setAsk({
      title: `Keep “${title}” in place of “${other.title}”?`,
      body: `This browser can keep one course here at a time. Download the course file of “${other.title}” first to keep it.`,
      yes: `Keep “${title}”`, act, no: "Keep the course I have",
    });
  }, [courses, mode]);

  /** Adds a course to the list and opens it. The course open before is kept first. */
  const add = useCallback((next: Draft, message: (record: CourseRecord) => string, id?: string) => makeRoom(next.course.title, () => void (async () => {
    await keepNow();
    await queued(async () => {
      const kept = store.current;
      if (!kept) return;
      try {
        if (mode === "one" && courses[0]) await kept.remove(courses[0].id);
        const record = await addCourse(kept, next, id);
        await refresh();
        begin(record, message(record));
      } catch (error) { await failed(error, "The course could not be kept here. Try again."); }
    });
  })()), [makeRoom, keepNow, queued, mode, courses, refresh, begin, failed]);

  const edit = useCallback((action: Action): Outcome => {
    const now = latest.current;
    if (!now) return { ok: false, message: "No course is open.", draft: newCourse() };
    const result = apply(now.draft, action);
    if (result.refused) return { ok: false, message: result.refused, draft: now.draft };
    // Typing in one place is one step to undo, not one for every letter.
    const merge = action.type === "cover" ? JSON.stringify(["cover", action.photo && pictureAddress(action.photo), action.photo?.focus]) : action.type === "set" || action.type === "renameSection" ? JSON.stringify([action.type, "target" in action ? action.target : "", "path" in action ? action.path : action.index]) : "";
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

  function go(next: Place) { setPlace(next); setView("write"); setStatus(""); focusSoon("#cb-main"); }
  function show(next: View) {
    if (next === "preview") setVersion(n => n + 1);
    if (next === "checks") setMeasured(all => Object.fromEntries(Object.entries(all).filter(([, item]) => !item.failed)));
    setView(next); setStatus("");
    focusSoon("#cb-main");
  }
  function goToCheck(check: Check) {
    setPlace(check.lesson ?? "course"); setView("write");
    focusSoon(check.block ? `#cb-block-${check.block}` : check.lesson ? `#cb-introduction-${CSS.escape(check.lesson)}` : "#cb-main", "#cb-main");
  }

  /** Saves words as a file in the author's downloads. */
  function save(text: string, name: string) {
    const link = document.createElement("a");
    const address = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    link.href = address; link.download = name;
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(address), 1000);
  }
  /** Downloads a course's file: the open course as it is now, or a kept one. Downloading clears the change marker. */
  async function download(id: string) {
    const kept = store.current;
    if (!kept) return;
    if (id === opened.current) await keepNow();
    const record = courses.find(item => item.id === id) ?? await kept.get(id);
    const now = id === opened.current && latest.current ? toFile(latest.current.draft) : record?.file;
    if (!now) return;
    const text = fileText(id, now), name = fileName(now.course.title);
    save(text, name);
    say(`Course file downloaded: ${name}. Open it here again at any time.`);
    try {
      const marked = await queued(async () => markDownloaded(kept, id, await fingerprint(text)));
      if (marked) setCourses(items => items.map(item => item.id === id ? marked : item));
    } catch (error) { await failed(error, `Course file downloaded: ${name}.`); }
  }

  async function readFile(file: File) {
    let value: unknown;
    let result: ReturnType<typeof openFile>;
    try { value = JSON.parse(await file.text()); result = openFile(value); } catch { result = { ok: false, problem: "This file could not be read as a course file." }; }
    if (!result.ok) { say(result.problem); return; }
    const next = result.draft, id = fileId(value), kept = store.current;
    const same = id && kept ? await kept.get(id) : undefined;
    const message = (record: CourseRecord) => `Opened “${record.title}” from ${file.name}. It is kept in Your courses.`;
    // A browser that keeps one course: the file takes the place of the kept course, which add() asks about first.
    if (!same || !id || mode === "one") { add(next, message, id ?? newId()); return; }
    setAsk({
      title: `“${same.title}” is already kept here`,
      body: `The file ${file.name} holds the same course. Keep both, or put the file in place of the kept one? The kept one is kept as a version first.`,
      yes: "Keep both",
      act: () => add(next, record => `Opened “${record.title}” from ${file.name}. Both are kept in Your courses.`),
      also: { label: "Replace the kept one", act: () => void (async () => {
        await keepNow();
        await queued(async () => {
          try {
            const record = await replaceCourse(kept!, id, next);
            await refresh();
            begin(record, `“${record.title}” from ${file.name} is open. The course it replaced is kept as a version.`);
          } catch (error) { await failed(error, "The course could not be replaced. The kept one is as it was."); }
        });
      })() },
      no: "Do not open the file",
    });
  }
  async function openToolkit() {
    try {
      const response = await fetch("/learn/course-builder/toolkit-course");
      const result = openFile(await response.json());
      if (!result.ok) { say(result.problem); return; }
      add(result.draft, record => `A copy of “${record.title}” is open. It is kept in Your courses; the course in the application stays as it is.`);
    } catch { say("The Equity Analysis Toolkit course could not be loaded. Try again."); }
  }
  async function openKept(id: string) {
    const record = await store.current?.get(id);
    if (!record) { say("That course is no longer kept here."); await refresh(); return; }
    begin(record, `“${record.title}” is open, as you left it.`);
  }
  async function close() {
    const title = draft?.course.title ?? "";
    const id = opened.current;
    await keepNow();
    opened.current = null; latest.current = null;
    setOpenId(null); setHistory(null); setPublishing(false); setSaved("");
    await refresh();
    setStatus(`“${title}” is kept in Your courses.`);
    focusSoon(`[data-tool="open"][data-course="${id}"]`, "#cb-title");
  }
  async function askDelete(id: string) {
    const kept = store.current, record = courses.find(item => item.id === id);
    if (!kept || !record) return;
    const count = (await kept.listVersions(id)).length;
    const index = courses.indexOf(record);
    setAsk({
      title: `Delete “${record.title}”?`,
      body: `The course${count ? ` and its ${count === 1 ? "version" : `${count} versions`}` : ""} will be deleted from this browser. This cannot be undone. Download the course file first to keep a copy.`,
      yes: "Delete the course",
      act: () => void queued(async () => {
        try {
          const gone = await deleteCourse(kept, id);
          await refresh();
          say(`“${record.title}”${gone ? ` and its ${gone === 1 ? "version were" : `${gone} versions were`}` : " was"} deleted.`);
          const next = courses.filter(item => item.id !== id)[Math.min(index, courses.length - 2)];
          focusSoon(next ? `[data-tool="open"][data-course="${next.id}"]` : "#cb-new-title");
        } catch (error) { await failed(error, `“${record.title}” could not be deleted. Try again.`); }
      }),
    });
  }
  async function makeCopy(title: string) {
    const kept = store.current, id = copying;
    const original = courses.find(item => item.id === id);
    if (!kept || !id || !original) return;
    if (fileName(title) === fileName(original.title)) { say("Give the copy a title of its own, so its course file has its own name."); return; }
    setCopying(null);
    makeRoom(title, () => void queued(async () => {
      try {
        if (mode === "one") await kept.remove(id);
        const { record, left } = await copyCourse(kept, id, title);
        await refresh();
        say(`Copy made: “${record.title}”.${left.length ? ` It leaves out ${listed(left)}, which belong to “${original.title}”.` : ""}`);
        focusSoon(`[data-tool="open"][data-course="${record.id}"]`);
      } catch (error) { await failed(error, "The copy could not be made. Try again."); }
    }));
  }

  // Versions.
  const versionsCourse = courses.find(item => item.id === versionsOf) ?? null;
  const reloadVersions = useCallback(async (id: string) => { if (store.current) setVersions(await store.current.listVersions(id)); }, []);
  async function openVersions(id: string) { setUndo(null); setStatus(""); await reloadVersions(id); setVersionsOf(id); }
  function keepThis(name: string) {
    const kept = store.current, record = versionsCourse;
    if (!kept || !record) return;
    void queued(async () => {
      try {
        const made = await keepVersion(kept, record, { name });
        await reloadVersions(record.id);
        say(`Version kept${made.name ? `: “${made.name}”` : ""}, ${when(made.time)}.`);
        void checkRoom();
      } catch (error) { await failed(error, "The version could not be kept. Try again."); }
    });
  }
  function restore(chosen: VersionRecord) {
    const kept = store.current;
    if (!kept) return;
    void queued(async () => {
      try {
        const { before } = await restoreVersion(kept, chosen.course, chosen.time);
        setUndo(before);
        await Promise.all([reloadVersions(chosen.course), refresh()]);
        say(`Restored “${versionName(chosen)}”, ${when(chosen.time)}. The course as it was is kept as a version; Undo the restore brings it back.`);
        focusSoon('[data-tool="undo-restore"]');
      } catch (error) { await failed(error, "The version could not be restored. The course is as it was."); }
    });
  }
  function undoLast() {
    const kept = store.current, before = undo;
    if (!kept || !before) return;
    void queued(async () => {
      try {
        await undoRestore(kept, before);
        setUndo(null);
        await Promise.all([reloadVersions(before.course), refresh()]);
        say("The restore is undone. The course is as it was before it.");
        focusSoon("#cb-version-name");
      } catch (error) { await failed(error, "The restore could not be undone. Try again."); }
    });
  }
  function downloadVersion(chosen: VersionRecord) {
    const stamp = new Date(chosen.time).toISOString().slice(0, 16).replace(/[-:T]/g, "");
    const name = fileName(chosen.title).replace(/\.course\.json$/, `-${stamp}.course.json`);
    save(fileText(chosen.course, chosen.file), name);
    say(`Version downloaded: ${name}.`);
  }
  function deleteVersion(chosen: VersionRecord) {
    const kept = store.current;
    if (!kept) return;
    void queued(async () => {
      try {
        await kept.removeVersion(chosen.course, chosen.time);
        if (undo?.time === chosen.time) setUndo(null);
        await reloadVersions(chosen.course);
        say(`Version deleted: “${versionName(chosen)}”, ${when(chosen.time)}.`);
        focusSoon("#cb-version-name");
      } catch (error) { await failed(error, "The version could not be deleted. Try again."); }
    });
  }

  const statusLine = <p className="cb-status" role="status" aria-live="polite">{status}</p>;

  if (!ready) return <div className="course-builder"><h1>Course builder</h1><p>Opening…</p></div>;

  if (!draft) return <div className="course-builder">
    <header className="cb-head"><div><h1 id="cb-title" tabIndex={-1}>Course builder</h1>
      <p className="cb-lead">Write a course as a list of lessons. Build each lesson from blocks: text, photographs, recordings, cards, questions. See it as a learner will, then keep it as a course file.</p></div></header>
    {statusLine}
    <Courses courses={courses} mode={mode} room={room} say={say}
      onStart={title => add(newCourse(title), record => `Started “${record.title}”.`)}
      onOpenFile={file => void readFile(file)} onToolkit={() => void openToolkit()}
      onOpen={id => void openKept(id)} onDownload={id => void download(id)} onCopy={id => setCopying(id)}
      onVersions={id => void openVersions(id)} onDelete={id => void askDelete(id)} />
    <Versions course={versionsCourse} versions={versions} undo={undo} status={status} onClose={() => { setVersionsOf(null); setUndo(null); }}
      onKeep={keepThis} onRestore={restore} onUndo={undoLast} onDownload={downloadVersion}
      onDelete={chosen => setAsk({ title: "Delete this version?", body: `“${versionName(chosen)}”, ${when(chosen.time)}, will be deleted. This cannot be undone.`, yes: "Delete the version", act: () => deleteVersion(chosen) })} />
    <CopyDialog course={courses.find(item => item.id === copying) ?? null} onClose={() => setCopying(null)} onCopy={title => void makeCopy(title)} />
    <Confirm ask={ask} onClose={() => setAsk(null)} />
  </div>;

  const lessons = draft.course.lessons;
  const waiting = lessons.some(lesson => lesson.blocks.some(entry => entry.background !== "white") && measured[lesson.id]?.signature !== JSON.stringify(lesson.blocks));
  const unmeasured = lessons.flatMap((lesson, i) => measured[lesson.id]?.failed ? [`lesson ${i + 1}, ${lesson.title}`] : []);
  const lessonIndex = lessons.findIndex(lesson => lesson.id === place);
  const current = lessonIndex >= 0 ? lessons[lessonIndex] : null;
  const views: { id: View; name: string }[] = [{ id: "write", name: "Write" }, { id: "preview", name: "Preview" }, { id: "checks", name: `Checks (${list.length})` }];
  const record = courses.find(item => item.id === openId);
  const changed = record ? changedSinceDownload(record) : false;
  const openInput = <label className="cb-small cb-file">Open a course file<input type="file" accept=".json,application/json" className="cb-visually-hidden" onChange={event => { const file = event.target.files?.[0]; if (file) void readFile(file); event.target.value = ""; }} /></label>;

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
          <button type="button" className="cb-small" aria-describedby={changed ? "cb-changed" : undefined} onClick={() => void download(openId!)}>Download the course file</button>
          {openInput}
          <button type="button" className="cb-small" onClick={() => void close()}>Close this course</button>
          <button type="button" className="cb-small cb-strong" onClick={() => setPublishing(true)}>Publish</button>
          {changed ? <p className="cb-changed" id="cb-changed">{CHANGED_MESSAGE}</p> : null}
        </div>
      </header>
      <p className="cb-saved">{saved}</p>
      {room ? <p className="cb-note">{ROOM_MESSAGE}</p> : null}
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
        <p>Publishing makes two things from a finished course: a web copy that opens in a browser, and a SCORM file for a learning management system. The course export makes both from the course file you download here, with the same backgrounds and cover you see in the preview.</p>
        <p>{list.length ? `The checks list has ${list.length} ${list.length === 1 ? "thing" : "things"} to look at first.` : waiting || unmeasured.length ? "Open the checks first: contrast is still to be measured." : "Every check passes."}</p>
        {changed ? <p className="cb-changed">{CHANGED_MESSAGE}.</p> : null}
        <div className="cb-row">
          <button type="button" className="cb-small cb-strong" onClick={() => { void download(openId!); setPublishing(false); }}>Download the course file</button>
          <button type="button" className="cb-small" onClick={() => { setPublishing(false); show("checks"); }}>Open the checks</button>
          <button type="button" className="cb-small" onClick={() => setPublishing(false)}>Close</button>
        </div>
      </dialog>
      <Confirm ask={ask} onClose={() => setAsk(null)} />
    </div>
  </BuilderContext.Provider>;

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
}
