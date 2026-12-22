"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useWorkspaceStorage } from "@/components/use-workspace-storage";
import { apply, forPackages, newCourse, openFile, toFile, type Action, type CourseFile, type Draft, type DraftLesson } from "@/lib/courses/builder/draft";
import { homeFor } from "@/lib/courses/schema";
import type { Match } from "@/lib/courses/builder/find";
import { historyFiles, record as recordStep, redo as redoStep, startHistory, undo as undoStep, type History, type Where } from "@/lib/courses/builder/history";
import { bringIn, openNotes } from "@/lib/courses/builder/notes";
import { patternCourse, type CoursePattern } from "@/lib/courses/builder/patterns";
import { checks as runChecks, placesOf, RULE_NAME, stopping, summary, type Check, type ContrastFinding, type CourseFiles, type Media, type Place as FilePlace, type Rule } from "@/lib/courses/builder/checks";
import { COURSE_NOTE, documentType, FILE_TYPES, inFileAddress, nameFor, rewriteInFile, roomProblem, sizeOf, usedNames, type FileKind, type InFile } from "@/lib/courses/builder/in-file";
import { prepare, sizeNote } from "@/lib/courses/builder/prepare";
import { makePackages, packageFailure, packageId } from "@/lib/courses/builder/publish";
import {
  addCourse, bytesPrint, CHANGED_MESSAGE, changedSinceDownload, clearRescue, copyCourse, deleteCourse, downloadParts, draftOf, fileId, fileName, fileText, fingerprint, isQuotaError,
  keepCourse, keepVersion, listed, markDownloaded, moveDraft, newId, openStore, recoverRescued, replaceCourse, rescue, restoreVersion, ROOM_MESSAGE, shortOfRoom, undoRestore,
  type CourseRecord, type CourseStore, type KeptFile, type VersionRecord,
} from "@/lib/courses/builder/store";
import { BuilderContext, focusSoon, type Added, type OwnFile, type Outcome } from "./context";
import { CopyDialog, Courses, Versions, versionName, when } from "./courses";
import { Confirm, useDialog, type Ask } from "./dialogs";
import { FindView } from "./find";
import { LessonEditor } from "./lesson-editor";
import { NotesView } from "./notes";
import { Outline } from "./outline";
import { FilesView } from "./own-files";
import { ReviewLesson, ReviewOutline } from "./review";
import "@/app/learn/course-builder/builder.css";

const PREVIEW = "/learn/course-builder/preview";
const WIDTHS = [{ id: "desktop", name: "Desktop", width: 1280 }, { id: "tablet", name: "Tablet", width: 768 }, { id: "phone", name: "Phone", width: 390 }] as const;
type Device = (typeof WIDTHS)[number]["id"];
type View = "write" | "preview" | "checks" | "files" | "find" | "notes";
/** `course` is the course details page; otherwise a lesson's id. */
type Place = "course" | string;
/** The words of the blocks and their backgrounds: what contrast is measured on. Notes for authors do not change it. */
const lookOf = (lesson: DraftLesson) => JSON.stringify(lesson.blocks.map(entry => [entry.background, entry.block]));
/** A text field: inside one, the browser's own Undo works on the words being typed. */
const typing = (element: EventTarget | null) => element instanceof HTMLElement && (element.isContentEditable || element.tagName === "TEXTAREA" || (element.tagName === "INPUT" && !["checkbox", "radio", "button", "submit", "reset", "file", "range", "color"].includes((element as HTMLInputElement).type)));

declare global {
  interface Window { courseBuilderPreview?: () => { course: CourseFile["course"]; look: CourseFile["look"] }; }
}

const SHARED = "This device does not keep drafts between visits. Download the course file to keep your work.";
/** Where the browser keeps one course and no files between visits (store.ts, singleDraftStore). */
const VISIT_FILES = "This browser keeps your own photographs, recordings and documents only while this page is open. Download the course file to keep them with the course.";
const ELSEWHERE = "This course was also changed in another tab or window. What was kept there is kept as a version: close the course and choose Versions to see it.";
/** What the course file says about files it could not hold. */
const absentWords = (names: string[]) => `${names.length === 1 ? `“${names[0]}” is` : `${listed(names.map(name => `“${name}”`))} are`} not kept in this browser, so the course file names ${names.length === 1 ? "it" : "them"} without holding ${names.length === 1 ? "it" : "them"}. The checks list where to add ${names.length === 1 ? "it" : "them"} again.`;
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
    {measuring ? <p className="cb-help" role="status">Measuring the contrast of blocks with a colored background…</p> : null}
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

/** What the Publish dialog makes, and what it is doing now. */
type Making = { what: "web" | "scorm"; words: string } | null;

/**
 * Publish: the checks first, then the web copy, the TrainLink file (SCORM 1.2) and the course file, each a download.
 * Checks that would break a package stop the two packages until they are put right; the rest are listed.
 */
function PublishDialog({ open, list, waiting, changed, making, status, onMake, onDownload, onGo, onChecks, onClose }: {
  open: boolean; list: Check[]; waiting: boolean; changed: boolean; making: Making; status: string;
  onMake: (what: "web" | "scorm") => void; onDownload: () => void; onGo: (check: Check) => void; onChecks: () => void; onClose: () => void;
}) {
  const { dialog, giveBack } = useDialog(open, "#cb-publish-title");
  const stops = stopping(list);
  const others = list.filter(item => !item.stops);
  const blocked = stops.length > 0;
  const reason = making ? `Wait: ${making.words}` : blocked ? `Put right the ${stops.length === 1 ? "thing" : `${stops.length} things`} above first.` : "";
  const make = (what: "web" | "scorm") => { if (!making && !blocked) onMake(what); };
  return <dialog ref={dialog} className="cb-dialog" aria-labelledby="cb-publish-title" onClose={() => { giveBack(); onClose(); }}>
    <div className="cb-dialog-head">
      <h2 id="cb-publish-title" tabIndex={-1}>Publish</h2>
      <button type="button" className="cb-small" onClick={() => dialog.current?.close()}>Close</button>
    </div>
    <p>Publishing makes the course into a web copy that opens in a browser, and a TrainLink file (SCORM 1.2). Both carry the One DSD header, Disability Services Division.</p>
    <p className="cb-note">Completed when a person has finished every lesson. No score is sent.<br />In TrainLink, set the course to be complete when its status is completed, with no mastery score.</p>
    {stops.length ? <section aria-labelledby="cb-publish-stops">
      <h3 id="cb-publish-stops">To put right before publishing ({stops.length})</h3>
      <ul className="cb-publish-list">{stops.map(item => <li key={item.id}>
        <button type="button" className="cb-check" onClick={() => onGo(item)}><strong>{item.where}</strong><span>{item.message}</span><span className="cb-go">Go to</span></button>
      </li>)}</ul>
    </section> : null}
    {others.length ? <section aria-labelledby="cb-publish-others">
      <h3 id="cb-publish-others">Also worth a look ({others.length})</h3>
      <p>These do not stop publishing. {RULE_NAME_LIST(others)}</p>
      <p><button type="button" className="cb-small" onClick={onChecks}>Open the checks</button></p>
    </section> : null}
    {!list.length ? <p>{waiting ? "Contrast is still being measured. Open the checks to see it finish." : "Every check passes."}</p> : null}
    {changed ? <p className="cb-changed">{CHANGED_MESSAGE}.</p> : null}
    <div className="cb-row cb-publish-buttons">
      <button type="button" className="cb-small cb-strong" aria-disabled={Boolean(making || blocked) || undefined} aria-describedby={reason ? "cb-publish-reason" : undefined} onClick={() => make("web")}>Download the web copy</button>
      <button type="button" className="cb-small cb-strong" aria-disabled={Boolean(making || blocked) || undefined} aria-describedby={reason ? "cb-publish-reason" : undefined} onClick={() => make("scorm")}>Download the TrainLink file (SCORM 1.2)</button>
      <button type="button" className="cb-small" aria-disabled={Boolean(making) || undefined} onClick={() => { if (!making) onDownload(); }}>Download the course file</button>
    </div>
    {reason ? <p className="cb-help" id="cb-publish-reason">{reason}</p> : null}
    <p className="cb-help">Unzip the web copy and open index.html to see it in a browser, or put its files on any web server.</p>
    <p className="cb-status" role="status" aria-live="polite">{status}</p>
  </dialog>;
}
const RULE_NAME_LIST = (items: Check[]) => {
  const counts = new Map<Rule, number>();
  for (const item of items) counts.set(item.rule, (counts.get(item.rule) ?? 0) + 1);
  return [...counts].map(([rule, n]) => `${RULE_NAME[rule]}: ${n}.`).join(" ");
};

/** Saves bytes or words as a file in the author's downloads. Words in parts are saved as one file, never joined first. */
function save(data: string | string[] | Uint8Array, name: string, type = "application/json") {
  const link = document.createElement("a");
  const address = URL.createObjectURL(new Blob(Array.isArray(data) ? data : [data as BlobPart], { type }));
  link.href = address; link.download = name;
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(address), 1000);
}

/**
 * The course builder. An author keeps several courses in this browser, writes each as an outline of lessons, each a
 * stack of blocks; sees it in the application's own player; and keeps it as a course file. Nothing is sent anywhere.
 */
export function CourseBuilder({ media, address }: { media: Media; address: string }) {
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
  const [files, setFiles] = useState<Record<string, OwnFile>>({});
  const [inVersions, setInVersions] = useState<Set<string>>(new Set());
  const [others, setOthers] = useState<{ course: string; title: string; items: KeptFile[] }[]>([]);
  const [filesStatus, setFilesStatus] = useState("");
  const [making, setMaking] = useState<Making>(null);
  const [publishStatus, setPublishStatus] = useState("");
  const [notesStatus, setNotesStatus] = useState("");
  /** The files kept with the open course, with their bytes; `files` holds what the page shows of them. */
  const kept = useRef<Record<string, KeptFile>>({});
  const filesNow = useRef<Record<string, OwnFile>>({});
  filesNow.current = files;
  const latest = useRef<History | null>(null);
  const store = useRef<CourseStore | null>(null);
  const opened = useRef<string | null>(null);
  /** Writes wait for the one before, so two keeps of the same course never cross. */
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const token = useRef(0);
  /** The fingerprint of the open course as this page last opened or kept it: a change from another tab is noticed by it. */
  const basedOn = useRef<string | undefined>(undefined);
  /** The state of the open course this page last kept, so leaving the page knows whether anything is not kept yet. */
  const keptDraft = useRef<Draft | null>(null);
  /** Whether the author has been told that this browser keeps their own files only while the page is open. */
  const toldVisit = useRef(false);
  /** In the outline's "Go to" list below 900 pixels: the place chosen, which opens only when Open is pressed. */
  const [goTo, setGoTo] = useState<Place | null>(null);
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
      // Changes written as the page last closed, before the browser had finished keeping them (store.ts, rescue).
      if (!storage.shared) {
        try {
          const back = await recoverRescued(chosen.store, storage);
          if (back.length) message = `${message ? `${message} ` : ""}Your last changes to ${listed(back.map(record => `“${record.title}”`))}, made as the page closed, are kept.`;
        } catch (error) { if (isQuotaError(error)) message = ROOM_MESSAGE; }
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
    const started = Date.now();
    try {
      // Another tab or window may have changed the course since this page opened or kept it: what it kept is kept as a version.
      const { record, elsewhere } = await keepCourse(kept, id, now.draft, started, basedOn.current);
      if (opened.current === id) { basedOn.current = record.fingerprint; keptDraft.current = now.draft; }
      if (!storage.shared) clearRescue(storage, id, started);
      setCourses(list => [record, ...list.filter(item => item.id !== id)]);
      setSaved(storage.shared ? SHARED : `Draft kept in this browser at ${clock()}.`);
      if (elsewhere) setStatus(ELSEWHERE);
      void checkRoom();
    } catch (error) {
      const short = await checkRoom(error);
      setSaved(short ? ROOM_MESSAGE : "This browser could not keep the draft. Download the course file to keep your work.");
    }
  }), [queued, storage, checkRoom]);

  useEffect(() => {
    if (!ready || !draft || !openId) return;
    const timer = setTimeout(() => { void keepNow(); }, 400);
    return () => clearTimeout(timer);
  }, [draft, ready, openId, keepNow]);
  // Leaving the page straight after a change: the browser may stop before keeping the course has finished, so the
  // course is also written at once to local storage, and the next visit keeps it (store.ts, rescue). Hiding the page
  // (another tab, another window) starts keeping it at once, while the browser still has time.
  useEffect(() => {
    if (!openId) return;
    const leave = () => {
      const id = opened.current, now = latest.current;
      if (id && now && now.draft !== keptDraft.current && !storage.shared) rescue(storage, id, now.draft, basedOn.current);
      void keepNow();
    };
    const hidden = () => { if (document.visibilityState === "hidden") void keepNow(); };
    window.addEventListener("pagehide", leave);
    document.addEventListener("visibilitychange", hidden);
    return () => { window.removeEventListener("pagehide", leave); document.removeEventListener("visibilitychange", hidden); };
  }, [openId, keepNow, storage]);

  // The preview asks this page for the course when it loads (lib/courses/builder/preview.ts).
  useEffect(() => {
    // The author's own files are kept in this browser, so the preview is given this page's addresses for them.
    window.courseBuilderPreview = () => {
      const file = toFile(latest.current!.draft);
      return { course: rewriteInFile(file.course, name => filesNow.current[name]?.url ?? inFileAddress(name)), look: file.look };
    };
    return () => { delete window.courseBuilderPreview; };
  }, []);

  /** Shows the files kept with a course: each gets an address this page can show it at. */
  const showFiles = useCallback((list: KeptFile[]) => {
    for (const file of Object.values(filesNow.current)) URL.revokeObjectURL(file.url);
    kept.current = Object.fromEntries(list.map(item => [item.file, item]));
    const shown = Object.fromEntries(list.map(item => [item.file, { file: item.file, type: item.type, name: item.name, size: item.data.size, url: URL.createObjectURL(item.data) }]));
    filesNow.current = shown;
    setFiles(shown);
  }, []);
  /** The files a kept version of the course still uses, so they are not counted as unused. */
  const loadVersionFiles = useCallback(async (id: string) => {
    const list = await store.current?.listVersions(id) ?? [];
    setInVersions(new Set(list.flatMap(item => usedNames(item.file.course))));
  }, []);
  const loadFiles = useCallback(async (id: string) => {
    const list = await store.current?.listFiles(id).catch(() => []) ?? [];
    if (opened.current === id) showFiles(list);
    await loadVersionFiles(id);
  }, [showFiles, loadVersionFiles]);
  useEffect(() => () => { for (const file of Object.values(filesNow.current)) URL.revokeObjectURL(file.url); }, []);

  /** Opens a kept course to write in. Whoever calls it keeps the course open before first (keepNow). */
  const begin = useCallback((record: CourseRecord, message: string) => {
    const next = draftOf(record);
    if (!next) { say(`“${record.title}” could not be opened. Download its course file to keep it.`); return; }
    opened.current = record.id;
    basedOn.current = record.fingerprint; keptDraft.current = next;
    showFiles([]);
    void loadFiles(record.id);
    const fresh: History = startHistory(next);
    latest.current = fresh;
    setOpenId(record.id); setHistory(fresh);
    setPlace("course"); setView("write"); setMeasured({}); setSaved(""); setStatus(message);
    focusSoon("#cb-title");
  }, [say, showFiles, loadFiles]);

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
  const add = useCallback((next: Draft, message: (record: CourseRecord) => string, id?: string, brought: Record<string, InFile> = {}) => makeRoom(next.course.title, () => void (async () => {
    await keepNow();
    await queued(async () => {
      const kept = store.current;
      if (!kept) return;
      try {
        // In a browser that keeps one course, addCourse removes the course kept before, once the new one is kept.
        const record = await addCourse(kept, next, id, Date.now(), brought);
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
    // Each change is one named step to undo; typing in one place is one step, not one for every letter.
    const next = recordStep(now, action, result.draft);
    latest.current = next;
    setHistory(next);
    return { ok: true, message: "", draft: result.draft };
  }, []);

  /** Keeps a file the author chose with the open course: readied, named by its bytes, and shown at once. */
  const addOwn = useCallback(async (chosen: File, kind: FileKind): Promise<Added> => {
    const id = opened.current, keptStore = store.current;
    if (!id || !keptStore) return { ok: false, message: "No course is open." };
    const ready = await prepare(chosen, kind);
    if ("problem" in ready) return { ok: false, message: ready.problem };
    const print = await bytesPrint(ready.data);
    const name = nameFor(chosen.name, ready.type, print, taken => Boolean(kept.current[taken]) && kept.current[taken].print !== print);
    if (!kept.current[name]) {
      const room = roomProblem(Object.values(kept.current).reduce((sum, item) => sum + item.data.size, 0), ready.data.length, chosen.name);
      if (room) return { ok: false, message: room };
      const item: KeptFile = { course: id, file: name, type: ready.type, name: chosen.name, data: new Blob([ready.data as Uint8Array<ArrayBuffer>], { type: ready.type }), print };
      try { await queued(() => keptStore.putFile(item)); } catch (error) {
        return { ok: false, message: await checkRoom(error) ? ROOM_MESSAGE : `“${chosen.name}” could not be kept in this browser. Try again.` };
      }
      kept.current = { ...kept.current, [name]: item };
      const shown = { ...filesNow.current, [name]: { file: name, type: item.type, name: item.name, size: item.data.size, url: URL.createObjectURL(item.data) } };
      filesNow.current = shown;
      setFiles(shown);
      void checkRoom();
    }
    const total = Object.values(kept.current).reduce((sum, item) => sum + item.data.size, 0);
    if (total > COURSE_NOTE) setTimeout(() => say(sizeNote(total)), 1500);
    // A browser that keeps one course keeps no files between visits: the author is told once, after what was added.
    else if (!keptStore.keepsFiles && !toldVisit.current) { toldVisit.current = true; setTimeout(() => say(VISIT_FILES), 1500); }
    return { ok: true, file: name, name: chosen.name, width: ready.width, height: ready.height, seconds: ready.seconds, pages: ready.pages, bytes: ready.bytes };
  }, [queued, checkRoom, say]);

  /** Undo or Redo one step: it is named, and focus moves to the place that changed. */
  function step(back: boolean) {
    const now = latest.current;
    if (!now) return;
    const moved = back ? undoStep(now) : redoStep(now);
    if (!moved) { say(back ? "There is nothing to undo." : "There is nothing to redo."); return; }
    latest.current = moved.history; setHistory(moved.history);
    say(moved.said);
    // The preview draws the course once, when it opens, so it starts again to show the change.
    if (view === "preview") { setVersion(n => n + 1); return; }
    if (view === "write") goWhere(moved.where, moved.history.draft);
  }
  /** Shows the place a step changed and puts focus there. */
  function goWhere(where: Where, now: Draft) {
    const lesson = where.lesson && now.course.lessons.some(item => item.id === where.lesson) ? where.lesson : undefined;
    const block = lesson && where.block && now.course.lessons.find(item => item.id === lesson)!.blocks.some(entry => entry.key === where.block) ? where.block : undefined;
    if (where.outline || !lesson) {
      setPlace("course");
      focusSoon(...(lesson ? [`[data-lesson-id="${CSS.escape(lesson)}"] [data-tool="open"]`] : []), "#cb-main");
      return;
    }
    setPlace(lesson);
    focusSoon(...(block ? [`#cb-block-${block}`] : []), "#cb-lesson-title", "#cb-main");
  }
  // Ctrl+Z (Command+Z) undoes, and Ctrl+Shift+Z or Ctrl+Y redoes, when focus is not in a text field. In a text field
  // the browser's own Undo works on the words being typed.
  const stepRef = useRef(step);
  stepRef.current = step;
  useEffect(() => {
    if (!openId) return;
    const press = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || typing(event.target) || document.querySelector("dialog[open]")) return;
      const key = event.key.toLowerCase();
      if (key === "z" || (key === "y" && event.ctrlKey && !event.metaKey)) {
        event.preventDefault();
        stepRef.current(key === "z" && !event.shiftKey);
      }
    };
    document.addEventListener("keydown", press);
    return () => document.removeEventListener("keydown", press);
  }, [openId]);

  const inHistory = useMemo(() => history ? historyFiles(history) : new Set<string>(), [history]);
  const keptFiles = useMemo<CourseFiles>(() => ({ files: Object.fromEntries(Object.values(files).map(file => [file.file, { type: file.type, name: file.name }])), inVersions, inHistory }), [files, inVersions, inHistory]);
  // "Go to" shows the place that is open until the author chooses another one.
  useEffect(() => { setGoTo(null); }, [place]);
  const list = useMemo(() => draft ? runChecks(draft, media, Object.fromEntries(Object.entries(measured).map(([lesson, item]) => [lesson, item.failures])), keptFiles) : [], [draft, media, measured, keptFiles]);
  const places = useMemo(() => draft ? placesOf(draft) : new Map<string, FilePlace[]>(), [draft]);

  // Measure contrast where a block has a coloured background: one lesson at a time, in a player kept off screen.
  useEffect(() => {
    if (!draft || measure) return;
    const timer = setTimeout(() => {
      const lessons = draft.course.lessons;
      for (const [index, lesson] of lessons.entries()) {
        const coloured = lesson.blocks.some(entry => entry.background !== "white");
        const signature = coloured ? lookOf(lesson) : "";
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

  function go(next: Place) { setPlace(next); setView("write"); setStatus(""); focusSoon("#cb-main"); }
  function show(next: View) {
    if (next === "preview") setVersion(n => n + 1);
    if ((next === "files" || next === "checks") && opened.current) void loadVersionFiles(opened.current);
    if (next === "files") { setFilesStatus(""); void loadOthers(); }
    if (next === "checks") setMeasured(all => Object.fromEntries(Object.entries(all).filter(([, item]) => !item.failed)));
    if (next === "notes") setNotesStatus("");
    setView(next); setStatus("");
    focusSoon("#cb-main");
  }
  function goToCheck(check: Check) {
    setPublishing(false);
    if (check.file) { setView("files"); setFilesStatus(""); void loadOthers(); focusSoon(`#cb-file-${CSS.escape(check.file)}`, "#cb-main"); return; }
    setPlace(check.lesson ?? "course"); setView("write");
    focusSoon(check.block ? `#cb-block-${check.block}` : check.lesson ? `#cb-introduction-${CSS.escape(check.lesson)}` : /cover/i.test(check.message) ? "#cb-cover" : "#cb-main", "#cb-main");
  }

  /** Shows a match of Find and replace in its place, with its words selected. */
  function goToMatch(match: Match) {
    setPlace(match.lesson ?? "course"); setView("write");
    const field = `[data-fid="${CSS.escape([match.target.at, "lesson" in match.target ? match.target.lesson : "", "block" in match.target ? match.target.block : "", ...match.path].join("/"))}"]`;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const element = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(field);
      if (!element) { focusSoon(...(match.block ? [`#cb-block-${match.block}`] : []), "#cb-main"); return; }
      for (let at = element.parentElement; at; at = at.parentElement) if (at instanceof HTMLDetailsElement) at.open = true;
      element.focus();
      element.setSelectionRange?.(match.start, match.end);
    }));
  }
  function goToNote(lesson: string, block?: string) {
    setPlace(lesson); setView("write");
    focusSoon(...(block ? [`#cb-block-${block}`] : []), "#cb-lesson-title", "#cb-main");
  }

  /** A copy of the open course for someone to review: its words fixed, notes welcome. It keeps the course's own files. */
  async function downloadReview() {
    const kept = store.current, now = latest.current, id = opened.current;
    if (!kept || !now || !id) return;
    await keepNow();
    const file = toFile({ ...now.draft, review: { of: id } });
    const name = fileName(file.course.title).replace(/\.course\.json$/, "-for-review.course.json");
    try { save((await downloadParts(newId(), file, await kept.listFiles(id))).parts, name); } catch { setNotesStatus("The copy for review could not be made. Try again; the course is kept as it is."); return; }
    const message = `A copy for review is downloaded: ${name}. Send it to the person reviewing. They open it in the course builder, add notes and send it back; then choose Bring in notes from a returned copy.`;
    setNotesStatus(message);
  }
  /** Notes from a returned copy, each on its lesson and block. A note whose block has changed goes on its lesson. */
  async function bringInNotes(file: File) {
    if (!latest.current) return;
    let result: ReturnType<typeof openFile>;
    // Only the notes are taken from a returned copy, so it opens without the photographs and recordings it names.
    try { result = openFile(JSON.parse(await file.text()), { kept: true }); } catch { result = { ok: false, problem: "This file could not be read as a course file." }; }
    if (!result.ok) { setNotesStatus(result.problem); return; }
    const found = bringIn(latest.current.draft, result.draft);
    if (!found.placed.length) {
      const message = found.already ? `Every note in ${file.name} is already here.` : `${file.name} has no notes to bring in.`;
      setNotesStatus(message); return;
    }
    const done = edit({ type: "addNotes", notes: found.placed, brought: true });
    const n = found.placed.length;
    const message = done.ok
      ? `Brought in ${n === 1 ? "1 note" : `${n} notes`} from ${file.name}.${found.moved ? ` ${found.moved === 1 ? "1 was on a block that has changed, so it is" : `${found.moved} were on blocks that have changed, so they are`} on ${found.moved === 1 ? "its lesson" : "their lessons"}.` : ""}${found.already ? ` ${found.already} ${found.already === 1 ? "was" : "were"} already here.` : ""} Undo takes them out again.`
      : done.message;
    setNotesStatus(message);
  }

  /** Downloads a course's file: the open course as it is now, or a kept one. Downloading clears the change marker. */
  async function download(id: string) {
    const kept = store.current;
    if (!kept) return;
    if (id === opened.current) await keepNow();
    const record = courses.find(item => item.id === id) ?? await kept.get(id);
    const now = id === opened.current && latest.current ? toFile(latest.current.draft) : record?.file;
    if (!now) return;
    // The course file holds the files the course uses, in base64; the marker is the course's own words. A file the course
    // names that this browser does not have is named in the file as absent, so the file still opens.
    const name = fileName(now.course.title);
    let made: Awaited<ReturnType<typeof downloadParts>>;
    try {
      made = await downloadParts(id, now, await kept.listFiles(id));
      save(made.parts, name);
    } catch (error) { await failed(error, "The course file could not be made. Try again; the course is still kept in this browser."); return; }
    const message = `Course file downloaded: ${name}${made.held.length ? `, ${sizeOf(made.size)}, with the course’s own files` : ""}.${made.absent.length ? ` ${absentWords(made.absent)}` : " Open it here again at any time."}`;
    say(message);
    if (publishing) setPublishStatus(message);
    try {
      const marked = await queued(async () => markDownloaded(kept, id, await fingerprint(fileText(id, now))));
      if (marked) setCourses(items => items.map(item => item.id === id ? marked : item));
    } catch (error) { await failed(error, `Course file downloaded: ${name}.`); }
  }

  async function readFile(file: File) {
    let value: unknown;
    let result: ReturnType<typeof openFile>;
    try { value = JSON.parse(await file.text()); result = openFile(value); } catch { result = { ok: false, problem: "This file could not be read as a course file." }; }
    if (!result.ok) { say(result.problem); return; }
    const next = result.draft, brought = result.files, id = fileId(value), kept = store.current;
    const same = id && kept ? await kept.get(id) : undefined;
    // A course file written where some of its files were not kept names them; the checks list where to add them again.
    const lacking = result.absent.length ? ` The file does not hold ${listed(result.absent.map(name => `“${name}”`))}: the checks list where to add ${result.absent.length === 1 ? "it" : "them"} again.` : "";
    const message = (record: CourseRecord) => `Opened “${record.title}” from ${file.name}. It is kept in Your courses.${lacking}`;
    // A browser that keeps one course: the file takes the place of the kept course, which add() asks about first.
    if (!same || !id || mode === "one") { add(next, message, id ?? newId(), brought); return; }
    setAsk({
      title: `“${same.title}” is already kept here`,
      body: `The file ${file.name} holds the same course. Keep both, or put the file in place of the kept one? The kept one is kept as a version first.`,
      yes: "Keep both",
      act: () => add(next, record => `Opened “${record.title}” from ${file.name}. Both are kept in Your courses.${lacking}`, undefined, brought),
      also: { label: "Replace the kept one", act: () => void (async () => {
        await keepNow();
        await queued(async () => {
          try {
            const record = await replaceCourse(kept!, id, next, Date.now(), brought);
            await refresh();
            begin(record, `“${record.title}” from ${file.name} is open. The course it replaced is kept as a version.${lacking}`);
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
    opened.current = null; latest.current = null; basedOn.current = undefined; keptDraft.current = null;
    setOpenId(null); setHistory(null); setPublishing(false); setSaved(""); showFiles([]);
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
  /** Makes the copy, or says in the dialog why it cannot be made with that title. */
  function makeCopy(title: string): string {
    const kept = store.current, id = copying;
    const original = courses.find(item => item.id === id);
    if (!kept || !id || !original) return "";
    if (fileName(title) === fileName(original.title)) return "Give the copy a title of its own, so its course file has its own name.";
    setCopying(null);
    makeRoom(title, () => void queued(async () => {
      try {
        // In a browser that keeps one course, the copy takes the original's place once it is kept (store.ts, addCourse).
        const { record, left } = await copyCourse(kept, id, title);
        await refresh();
        say(`Copy made: “${record.title}”.${left.length ? ` It leaves out ${listed(left)}, which belong to “${original.title}”.` : ""}`);
        focusSoon(`[data-tool="open"][data-course="${record.id}"]`);
      } catch (error) { await failed(error, "The copy could not be made. Try again."); }
    }));
    return "";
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
  async function downloadVersion(chosen: VersionRecord) {
    const stamp = new Date(chosen.time).toISOString().slice(0, 16).replace(/[-:T]/g, "");
    const name = fileName(chosen.title).replace(/\.course\.json$/, `-${stamp}.course.json`);
    try {
      const made = await downloadParts(chosen.course, chosen.file, await store.current?.listFiles(chosen.course) ?? []);
      save(made.parts, name);
      say(`Version downloaded: ${name}.${made.absent.length ? ` ${absentWords(made.absent)}` : ""}`);
    } catch (error) { await failed(error, "The version could not be downloaded. Try again."); }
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

  // Files.
  async function loadOthers() {
    const keptStore = store.current, id = opened.current;
    if (!keptStore || !id) return;
    const all = await keptStore.listFiles().catch(() => [] as KeptFile[]);
    const titles = new Map(courses.map(item => [item.id, item.title]));
    const byCourse = new Map<string, KeptFile[]>();
    for (const item of all) if (item.course !== id && titles.has(item.course)) byCourse.set(item.course, [...(byCourse.get(item.course) ?? []), item]);
    setOthers([...byCourse].map(([course, items]) => ({ course, title: titles.get(course)!, items })));
  }
  function goToPlace(where: FilePlace) {
    setPlace(where.lesson ?? "course"); setView("write");
    focusSoon(where.block ? `#cb-block-${where.block}` : where.lesson ? `#cb-introduction-${CSS.escape(where.lesson)}` : "#cb-cover", "#cb-main");
  }
  function replaceOwn(from: string, added: Extract<Added, { ok: true }>) {
    const result = edit({ type: "replaceFile", from: inFileAddress(from), to: inFileAddress(added.file), width: added.width, height: added.height, seconds: added.seconds,
      pages: added.pages || undefined, bytes: added.bytes, document: documentType(added.file) });
    const old = files[from]?.name ?? from;
    const words = result.ok ? `“${old}” is replaced by “${added.name}” everywhere the course uses it. Descriptions and transcripts are kept; check that they still fit.${added.file.match(/\.docx?$/) ? " Check the number of pages too." : ""}` : result.message;
    setFilesStatus(words); say(words);
    if (result.ok) focusSoon(`#cb-file-${CSS.escape(added.file)}`);
  }
  function removeOwn(chosen: OwnFile[]) {
    const keptStore = store.current, id = opened.current;
    // A file Undo or Redo can bring back stays while the page is open.
    const list = chosen.filter(file => !inHistory.has(file.file));
    if (!keptStore || !id || !list.length) return;
    const names = list.map(file => `“${file.name}”`);
    setAsk({
      title: list.length === 1 ? `Remove ${names[0]}?` : `Remove ${list.length} unused files?`,
      body: `${listed(names)} ${list.length === 1 ? "is" : "are"} not used in the course or in any kept version of it, and will be removed from this browser. This cannot be undone.`,
      yes: list.length === 1 ? "Remove the file" : "Remove the files",
      act: () => void queued(async () => {
        try {
          for (const file of list) await keptStore.removeFile(id, file.file);
          await loadFiles(id);
          const words = `${listed(names)} ${list.length === 1 ? "was" : "were"} removed.`;
          setFilesStatus(words); say(words);
          focusSoon("#cb-files-title");
        } catch (error) { await failed(error, "The files could not be removed. Try again."); }
      }),
    });
  }
  function useOther(item: KeptFile) {
    const keptStore = store.current, id = opened.current;
    if (!keptStore || !id) return;
    void queued(async () => {
      try {
        await keptStore.putFile({ ...item, course: id });
        await loadFiles(id);
        const words = `“${item.name}” is now kept with this course too. Choose it where a block asks for a ${FILE_TYPES[item.type]?.kind === "picture" ? "photograph" : FILE_TYPES[item.type]?.kind === "recording" ? "recording" : "document"}: it is listed with your own files.`;
        setFilesStatus(words); say(words);
      } catch (error) { await failed(error, `“${item.name}” could not be kept with this course. Try again.`); }
    });
  }

  // Publishing.
  async function makePackage(what: "web" | "scorm") {
    const now = latest.current, id = opened.current;
    if (!now || !id || making) return;
    // Checked as the command line checks it: the Toolkit course with its worksheets, any other course on its own.
    const checked = forPackages(now.draft);
    if (!checked.ok) { setPublishStatus(checked.problem); return; }
    const file = toFile(now.draft);
    const name = packageId(fileName(file.course.title));
    const label = what === "web" ? "the web copy" : "the TrainLink file";
    setMaking({ what, words: `making ${label}.` });
    setPublishStatus(`Making ${label}…`);
    try {
      const own = Object.fromEntries(Object.values(kept.current).map(item => [item.file, item.data]));
      const made = await makePackages({ id: name, course: checked.course, look: file.look, home: homeFor(checked.course), address, files: own,
        progress: words => { setMaking({ what, words: words.charAt(0).toLowerCase() + words.slice(1) }); setPublishStatus(words); } });
      const data = what === "web" ? made.web : made.scorm;
      const zipName = `${name}-${what === "web" ? "web" : "scorm12"}.zip`;
      save(data, zipName, "application/zip");
      setPublishStatus(`${what === "web" ? "The web copy" : "The TrainLink file"} is ready: ${zipName}, ${sizeOf(data.length)}. It is in your downloads.`);
    } catch (error) {
      setPublishStatus(packageFailure(error, what));
    } finally { setMaking(null); }
  }

  const statusLine = <p className="cb-status" role="status" aria-live="polite">{status}</p>;

  if (!ready) return <div className="course-builder"><h1>Course builder</h1><p>Opening…</p></div>;

  if (!draft) return <div className="course-builder">
    <header className="cb-head"><div><h1 id="cb-title" tabIndex={-1}>Course builder</h1>
      <p className="cb-lead">Write a course as a list of lessons. Build each lesson from blocks: text, photographs, recordings, cards, questions. See it as a learner will, then keep it as a course file.</p></div></header>
    {statusLine}
    <Courses courses={courses} mode={mode} room={room} say={say}
      onStart={(title, pattern) => add(pattern ? patternCourse(title, pattern) : newCourse(title), record => `Started “${record.title}”${pattern ? `, with ${record.lessons} lessons from the pattern. Their starter words are listed in the checks until you replace them` : ""}.`)}
      onOpenFile={file => void readFile(file)} onToolkit={() => void openToolkit()}
      onOpen={id => void openKept(id)} onDownload={id => void download(id)} onCopy={id => setCopying(id)}
      onVersions={id => void openVersions(id)} onDelete={id => void askDelete(id)} />
    <Versions course={versionsCourse} versions={versions} undo={undo} status={status} onClose={() => { setVersionsOf(null); setUndo(null); }}
      onKeep={keepThis} onRestore={restore} onUndo={undoLast} onDownload={chosen => void downloadVersion(chosen)}
      onDelete={chosen => setAsk({ title: "Delete this version?", body: `“${versionName(chosen)}”, ${when(chosen.time)}, will be deleted. This cannot be undone.`, yes: "Delete the version", act: () => deleteVersion(chosen) })} />
    <CopyDialog course={courses.find(item => item.id === copying) ?? null} onClose={() => setCopying(null)} onCopy={makeCopy} />
    <Confirm ask={ask} onClose={() => setAsk(null)} />
  </div>;

  const lessons = draft.course.lessons;
  const waiting = lessons.some(lesson => lesson.blocks.some(entry => entry.background !== "white") && measured[lesson.id]?.signature !== lookOf(lesson));
  const unmeasured = lessons.flatMap((lesson, i) => measured[lesson.id]?.failed ? [`lesson ${i + 1}, ${lesson.title}`] : []);
  const lessonIndex = lessons.findIndex(lesson => lesson.id === place);
  const current = lessonIndex >= 0 ? lessons[lessonIndex] : null;
  const review = Boolean(draft.review);
  const waitingNotes = openNotes(draft);
  const notesName = `Notes (${waitingNotes} open)`;
  const views: { id: View; name: string }[] = review
    ? [{ id: "write", name: "Read and add notes" }, { id: "preview", name: "Preview" }, { id: "checks", name: `Checks (${list.length})` }, { id: "notes", name: "Notes" }]
    : [{ id: "write", name: "Write" }, { id: "preview", name: "Preview" }, { id: "checks", name: `Checks (${list.length})` }, { id: "find", name: "Find and replace" }, { id: "notes", name: "Notes" }, { id: "files", name: "Files" }];
  const record = courses.find(item => item.id === openId);
  const changed = record ? changedSinceDownload(record) : false;
  const openInput = <label className="cb-small cb-file">Open a course file<input type="file" accept=".json,application/json" className="cb-visually-hidden" onChange={event => { const file = event.target.files?.[0]; if (file) void readFile(file); event.target.value = ""; }} /></label>;

  return <BuilderContext.Provider value={{ draft, media, edit, say, files, addOwn, review }}>
    <div className="course-builder">
      <header className="cb-head">
        <div>
          <h1 id="cb-title" tabIndex={-1}>Course builder</h1>
          <p className="cb-course-name">{draft.course.title}{review ? <span className="cb-review-mark">, a copy for review</span> : null}</p>
        </div>
        <div className="cb-bar" role="group" aria-label="Course file">
          <button type="button" className="cb-small" aria-disabled={!history!.past.length || undefined} onClick={() => step(true)}>Undo</button>
          <button type="button" className="cb-small" aria-disabled={!history!.future.length || undefined} onClick={() => step(false)}>Redo</button>
          <button type="button" className="cb-small" aria-describedby={changed ? "cb-changed" : undefined} onClick={() => void download(openId!)}>Download the course file</button>
          {openInput}
          <button type="button" className="cb-small" onClick={() => void close()}>Close this course</button>
          <button type="button" className="cb-small" data-tool="notes-count" aria-current={view === "notes" ? "page" : undefined} onClick={() => show("notes")}>{notesName}</button>
          {review ? null : <button type="button" className="cb-small cb-strong" onClick={() => { setPublishStatus(""); setPublishing(true); }}>Publish</button>}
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
          {/* Choosing in the list changes nothing until Open is pressed, so the arrow keys move through it freely. */}
          <form className="cb-field cb-nav-select" onSubmit={event => { event.preventDefault(); go(goTo ?? (current ? current.id : "course")); }}>
            <label htmlFor="cb-go">Go to</label>
            <div className="cb-go-row">
              <select id="cb-go" value={goTo ?? (current ? current.id : "course")} onChange={event => setGoTo(event.target.value)}>
                <option value="course">Course details and lessons</option>
                {lessons.map((lesson, index) => <option key={lesson.id} value={lesson.id}>Lesson {index + 1}: {lesson.title}</option>)}
              </select>
              <button type="submit" className="cb-small">Open</button>
            </div>
          </form>
        </nav> : null}
        <div className="cb-main" id="cb-main" tabIndex={-1}>
          {view === "write" && !current ? review ? <ReviewOutline onOpen={go} /> : <Outline onOpen={go} onDelete={deleteLesson} /> : null}
          {view === "write" && current ? review
            ? <ReviewLesson key={current.id} lesson={current} number={lessonIndex + 1} total={lessons.length} reviewer={draft.review?.name} />
            : <LessonEditor key={current.id} lesson={current} number={lessonIndex + 1} total={lessons.length} /> : null}
          {view === "find" && !review ? <FindView onGo={goToMatch} /> : null}
          {view === "notes" ? <NotesView review={review} reviewer={draft.review?.name ?? ""} status={notesStatus} onGo={goToNote}
            onReviewCopy={() => void downloadReview()} onBringIn={file => void bringInNotes(file)} /> : null}
          {view === "preview" ? <Preview draft={draft} place={place} version={version} /> : null}
          {view === "checks" ? <Checks list={list} measuring={waiting} unmeasured={unmeasured} onGo={goToCheck} /> : null}
          {view === "files" && !review ? <FilesView media={media} places={places} inVersions={inVersions} inHistory={inHistory} visit={mode !== "kept"} others={others} status={filesStatus} onGo={goToPlace}
            onReplace={replaceOwn} onRemove={file => removeOwn([file])} onRemoveUnused={removeOwn} onUse={useOther} /> : null}
        </div>
      </div>

      {measure ? <iframe className="cb-measure" title="Contrast measurement" aria-hidden="true" tabIndex={-1} src={`${PREVIEW}?measure=${measure.token}#lesson-${measure.index + 1}`} /> : null}

      <PublishDialog open={publishing} list={list} waiting={waiting || unmeasured.length > 0} changed={changed} making={making} status={publishStatus}
        onMake={what => void makePackage(what)} onDownload={() => void download(openId!)} onGo={goToCheck}
        onChecks={() => { setPublishing(false); show("checks"); }} onClose={() => setPublishing(false)} />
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
