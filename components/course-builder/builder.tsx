"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { apply, forPreview, newCourse, openFile, toFile, type Action, type CourseFile, type Draft, type DraftLesson } from "@/lib/courses/builder/draft";
import type { Match } from "@/lib/courses/builder/find";
import { historyFiles, record as recordStep, redo as redoStep, startHistory, undo as undoStep, type History, type Where } from "@/lib/courses/builder/history";
import { bringIn, openNotes } from "@/lib/courses/builder/notes";
import { patternCourse, type CoursePattern } from "@/lib/courses/builder/patterns";
import { checks as runChecks, placesOf, RULE_NAME, stopping, summary, type Check, type ContrastFinding, type CourseFiles, type Media, type Place as FilePlace, type Rule } from "@/lib/courses/builder/checks";
import { COURSE_NOTE, documentType, FILE_TYPES, inFileAddress, nameFor, rewriteInFile, roomProblem, sizeOf, usedNames, type FileKind, type InFile } from "@/lib/courses/builder/in-file";
import { prepare, sizeNote } from "@/lib/courses/builder/prepare";
import type { BuilderHost, FolderNote, FoundCopy, MovePlan, OpenTrouble, PublishFolder, SetAside, WayOn } from "@/lib/courses/builder/host";
import { packageFailure, publishInto, readyToPublish } from "@/lib/courses/builder/publish";
import { APPLICATIONS, applicationOf } from "@/lib/courses/engine/packages";
import {
  addCourse, bytesPrint, CHANGED_MESSAGE, changedSinceDownload, copyCourse, deleteCourse, downloadParts, draftOf, fileId, fileName, fileText, fingerprint, isQuotaError,
  keepCourse, keepVersion, listed, markDownloaded, newId, replaceCourse, restoreVersion, ROOM_MESSAGE, undoRestore,
  type CourseRecord, type CourseStore, type KeptFile, type VersionRecord,
} from "@/lib/courses/builder/store";
import { BuilderContext, focusSoon, type Added, type OwnFile, type Outcome } from "./context";
import { CopyDialog, Courses, Versions, versionName, when } from "./courses";
import { AboutPanel, FolderNotes, SetAsideList, TroublePanel, WherePanel, type About, type Folder } from "./application";
import { Confirm, useDialog, type Ask } from "./dialogs";
import { FindView } from "./find";
import { LessonEditor } from "./lesson-editor";
import { NotesView } from "./notes";
import { Outline } from "./outline";
import { FilesView } from "./own-files";
import { ReviewLesson, ReviewOutline } from "./review";
import "./builder.css";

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
  interface Window { courseBuilderPreview?: () => { course: CourseFile["course"]; look: CourseFile["look"]; site: string }; }
}

const SHARED = "Drafts are not kept here after Course Builder closes. Download the course file to keep your work.";
/** Where one course is kept and no files once the application closes (store.ts, singleDraftStore). */
const VISIT_FILES = "Your own photographs, recordings and documents are kept only while Course Builder is open. Download the course file to keep them with the course.";
const ELSEWHERE = "This course was also changed somewhere else while it was open here, for example on another computer that shares the courses folder. What was kept there is kept as a version: close the course and choose Versions to see it.";
/** What the course file says about files it could not hold. */
const absentWords = (names: string[]) => `${names.length === 1 ? `“${names[0]}” is` : `${listed(names.map(name => `“${name}”`))} are`} not kept with this course, so the course file names ${names.length === 1 ? "it" : "them"} without holding ${names.length === 1 ? "it" : "them"}. The checks list where to add ${names.length === 1 ? "it" : "them"} again.`;
const clock = () => new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
/** How often a course that could not be kept is tried again, for as long as it stays open. */
const KEEP_AGAIN = 15_000;
/**
 * What the author reads while the open course is not kept. `why` is the reason the disk gave, in plain words, said
 * without its own "Try again": the line says that Course Builder keeps trying.
 */
const notKeptWords = (why: string) => `The changes to this course are not kept yet. ${why.replace(/\s*Try again\.$/, "")} Course Builder keeps trying. Download the course file to put your work somewhere safe meanwhile.`.replace(/\s+/g, " ");
/** A course set aside, read: its title, or nothing when its words are not a course file. */
const asideTitle = (item: SetAside): string => { try { const title = (JSON.parse(item.text) as { course?: { title?: unknown } }).course?.title; return typeof title === "string" ? title : ""; } catch { return ""; } };

/** The course drawn by the application's own player, at the width of a desktop, a tablet or a phone. */
function Preview({ draft, place, version, address }: { draft: Draft; place: Place; version: number; address: string }) {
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
    <p className="cb-help">This is the course as a learner sees it in {APPLICATIONS[applicationOf(draft.course)].name}, drawn by that application’s own course player. Recordings, cards and questions work as they do for a learner. A download link saves its file only in the published course.</p>
    <div className="cb-row">
      <div className="cb-field cb-shown">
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
        <iframe key={`${version}-${hash}-${device}`} title={`Preview at ${WIDTHS.find(item => item.id === device)!.name.toLowerCase()} width`} src={`${address}?v=${version}${hash}`}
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
/** What publishing wrote: the folder, and each file with what it is for. */
type Published = { folder: PublishFolder; files: { name: string; size: string; use: string }[] } | null;

/**
 * Publish: the checks first, then the web copy, the TrainLink file (SCORM 1.2) and the course file, each a download.
 * Checks that would break a package stop the two packages until they are put right; the rest are listed.
 */
function PublishDialog({ open, list, waiting, changed, making, status, whose, published, onPublish, onDownload, onGo, onChecks, onClose }: {
  open: boolean; list: Check[]; waiting: boolean; changed: boolean; making: Making; status: string; whose: string; published: Published;
  onPublish: (choose: boolean) => void; onDownload: () => void; onGo: (check: Check) => void; onChecks: () => void; onClose: () => void;
}) {
  const { dialog, giveBack } = useDialog(open, "#cb-publish-title");
  const stops = stopping(list);
  const others = list.filter(item => !item.stops);
  const blocked = stops.length > 0;
  const reason = making ? `Wait: ${making.words}` : blocked ? `Put right the ${stops.length === 1 ? "thing" : `${stops.length} things`} above first.` : "";
  const make = (choose: boolean) => { if (!making && !blocked) onPublish(choose); };
  return <dialog ref={dialog} className="cb-dialog" aria-labelledby="cb-publish-title" onClose={() => { giveBack(); onClose(); }}>
    <div className="cb-dialog-head">
      <h2 id="cb-publish-title" tabIndex={-1}>Publish</h2>
      <button type="button" className="cb-small" onClick={() => dialog.current?.close()}>Close</button>
    </div>
    <p>Publishing writes three files into one folder: a web copy that opens in a browser, a TrainLink file (SCORM 1.2), and the course file. The web copy and the TrainLink file carry the {whose}.</p>
    <p className="cb-help">The folder is Published, then the course’s name, inside your courses folder, unless you choose another folder.</p>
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
      <button type="button" className="cb-small cb-strong" aria-disabled={Boolean(making || blocked) || undefined} aria-describedby={reason ? "cb-publish-reason" : undefined} onClick={() => make(false)}>Publish</button>
      <button type="button" className="cb-small" aria-disabled={Boolean(making || blocked) || undefined} aria-describedby={reason ? "cb-publish-reason" : undefined} onClick={() => make(true)}>Choose another folder</button>
      <button type="button" className="cb-small" aria-disabled={Boolean(making) || undefined} onClick={() => { if (!making) onDownload(); }}>Download the course file</button>
    </div>
    {reason ? <p className="cb-help" id="cb-publish-reason">{reason}</p> : null}
    {published ? <section aria-labelledby="cb-published">
      <h3 id="cb-published">Published</h3>
      <p>The files are in <span className="cb-path">{published.folder.path}</span></p>
      <ul className="cb-published-list">{published.files.map(file => <li key={file.name}><strong>{file.name}</strong> ({file.size}). {file.use}</li>)}</ul>
      <p><button type="button" className="cb-small" onClick={() => void published.folder.open()}>Open the folder</button></p>
    </section> : null}
    <p className="cb-status" role="status" aria-live="polite">{status}</p>
  </dialog>;
}
const RULE_NAME_LIST = (items: Check[]) => {
  const counts = new Map<Rule, number>();
  for (const item of items) counts.set(item.rule, (counts.get(item.rule) ?? 0) + 1);
  return [...counts].map(([rule, n]) => `${RULE_NAME[rule]}: ${n}.`).join(" ");
};

/**
 * Course Builder. An author keeps several courses on their own computer, writes each as an outline of lessons, each a
 * stack of blocks; sees it in the application's own player; and keeps it as a course file. Nothing is sent anywhere.
 * `host` is the place the builder runs in (lib/courses/builder/host.ts).
 */
export function CourseBuilder({ media, host }: { media: Media; host: BuilderHost }) {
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
  /** The files kept versions of the open course use. Null until they have been listed for this course: until then no file is taken to be unused. */
  const [inVersions, setInVersions] = useState<Set<string> | null>(null);
  const [others, setOthers] = useState<{ course: string; title: string; items: KeptFile[] }[]>([]);
  const [filesStatus, setFilesStatus] = useState("");
  const [making, setMaking] = useState<Making>(null);
  const [publishStatus, setPublishStatus] = useState("");
  const [published, setPublished] = useState<Published>(null);
  const [folder, setFolder] = useState<Folder | null>(null);
  const [whereOpen, setWhereOpen] = useState(false);
  const [plan, setPlan] = useState<MovePlan | null>(null);
  const [whereStatus, setWhereStatus] = useState("");
  const [about, setAbout] = useState<About | null>(null);
  /** Why the place courses are kept was not opened, with the ways on; and why the list of courses could not be read. */
  const [trouble, setTrouble] = useState<OpenTrouble | null>(null);
  const [listProblem, setListProblem] = useState("");
  /** Files where courses are kept that could not be read just now, and other copies found beside a course. */
  const [notes, setNotes] = useState<FolderNote[]>([]);
  /** Courses that could not be kept when Course Builder last closed, set aside in the application's own data. */
  const [asides, setAsides] = useState<SetAside[]>([]);
  /** Other copies of the course whose versions are shown, and its versions that cannot be read now. */
  const [copies, setCopies] = useState<FoundCopy[]>([]);
  const [versionNotes, setVersionNotes] = useState<FolderNote[]>([]);
  /** True while the open course has changes that could not be kept: it is tried again until it is. */
  const [unkept, setUnkept] = useState(false);
  /** Why the last keep failed, in plain words; and the courses a copy was set aside for in this sitting. */
  const keepFailure = useRef("");
  const setAsideFor = useRef(new Set<string>());
  const modeNow = useRef(mode);
  modeNow.current = mode;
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
  /** The fingerprint of the open course as this window last opened or kept it: a change made elsewhere is noticed by it. */
  const basedOn = useRef<string | undefined>(undefined);
  /** The state of the open course this page last kept, so leaving the page knows whether anything is not kept yet. */
  const keptDraft = useRef<Draft | null>(null);
  /** Whether the author has been told that their own files are kept only while the application is open. */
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
  /** What the last list of courses could not read, and other copies found beside a course. */
  const lookForNotes = useCallback(async () => { if (host.unread) setNotes(await host.unread().catch(() => [])); }, [host]);
  const refresh = useCallback(async () => {
    if (!store.current) return;
    setCourses(await store.current.list());
    setListProblem("");
    void lookForNotes();
  }, [lookForNotes]);
  /** After a refused write, or when the computer is nearly full, the author is asked to make room. */
  const checkRoom = useCallback(async (error?: unknown) => {
    const short = (error !== undefined && isQuotaError(error)) || await host.shortOfRoom().catch(() => false);
    setRoom(short);
    return short;
  }, [host]);
  const failed = useCallback(async (error: unknown, otherwise: string) => { say(await checkRoom(error) ? ROOM_MESSAGE : otherwise); }, [checkRoom, say]);

  /**
   * Opens the place courses are kept, and shows Your courses. A place that could not be opened is a question for the
   * author (`trouble`), and a list that could not be read is said as that: neither is ever shown as an empty list.
   */
  const gone = useRef(false);
  const openCourses = useCallback(async () => {
    let chosen: Awaited<ReturnType<BuilderHost["open"]>>;
    try { chosen = await host.open(); } catch (error) {
      if (gone.current) return;
      setTrouble({ title: "The courses folder could not be opened", words: [error instanceof Error ? error.message : "Try again."], ways: [{ label: "Try again", act: async () => undefined }] });
      setReady(true);
      return;
    }
    if (gone.current) return;
    void host.coursesFolder().then(where => { if (!gone.current) setFolder(where); }).catch(() => undefined);
    if (chosen.trouble) { store.current = null; setCourses([]); setTrouble(chosen.trouble); setReady(true); focusSoon("#cb-trouble-title"); return; }
    store.current = chosen.store;
    setTrouble(null); setMode(chosen.mode);
    let said = chosen.message;
    try { setCourses(await chosen.store.list()); setListProblem(""); } catch (error) {
      setCourses([]);
      setListProblem(`Your courses could not be read just now. ${error instanceof Error ? error.message : ""} Nothing was changed; they are where they were.`.replace(/\s+/g, " "));
      said = "";
    }
    if (gone.current) return;
    setStatus(said); setReady(true);
    void lookForNotes();
    void checkRoom();
    // A course that could not be kept when the application last closed is offered back. One that has since been kept as it was set aside is cleared.
    if (host.aside) {
      const found = await host.aside.list().catch(() => [] as SetAside[]), left: SetAside[] = [];
      for (const item of found) {
        const record = await chosen.store.get(item.id).catch(() => undefined);
        if (record && record.fingerprint === await fingerprint(item.text)) await host.aside.clear(item.id).catch(() => undefined); else left.push(item);
      }
      if (!gone.current) setAsides(left);
    }
  }, [host, checkRoom, lookForNotes]);
  useEffect(() => { gone.current = false; void openCourses(); return () => { gone.current = true; }; }, [openCourses]);
  /** Takes one of the ways on from a courses folder that was not opened, then opens the courses again. */
  const takeWay = useCallback(async (way: WayOn) => {
    setStatus("");
    try {
      const said = await way.act();
      if (said) { setStatus(said); return; }
    } catch (error) { setStatus(error instanceof Error ? error.message : "That could not be done. Try again."); return; }
    await openCourses();
    // The keyboard goes to what is shown now: the question again if it still stands, or the page's start.
    focusSoon("#cb-trouble-title", "#cb-title");
  }, [openCourses]);

  /** Sets a copy of a course aside in the application's own data, away from the courses folder. True when it is there. */
  const setAside = useCallback(async (id: string, draft: Draft): Promise<boolean> => {
    if (!host.aside) return false;
    try { await host.aside.put(id, fileText(id, toFile(draft))); setAsideFor.current.add(id); return true; } catch { return false; }
  }, [host]);

  /**
   * Keeps the open course now. Saving waits a moment after each change; leaving or closing keeps it at once. Answers
   * whether the course is kept: nothing that discards the working copy goes ahead on a keep that failed. A course that
   * could not be kept is set aside at once in the application's own data, and tried again until it is kept.
   */
  const keepNow = useCallback((): Promise<boolean> => queued(async () => {
    const id = opened.current, now = latest.current, kept = store.current;
    if (!id || !now) return true;
    if (!kept) return false;
    const started = Date.now();
    try {
      // The course may have been changed elsewhere since this window opened or kept it: what was kept there is kept as a version.
      const { record, elsewhere } = await keepCourse(kept, id, now.draft, started, basedOn.current);
      if (opened.current === id) { basedOn.current = record.fingerprint; keptDraft.current = now.draft; }
      setCourses(list => [record, ...list.filter(item => item.id !== id)]);
      keepFailure.current = "";
      setUnkept(false);
      setSaved(modeNow.current === "shared" ? SHARED : `Draft kept on this computer at ${clock()}.`);
      if (elsewhere) setStatus(ELSEWHERE);
      // The course is kept where it belongs, so a copy set aside while it could not be is no longer wanted.
      if (setAsideFor.current.delete(id)) void host.aside?.clear(id).catch(() => undefined);
      void checkRoom();
      return true;
    } catch (error) {
      const short = await checkRoom(error);
      keepFailure.current = short ? ROOM_MESSAGE : error instanceof Error ? error.message : "";
      setUnkept(true);
      setSaved(short ? ROOM_MESSAGE : notKeptWords(keepFailure.current));
      void setAside(id, now.draft);
      return false;
    }
  }), [queued, checkRoom, host, setAside]);
  /** Said when something that would put the open course away is stopped because the course is not kept. */
  const sayNotKept = useCallback((title: string) => {
    say(`“${title}” is not kept yet, so it stays open. ${keepFailure.current} Download the course file to put your work somewhere safe, or wait: Course Builder keeps trying.`.replace(/\s+/g, " "));
    focusSoon('[data-tool="download-open"]');
  }, [say]);
  // A course that could not be kept is tried again for as long as it is open.
  useEffect(() => {
    if (!unkept || !openId) return;
    const timer = setInterval(() => { void keepNow(); }, KEEP_AGAIN);
    return () => clearInterval(timer);
  }, [unkept, openId, keepNow]);

  useEffect(() => {
    if (!ready || !draft || !openId) return;
    const timer = setTimeout(() => { void keepNow(); }, 400);
    return () => clearTimeout(timer);
  }, [draft, ready, openId, keepNow]);
  // Hiding the window starts keeping the course at once. Closing it waits until the course is kept (host.listen, below).
  useEffect(() => {
    if (!openId) return;
    const hidden = () => { if (document.visibilityState === "hidden") void keepNow(); };
    document.addEventListener("visibilitychange", hidden);
    return () => document.removeEventListener("visibilitychange", hidden);
  }, [openId, keepNow]);

  // The preview asks this page for the course when it loads (lib/courses/builder/preview.ts).
  useEffect(() => {
    // The author's own files are kept beside the course, so the preview is given this page's addresses for them.
    window.courseBuilderPreview = () => {
      const file = toFile(latest.current!.draft);
      // Only the parts of the course that have been checked are given to the page that draws it (draft.ts, forPreview).
      return { course: forPreview(rewriteInFile(file.course, name => filesNow.current[name]?.url ?? inFileAddress(name))), look: file.look, site: APPLICATIONS[applicationOf(file.course)].address };
    };
    // The preview says a plain line of its own when something in it does not work as in the published course.
    const hear = (event: MessageEvent) => {
      const data = event.data as { type?: string; words?: unknown } | null;
      if (event.origin === location.origin && data?.type === "course-builder-preview-said" && typeof data.words === "string") { setStatus(""); setTimeout(() => setStatus(String(data.words).slice(0, 300)), 30); }
    };
    window.addEventListener("message", hear);
    return () => { delete window.courseBuilderPreview; window.removeEventListener("message", hear); };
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
    // Until the versions of this course have been listed, every file may be in use: nothing is offered for removal.
    setInVersions(null);
    try {
      const list = await store.current?.listVersions(id) ?? [];
      // A version that cannot be read just now may use any file, so the list stays unknown while one is unreadable.
      const unreadable = host.unread ? (await host.unread(id)).some(note => note.part === "version") : false;
      if (opened.current === id) setInVersions(unreadable ? null : new Set(list.flatMap(item => usedNames(item.file.course))));
    } catch { /* Not listed: the files stay as they are, and none is offered for removal. */ }
  }, [host]);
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
    setInVersions(null);
    void loadFiles(record.id);
    const fresh: History = startHistory(next);
    latest.current = fresh;
    setOpenId(record.id); setHistory(fresh);
    setPlace("course"); setView("write"); setMeasured({}); setSaved(""); setUnkept(false); setStatus(message);
    // The files the Publish window names are the ones made from the course that was open then.
    setPublished(null);
    keepFailure.current = "";
    focusSoon("#cb-title");
  }, [say, showFiles, loadFiles]);

  /** Where one course is kept at a time, a new course takes the place of the one kept: the author is asked first. */
  const makeRoom = useCallback((title: string, act: () => void) => {
    const other = courses[0];
    if (mode !== "one" || !other) { act(); return; }
    setAsk({
      title: `Keep “${title}” in place of “${other.title}”?`,
      body: `One course can be kept here at a time. Download the course file of “${other.title}” first to keep it.`,
      yes: `Keep “${title}”`, act, no: "Keep the course I have",
    });
  }, [courses, mode]);

  /** Adds a course to the list and opens it. The course open before is kept first. */
  const add = useCallback((next: Draft, message: (record: CourseRecord) => string, id?: string, brought: Record<string, InFile> = {}) => makeRoom(next.course.title, () => void (async () => {
    // The open course gives way only once it is kept.
    if (!await keepNow()) { sayNotKept(latest.current?.draft.course.title ?? ""); return; }
    await queued(async () => {
      const kept = store.current;
      if (!kept) return;
      try {
        // Where one course is kept at a time, addCourse removes the course kept before, once the new one is kept.
        const record = await addCourse(kept, next, id, Date.now(), brought);
        await refresh();
        begin(record, message(record));
      } catch (error) { await failed(error, "The course could not be kept here. Try again."); }
    });
  })()), [makeRoom, keepNow, sayNotKept, queued, mode, courses, refresh, begin, failed]);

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
        return { ok: false, message: await checkRoom(error) ? ROOM_MESSAGE : `“${chosen.name}” could not be kept with the course. Try again.` };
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
    const name = fileName(file.course.title, id).replace(/\.course\.json$/, "-for-review.course.json");
    let where: string | null;
    try { where = await host.save(name, "application/json", async () => (await downloadParts(newId(), file, await kept.listFiles(id))).parts); } catch { setNotesStatus("The copy for review could not be made. Try again; the course is kept as it is."); return; }
    if (!where) { setNotesStatus("No copy for review was saved."); return; }
    const message = `A copy for review is saved: ${where}. Send it to the person reviewing. They open it in the course builder, add notes and send it back; then choose Bring in notes from a returned copy.`;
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
    // names that is not kept with it is named in the file as absent, so the file still opens.
    const name = fileName(now.course.title, id);
    let made: Awaited<ReturnType<typeof downloadParts>> | undefined;
    let where: string | null;
    try {
      where = await host.save(name, "application/json", async () => (made = await downloadParts(id, now, await kept.listFiles(id))).parts);
    } catch (error) { await failed(error, "The course file could not be saved. Try again; the course is still kept on this computer."); return; }
    if (!where || !made) { say("The course file was not saved. The course is still kept on this computer."); return; }
    const message = `Course file saved: ${where}${made.held.length ? `, ${sizeOf(made.size)}, with the course’s own files` : ""}.${made.absent.length ? ` ${absentWords(made.absent)}` : " Open it here again at any time."}`;
    say(message);
    if (publishing) setPublishStatus(message);
    try {
      const marked = await queued(async () => markDownloaded(kept, id, await fingerprint(fileText(id, now))));
      if (marked) setCourses(items => items.map(item => item.id === id ? marked : item));
    } catch (error) { await failed(error, `Course file saved: ${where}.`); }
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
    // Where one course is kept at a time: the file takes the place of the kept course, which add() asks about first.
    if (!same || !id || mode === "one") { add(next, message, id ?? newId(), brought); return; }
    setAsk({
      title: `“${same.title}” is already kept here`,
      body: `The file ${file.name} holds the same course. Keep both, or put the file in place of the kept one? The kept one is kept as a version first.`,
      yes: "Keep both",
      act: () => add(next, record => `Opened “${record.title}” from ${file.name}. Both are kept in Your courses.${lacking}`, undefined, brought),
      also: { label: "Replace the kept one", act: () => void (async () => {
        if (!await keepNow()) { sayNotKept(latest.current?.draft.course.title ?? ""); return; }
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
      const result = openFile(await host.toolkitCourse());
      if (!result.ok) { say(result.problem); return; }
      add(result.draft, record => `A copy of “${record.title}” is open. It is kept in Your courses; the course in One DSD stays as it is.`);
    } catch { say("The Equity Analysis Toolkit course could not be loaded. Try again."); }
  }
  async function openKept(id: string) {
    const record = await store.current?.get(id);
    if (!record) { say("That course is no longer kept here."); await refresh(); return; }
    begin(record, `“${record.title}” is open, as you left it.`);
  }
  /** Closes the open course once it is kept. A course that could not be kept stays open, and the author is told so. True when it closed. */
  async function close(): Promise<boolean> {
    const title = draft?.course.title ?? "";
    const id = opened.current;
    if (!await keepNow()) { sayNotKept(title); return false; }
    opened.current = null; latest.current = null; basedOn.current = undefined; keptDraft.current = null;
    setOpenId(null); setHistory(null); setPublishing(false); setSaved(""); setUnkept(false); showFiles([]); setInVersions(null);
    await refresh().catch(() => undefined);
    setStatus(`“${title}” is kept in Your courses.`);
    focusSoon(`[data-tool="open"][data-course="${id}"]`, "#cb-title");
    return true;
  }
  async function askDelete(id: string) {
    const kept = store.current, record = courses.find(item => item.id === id);
    if (!kept || !record) return;
    const count = (await kept.listVersions(id)).length;
    const index = courses.indexOf(record);
    setAsk({
      title: `Delete “${record.title}”?`,
      body: `The course${count ? ` and its ${count === 1 ? "version" : `${count} versions`}` : ""} will be deleted from this computer. This cannot be undone. Download the course file first to keep a copy.`,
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
    // A title with no plain letter is named by the course's id, so two such titles never share a name: only the same title does.
    const named = fileName(title), same = named === fileName(original.title);
    if (same && (named !== fileName("") || title.trim() === original.title.trim())) return "Give the copy a title of its own, so its course file has its own name.";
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
  const reloadVersions = useCallback(async (id: string) => {
    if (!store.current) return;
    setVersions(await store.current.listVersions(id));
    // Other copies of the course a sync program left beside it, and versions that cannot be read just now, are shown with the versions.
    setCopies(host.copies ? await host.copies(id).catch(() => []) : []);
    setVersionNotes(host.unread ? (await host.unread(id).catch(() => [])).filter(note => note.part === "version") : []);
  }, [host]);
  async function openVersions(id: string) {
    setUndo(null); setStatus("");
    try { await reloadVersions(id); } catch (error) { say(`The versions of this course could not be read just now. ${error instanceof Error ? error.message : ""}`.trim()); return; }
    setVersionsOf(id);
  }
  /** Keeps another copy of the course, found beside it, as a version of the course. The course itself is not changed. */
  function keepFound(copy: FoundCopy) {
    const record = versionsCourse;
    if (!record || !host.keepCopy) return;
    void queued(async () => {
      try {
        await host.keepCopy!(record.id, copy);
        await reloadVersions(record.id);
        void lookForNotes();
        say(`The other copy${copy.title ? `, “${copy.title}”,` : ""} is kept as a version of this course. Restore it to go on from it; the course itself is as it was.`);
        focusSoon("#cb-version-name");
      } catch (error) { await failed(error, "The copy could not be kept as a version. Try again."); }
    });
  }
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
    const name = fileName(chosen.title, chosen.course).replace(/\.course\.json$/, `-${stamp}.course.json`);
    try {
      let made: Awaited<ReturnType<typeof downloadParts>> | undefined;
      const where = await host.save(name, "application/json", async () => (made = await downloadParts(chosen.course, chosen.file, await store.current?.listFiles(chosen.course) ?? [])).parts);
      say(where && made ? `Version saved: ${where}.${made.absent.length ? ` ${absentWords(made.absent)}` : ""}` : "The version was not saved.");
    } catch (error) { await failed(error, "The version could not be saved. Try again."); }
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
    if (!keptStore || !id || !list.length || !inVersions) return;
    const names = list.map(file => `“${file.name}”`);
    setAsk({
      title: list.length === 1 ? `Remove ${names[0]}?` : `Remove ${list.length} unused files?`,
      body: `${listed(names)} ${list.length === 1 ? "is" : "are"} not used in the course or in any kept version of it, and will be removed from this computer. This cannot be undone.`,
      yes: list.length === 1 ? "Remove the file" : "Remove the files",
      act: () => void queued(async () => {
        try {
          // The versions are listed again now, for this course: a file one of them uses is never removed, whatever the page showed.
          if (host.unread && (await host.unread(id)).some(note => note.part === "version")) throw new Error("A kept version of this course cannot be read just now, so Course Builder cannot tell which files it uses. Nothing was removed.");
          const needed = new Set((await keptStore.listVersions(id)).flatMap(item => usedNames(item.file.course)));
          const now = latest.current && opened.current === id ? new Set(usedNames(toFile(latest.current.draft).course)) : null;
          const going = list.filter(file => !needed.has(file.file) && now !== null && !now.has(file.file));
          for (const file of going) await keptStore.removeFile(id, file.file);
          await loadFiles(id);
          const gone = going.map(file => `“${file.name}”`), stayed = list.length - going.length;
          const words = `${going.length ? `${listed(gone)} ${going.length === 1 ? "was" : "were"} removed.` : "Nothing was removed."}${stayed ? ` ${stayed === 1 ? "One file is" : `${stayed} files are`} used by the course or a kept version of it, and stayed.` : ""}`;
          setFilesStatus(words); say(words);
          focusSoon("#cb-files-title");
        } catch (error) {
          const words = error instanceof Error && /Nothing was removed\.$/.test(error.message) ? error.message : "";
          if (words) { setFilesStatus(words); say(words); } else await failed(error, "The files could not be removed. Try again.");
        }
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

  // Publishing: the web copy, the TrainLink file and the course file, written into one folder (publish.ts, publishInto).
  async function publish(choose: boolean, into?: PublishFolder | null) {
    const now = latest.current, id = opened.current, keptStore = store.current;
    if (!now || !id || !keptStore || making) return;
    const ready = readyToPublish(now.draft, id);
    if (!ready.ok) { setPublishStatus(ready.problem); return; }
    const file = ready.file;
    if (!into) {
      try { into = await host.publishFolder({ id, title: file.course.title }, choose); } catch (error) { setPublishStatus(`That folder cannot be used. ${error instanceof Error ? error.message : ""}`.trim()); return; }
      if (!into) { setPublishStatus("No folder was chosen, so nothing was published."); return; }
      // Another course's files are never replaced without a question: the course file already there says whose it is.
      const chosen = into;
      let there: string | undefined;
      try { there = await chosen.courseIn?.(ready.names.course); } catch { there = ""; }
      if (there !== undefined && there !== id) {
        setPublishStatus("");
        setAsk({
          title: "That folder holds another course under the same name",
          body: `${chosen.path} already holds ${ready.names.course}, and it is the course file of another course. Publishing here replaces it, and the web copy and TrainLink file beside it. Choose another folder to keep both.`,
          yes: "Replace those files", act: () => void publish(choose, chosen), no: "Do not publish here",
        });
        return;
      }
    }
    const target: PublishFolder = into;
    setPublished(null);
    setMaking({ what: "web", words: "making the web copy and the TrainLink file." });
    setPublishStatus("Making the web copy and the TrainLink file…");
    try {
      await keepNow();
      const done = await publishInto(ready, { id, store: keptStore, into: target, fetch: host.fetch,
        progress: (words, stage) => { if (stage === "making") setMaking({ what: "web", words: words.charAt(0).toLowerCase() + words.slice(1) }); setPublishStatus(words); } });
      if (!done.ok && done.stage === "make") { setPublishStatus(packageFailure(done.error, "web")); return; }
      if (!done.ok) {
        setPublishStatus(`The files could not all be written into ${target.path}. ${done.error instanceof Error ? done.error.message : ""} The course is kept as it is; try again, or choose another folder.`.replace(/\s+/g, " "));
        return;
      }
      setPublished({ folder: target, files: done.files.map(item => ({ name: item.name, size: sizeOf(item.bytes), use: item.use })) });
      setPublishStatus(`Published: three files are in ${target.path}.${done.absent.length ? ` ${absentWords(done.absent)}` : ""}`);
      try {
        const marked = await queued(async () => markDownloaded(keptStore, id, await fingerprint(fileText(id, file))));
        if (marked) setCourses(items => items.map(item => item.id === id ? marked : item));
      } catch { /* The files are published; the change marker stays until the course file is next saved. */ }
    } finally { setMaking(null); }
  }

  // Courses set aside when they could not be kept: put back, saved as a course file, or removed.
  function putBack(item: SetAside) {
    const kept = store.current;
    if (!kept || !host.aside) return;
    void queued(async () => {
      let result: ReturnType<typeof openFile>;
      // The copy holds the course's words; its photographs, recordings and documents are kept with the course already.
      try { result = openFile(JSON.parse(item.text), { kept: true }); } catch { result = { ok: false, problem: "The copy that was set aside could not be read." }; }
      if (!result.ok) { say(`${result.problem} Save it as a course file to keep what it holds.`); return; }
      try {
        const before = await kept.get(item.id);
        const record = before ? await replaceCourse(kept, item.id, result.draft) : await addCourse(kept, result.draft, item.id);
        await host.aside!.clear(item.id).catch(() => undefined);
        setAsides(list => list.filter(other => other.id !== item.id));
        await refresh();
        say(`“${record.title}” is back in Your courses as it was when Course Builder closed.${before ? " The course as it was kept before that is kept as a version." : ""}`);
        focusSoon(`[data-tool="open"][data-course="${record.id}"]`, "#cb-title");
      } catch (error) { await failed(error, "The copy could not be put back just now. It is still set aside; try again, or save it as a course file."); }
    });
  }
  async function saveAside(item: SetAside) {
    try {
      const where = await host.save(fileName(asideTitle(item), item.id), "application/json", () => item.text);
      say(where ? `The copy is saved as a course file: ${where}. It holds the course’s words; its photographs, recordings and documents stay with the course in the courses folder.` : "The copy was not saved. It is still set aside.");
    } catch (error) { await failed(error, "The copy could not be saved. It is still set aside."); }
  }
  function removeAside(item: SetAside) {
    const title = asideTitle(item) || "this course";
    setAsk({
      title: `Remove the copy of “${title}” that was set aside?`,
      body: "The copy holds the course as it was when Course Builder closed without being able to keep it. Removing it cannot be undone. The course in Your courses is not changed.",
      yes: "Remove the copy",
      act: () => void (async () => {
        try { await host.aside?.clear(item.id); setAsides(list => list.filter(other => other.id !== item.id)); say("The copy that was set aside is removed."); focusSoon("#cb-title"); }
        catch (error) { await failed(error, "The copy could not be removed. Try again."); }
      })(),
    });
  }

  // Where courses are kept, and moving them.
  async function openWhere() {
    if (document.querySelector("dialog[open]")) return;
    setPlan(null); setWhereStatus("");
    try { setFolder(await host.coursesFolder()); } catch { /* The folder shown before stays. */ }
    setWhereOpen(true);
  }
  async function chooseWhere() {
    setWhereStatus("");
    try {
      const next = await host.planMove();
      if (!next) { setWhereStatus("No folder was chosen. Your courses stay where they are."); return; }
      setPlan(next);
      setWhereStatus(next.problem);
    } catch (error) { setWhereStatus(`That folder could not be used. ${error instanceof Error ? error.message : ""} Your courses stay where they are.`.replace(/\s+/g, " ")); }
  }
  async function finishMove(how: "move" | "use") {
    const chosen = plan;
    if (!chosen || chosen.problem) return;
    setWhereStatus(how === "move" ? "Moving your courses. Keep Course Builder open until this finishes…" : "Opening the courses in that folder…");
    try {
      const moved = how === "move" ? await chosen.move() : { path: await chosen.use(), left: false };
      setPlan(null);
      setFolder(await host.coursesFolder());
      await openCourses();
      const words = how === "use" ? `Courses are now kept in ${moved.path}. Nothing was moved: the courses in the folder used before are still there.`
        : moved.left ? `Your courses are now kept in ${moved.path}. Each file was checked after it was copied. Some of the old copies could not be removed, because another program was holding them: they are spare copies, still in ${chosen.from}, and can be deleted there.`
        : `Your courses are now kept in ${moved.path}. Each file was checked after it was copied, and the old copies were then removed.`;
      setWhereStatus(words); say(words);
    } catch (error) {
      setWhereStatus(`${error instanceof Error ? error.message : "The courses could not be moved."} Your courses are still kept in ${chosen.from}.`);
    }
  }
  /** Shows the courses folder in the system's file window, and says so when it could not be shown. */
  async function showFolder() {
    try { await host.openCoursesFolder(); } catch (error) { const words = error instanceof Error && error.message ? error.message : "The courses folder could not be opened."; setWhereStatus(words); say(words); }
  }
  async function openAbout() {
    if (document.querySelector("dialog[open]")) return;
    try { setAbout(await host.about()); } catch { say("About could not be shown."); }
  }
  /** The menu's New course: the open course is kept and closed, and the title field of a new course is ready. */
  async function startNew() {
    if (document.querySelector("dialog[open]")) return;
    if (opened.current && !await close()) return;
    focusSoon("#cb-new-title");
  }
  // What the application's menu asks for, and keeping the open course before the window closes.
  const asked = useRef({ newCourse: () => {}, courseFile: (_file: File) => {}, whereKept: () => {}, about: () => {}, closing: async () => true });
  /**
   * The window is closing. It closes when the open course is kept. When it could not be kept the window stays open: a
   * copy of the course is set aside in the application's own data, and the author chooses to stay, to try again, or to
   * close without the changes.
   */
  async function leave(): Promise<boolean> {
    const id = opened.current, now = latest.current;
    if (await keepNow()) return true;
    if (!id || !now) return true;
    const aside = await setAside(id, now.draft);
    const title = now.draft.course.title;
    // Any other window that is open gives way to this question, and has closed before the question is put.
    for (const open of document.querySelectorAll<HTMLDialogElement>("dialog[open]")) open.close();
    await new Promise(done => setTimeout(done, 30));
    setAsk({
      title: `“${title}” is not kept yet`,
      body: `The changes since it was last kept could not be written to the courses folder. ${keepFailure.current} ${aside
        ? "A copy of the course as it is now has been set aside in Course Builder’s own data on this computer. If you close now, Course Builder offers that copy back the next time it opens."
        : "A spare copy could not be set aside either. If you close now, the changes since the course was last kept are lost. To keep them, stay, and choose Download the course file."}`.replace(/\s+/g, " "),
      yes: aside ? "Close Course Builder" : "Close and lose the changes",
      act: () => void host.closeNow?.(),
      also: { label: "Try to keep it again", act: () => void (async () => {
        // Kept after all: the window closes, as was asked.
        if (await keepNow()) { void host.closeNow?.(); return; }
        void leave();
      })() },
      no: "Stay in Course Builder",
    });
    return false;
  }
  asked.current = {
    newCourse: () => void startNew(),
    courseFile: file => { if (!document.querySelector("dialog[open]")) void readFile(file); },
    whereKept: () => void openWhere(),
    about: () => void openAbout(),
    closing: leave,
  };
  useEffect(() => host.listen({
    newCourse: () => asked.current.newCourse(),
    courseFile: file => asked.current.courseFile(file),
    whereKept: () => asked.current.whereKept(),
    about: () => asked.current.about(),
    said: words => { setStatus(""); setTimeout(() => setStatus(words), 30); },
    closing: () => asked.current.closing(),
  }), [host]);

  const panels = <>
    <WherePanel open={whereOpen} where={folder} plan={plan} status={whereStatus} canMove={!openId}
      onOpenFolder={() => void showFolder()} onChoose={() => void chooseWhere()} onMove={() => void finishMove("move")} onUse={() => void finishMove("use")}
      onForget={() => { setPlan(null); setWhereStatus("Your courses stay where they are."); }} onClose={() => { setWhereOpen(false); setPlan(null); }} />
    <AboutPanel about={about} onClose={() => setAbout(null)} />
  </>;

  const statusLine = <p className="cb-status" role="status" aria-live="polite">{status}</p>;

  if (!ready) return <div className="course-builder"><h1>Course Builder</h1><p>Opening…</p></div>;

  if (!draft) return <div className="course-builder">
    <header className="cb-head"><div><h1 id="cb-title" tabIndex={-1}>Course Builder</h1>
      <p className="cb-lead">Write a course as a list of lessons. Build each lesson from blocks: text, photographs, recordings, cards, questions. See it as a learner will, then keep it as a course file.</p></div></header>
    {statusLine}
    {trouble ? <TroublePanel trouble={trouble} onWay={way => void takeWay(way)} /> : null}
    {!trouble && listProblem ? <section className="cb-note" aria-labelledby="cb-list-problem">
      <h2 id="cb-list-problem">Your courses could not be read</h2>
      <p>{listProblem}</p>
      <div className="cb-row"><button type="button" className="cb-small cb-strong" data-tool="read-again" onClick={() => void openCourses()}>Try again</button></div>
    </section> : null}
    {!trouble ? <SetAsideList items={asides.map(item => ({ id: item.id, title: asideTitle(item) }))} onPutBack={id => { const item = asides.find(other => other.id === id); if (item) putBack(item); }}
      onSave={id => { const item = asides.find(other => other.id === id); if (item) void saveAside(item); }} onRemove={id => { const item = asides.find(other => other.id === id); if (item) removeAside(item); }} /> : null}
    {!trouble ? <FolderNotes notes={notes} onAgain={() => void openCourses()} /> : null}
    {trouble || listProblem ? null : <Courses courses={courses} mode={mode} room={room} say={say}
      onStart={(title, pattern) => add(pattern ? patternCourse(title, pattern) : newCourse(title), record => `Started “${record.title}”${pattern ? `, with ${record.lessons} lessons from the pattern. Their starter words are listed in the checks until you replace them` : ""}.`)}
      onOpenFile={file => void readFile(file)} onToolkit={() => void openToolkit()}
      onOpen={id => void openKept(id)} onDownload={id => void download(id)} onCopy={id => setCopying(id)}
      onVersions={id => void openVersions(id)} onDelete={id => void askDelete(id)} />}
    <Versions course={versionsCourse} versions={versions} undo={undo} status={status} copies={copies} unread={versionNotes} onKeepCopy={keepFound} onClose={() => { setVersionsOf(null); setUndo(null); }}
      onKeep={keepThis} onRestore={restore} onUndo={undoLast} onDownload={chosen => void downloadVersion(chosen)}
      onDelete={chosen => setAsk({ title: "Delete this version?", body: `“${versionName(chosen)}”, ${when(chosen.time)}, will be deleted. This cannot be undone.`, yes: "Delete the version", act: () => deleteVersion(chosen) })} />
    <CopyDialog course={courses.find(item => item.id === copying) ?? null} onClose={() => setCopying(null)} onCopy={makeCopy} />
    {/* While the courses folder is not open, the question above says where it was: this would say it is there. */}
    {trouble ? null : <section className="cb-where" aria-labelledby="cb-where-head">
      <h2 id="cb-where-head">Where your courses are kept</h2>
      <p>Each course, its kept versions and the files you add to it are ordinary files in this folder on your computer:</p>
      <p className="cb-path">{folder?.path ?? "…"}</p>
      <div className="cb-row">
        <button type="button" className="cb-small" onClick={() => void showFolder()}>Open the courses folder</button>
        <button type="button" className="cb-small" data-tool="where" onClick={() => void openWhere()}>Where courses are kept</button>
      </div>
    </section>}
    {panels}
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
          <h1 id="cb-title" tabIndex={-1}>Course Builder</h1>
          <p className="cb-course-name">{draft.course.title}{review ? <span className="cb-review-mark">, a copy for review</span> : null}</p>
        </div>
        <div className="cb-bar" role="group" aria-label="Course file">
          <button type="button" className="cb-small" aria-disabled={!history!.past.length || undefined} onClick={() => step(true)}>Undo</button>
          <button type="button" className="cb-small" aria-disabled={!history!.future.length || undefined} onClick={() => step(false)}>Redo</button>
          <button type="button" className="cb-small" data-tool="download-open" aria-describedby={changed ? "cb-changed" : undefined} onClick={() => void download(openId!)}>Download the course file</button>
          {openInput}
          <button type="button" className="cb-small" onClick={() => void close()}>Close this course</button>
          <button type="button" className="cb-small" data-tool="notes-count" aria-current={view === "notes" ? "page" : undefined} onClick={() => show("notes")}>{notesName}</button>
          {review ? null : <button type="button" className="cb-small cb-strong" onClick={() => { setPublishStatus(""); setPublishing(true); }}>Publish</button>}
          {changed ? <p className="cb-changed" id="cb-changed">{CHANGED_MESSAGE}</p> : null}
        </div>
      </header>
      <p className={unkept ? "cb-saved cb-unkept" : "cb-saved"} role={unkept ? "alert" : undefined}>{saved}</p>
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
          {view === "preview" ? <Preview draft={draft} place={place} version={version} address={host.preview} /> : null}
          {view === "checks" ? <Checks list={list} measuring={waiting} unmeasured={unmeasured} onGo={goToCheck} /> : null}
          {view === "files" && !review ? <FilesView media={media} places={places} inVersions={inVersions} inHistory={inHistory} visit={mode !== "kept"} others={others} status={filesStatus} onGo={goToPlace}
            onReplace={replaceOwn} onRemove={file => removeOwn([file])} onRemoveUnused={removeOwn} onUse={useOther} /> : null}
        </div>
      </div>

      {measure ? <iframe className="cb-measure" title="Contrast measurement" aria-hidden="true" tabIndex={-1} src={`${host.preview}?measure=${measure.token}#lesson-${measure.index + 1}`} /> : null}

      <PublishDialog open={publishing} list={list} waiting={waiting || unmeasured.length > 0} changed={changed} making={making} status={publishStatus}
        whose={`${APPLICATIONS[applicationOf(draft.course)].name} header, ${APPLICATIONS[applicationOf(draft.course)].organization}`} published={published}
        onPublish={choose => void publish(choose)} onDownload={() => void download(openId!)} onGo={goToCheck}
        onChecks={() => { setPublishing(false); show("checks"); }} onClose={() => setPublishing(false)} />
      {panels}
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
      body: `“${lesson.title}” and its ${lesson.blocks.length} ${lesson.blocks.length === 1 ? "block" : "blocks"} will be deleted. Undo brings the lesson back while the course stays open.`,
      yes: "Delete the lesson",
      act: () => {
        const result = edit({ type: "deleteLesson", lesson: id });
        say(result.ok ? `Lesson ${index + 1}, ${lesson.title}, deleted. Undo brings it back.` : result.message);
        if (result.ok) { setPlace("course"); focusSoon(`[data-lesson-row="${Math.min(index, result.draft.course.lessons.length - 1)}"] [data-tool="open"]`); }
      },
    });
  }
}
