/**
 * Slide Builder's bridge: the only way its page reaches the computer. Slide Builder is a program of its own, with its
 * own window, its own courses folder and its own data; it shares nothing on the disk with Course Builder. The page
 * runs in a sandbox with no Node and no Electron; the preload script (slides/preload/preload.ts) gives it this short
 * list of calls and nothing else, and the main process checks every one (slides/main/bridge.ts) before it touches a
 * file.
 *
 * The page never names a place on the disk. It names a slide course by its id and a file by its name inside the
 * course; a place to save or publish is chosen by the person in a system window, and the main process hands back a
 * `grant`, a random word that stands for that place for the rest of the visit.
 *
 * A course file crosses the bridge as its text (the text lib/slides/draft.ts gives with fileText); the page checks it
 * against the slide format, and the main process checks its shape and size, and that it is the course it is kept as.
 * A call that fails says why in plain words, and nothing is kept.
 *
 * Imports here name their files, so the end-to-end run can load this file with Node as it is.
 */
import type { BridgeEvent, FolderNote, Granted, MoveOffer, Trouble as FolderTrouble } from "../../shared/bridge.ts";

export type { BridgeEvent, FolderNote, Granted, MoveOffer };
export { CHUNK, FULL } from "../../shared/bridge.ts";

/** The name a file an author added has in its course's folder: the SHA-256 of its bytes, a dot and its ending. */
export const SLIDE_FILE = /^[a-f0-9]{64}\.(?:webp|jpg|png|avif|mp3|m4a|vtt|pdf|docx|xlsx|pptx)$/;
/** Where the page loads those files from: SLIDE_KEPT, the course's id, "/" and the file's name. Range requests are answered. */
export const SLIDE_KEPT = "/slide-kept/";
/** The name a kept file has in the folder, from the name the course keeps for it ("bucket:<sha256>.<ending>"); null for any other name. */
export const slideFileOf = (src: string): string | null => { const name = src.startsWith("bucket:") ? src.slice("bucket:".length) : ""; return SLIDE_FILE.test(name) ? name : null; };
/** The address the page loads a kept file from, to draw a picture or play a recording. Never a place on disk. */
export const slideKeptAddress = (course: string, file: string): string => `${SLIDE_KEPT}${course}/${file}`;

/** A slide course as a list shows it: when it last changed, and the number of its latest published version (null when none). */
export type SlideListed = { id: string; title: string; slides: number; changed: number; published: number | null };
/**
 * A slide course as it is kept: the course file's text, when it was kept, and `print`, a word that stands for exactly
 * that kept text. The page hands `print` back when it keeps the course (`slidePut`, `since`) and when it puts a copy aside.
 */
export type SlideOpened = { file: string; print: string; changed: number };
/** "taken": another slide course, listed or not, already has the id the file gives. Nothing was kept: give the course another id. */
export type SlideStarted = { started: true; course: SlideListed; print: string } | { started: false; why: "taken" };
/**
 * What became of opening a course file. Opened, it is a new course of its own: no course kept here is ever put in
 * another's place. `notes` are sentences to show the person when something the course uses did not come with it, and
 * empty otherwise. `problem` is a sentence that says why the file was refused. Any of them can quote the file, which
 * may be a stranger's: show them as text, never as markup.
 */
export type SlideFileOpened =
  | { opened: true; course: SlideListed; notes: string[] }
  | { opened: false; why: "canceled" }
  | { opened: false; why: "refused"; problem: string };
/**
 * What became of keeping a slide course. Only `kept: true` means it is kept; a call that fails says so in plain words
 * and nothing is kept.
 * - "gone": no such course is kept here any more (it was deleted, or its folder was taken away).
 * - "newer": the kept course is no longer the one `since` stands for: newer work was kept from somewhere else (a sync
 *   program brought it from another computer). `slideOpen` gives that copy; `over` keeps this one over it.
 * - "refused": it will be refused again until the course changes. `problem` is a plain sentence.
 */
export type SlideKept =
  | { kept: true; print: string; changed: number }
  | { kept: false; why: "gone" | "newer" }
  | { kept: false; why: "refused"; problem: string };

export type SlideFileKind = "picture" | "audio" | "captions" | "document";
/**
 * A file kept with a slide course, as the media item a course adds for it (lib/slides/schema.ts, MediaItem, without
 * its id): `src` is "bucket:<sha256>.<ending>", `title` the name the file had on the person's computer.
 */
export type SlideFile = { src: string; kind: SlideFileKind; type: string; bytes: number; width?: number; height?: number; seconds?: number; title?: string };
/** A file added to a course; why it was refused, in plain sentences; or that the person chose nothing in the Open window. */
export type SlideAdded = { ok: true; item: SlideFile } | { ok: false; why: "refused"; problems: string[] } | { ok: false; why: "canceled" };

export type SlideVersionReason = "daily" | "replace" | "restore" | "elsewhere";
/** A kept version of a slide course: the course as it was kept at `time`, under a name or for a reason. */
export type SlideKeptVersion = { time: number; title: string; slides: number; name?: string; reason?: SlideVersionReason };
/** A published version: a number that only goes up, and the course as it was published, which never changes. */
export type SlidePublishedVersion = { number: number; time: number; title: string; slug: string; slides: number };
/** "number": that number is not the next one (`next` is). "gone": no such course is kept here. Nothing was kept in either case. */
export type SlidePublishedAnswer = { published: true; version: SlidePublishedVersion } | { published: false; why: "number"; next: number } | { published: false; why: "gone" };
/** A file Publish wrote: which of the three it is, its name in the folder, a sentence that says what it is for, and its size. */
export type SlidePublishedFile = { kind: "web" | "scorm" | "course"; name: string; use: string; bytes: number };
/**
 * What became of publishing a course. Published, `version` is kept, `versions` are all of them, newest first,
 * `renumbered` is how many slides were given a new number so that no earlier slide's is used twice, `folder` is where
 * the files are (openFolder shows it, by its grant) and `notes` are sentences for the person, or none.
 *
 * Otherwise `problems` are lines for the person, and `stage` is what stopped it. Nothing was kept or written for:
 * - "changed": the kept course is no longer the one `since` stands for; "gone": no such course is kept here;
 * - "check": the check stops it, in its own words; "format": it is not a whole slide course;
 * - "files": a file it names is not there, is not the one that was added, or cannot be in a package;
 * - "earlier": a version published before cannot be read, so the slides' numbers cannot be kept.
 * For "not-written" the version is kept, and its files could not all be written: the lines say which, why and what to do.
 *
 * Any line can quote the course, which may be a stranger's: show them as text, never as markup.
 */
export type SlidePublishedNow =
  | { published: true; version: SlidePublishedVersion; versions: SlidePublishedVersion[]; renumbered: number; folder: Granted; files: SlidePublishedFile[]; notes: string[] }
  | { published: false; stage: "changed" | "gone" | "check" | "format" | "files" | "earlier"; problems: string[] }
  | { published: false; stage: "not-written"; problems: string[]; version: SlidePublishedVersion; versions: SlidePublishedVersion[] };
/** A published version's two packages: the web copy, and the SCORM 1.2 file for a learning system. */
export type SlidePackageKind = "web" | "scorm12";
/** What became of saving a file where the person chooses. `problem` is a sentence, or a few, to show as text. */
export type SlideSaved = { saved: true } | { saved: false; why: "canceled" } | { saved: false; why: "failed"; problem: string };

/**
 * Why the courses folder was not opened, as Course Builder's own trouble says it, with one more kind and the reason in
 * a plain sentence (`words`). "other": the folder is Course Builder's own, is inside it, or holds it. Slide Builder
 * never opens such a folder, and never changes anything in it.
 */
export type Trouble = Omit<FolderTrouble, "kind"> & { kind: FolderTrouble["kind"] | "other"; words: string };

export interface Bridge {
  // Slide courses, in "Slide courses" in Slide Builder's courses folder.
  /** Every slide course that can be read, newest change first, and the deleted ones that can still be restored. */
  slideList(): Promise<{ courses: SlideListed[]; deleted: SlideListed[] }>;
  /** The slide courses the last list could not read, each with why in plain words. */
  slideUnread(): Promise<FolderNote[]>;
  /**
   * Keeps a new course: a course file's text, whose course id no other slide course may have. With `from`, the id of
   * a course kept here, the new course also starts with that course's own files (a copy).
   */
  slideStart(file: string, from?: string): Promise<SlideStarted>;
  /**
   * Opens a course file (.slide-course.zip, or a course on its own, .slides.json) as a new course: the one the person
   * chose from the menu, by the `token` of the "course-file" event, which is good once and for five minutes; or, with
   * no token, the one they choose now in the system's Open window. The main process reads the file and keeps what it
   * holds. The page never has the file, and is never told where it is.
   */
  slideOpenFile(token?: string): Promise<SlideFileOpened>;
  /**
   * Deletes a course. It stays among the deleted ones, with everything it holds, until it is restored; with `forGood`
   * it is taken away completely and cannot be brought back (the page asks the person first). False when no such
   * course is there to delete.
   */
  slideRemove(id: string, forGood?: boolean): Promise<boolean>;
  /** Brings a deleted course back. False when no such deleted course is there. */
  slideRestore(id: string): Promise<boolean>;
  /** The course as it is kept now; null when no such course is kept (or it is deleted). */
  slideOpen(id: string): Promise<SlideOpened | null>;
  /**
   * Keeps the course: a course file's text. `since` is the `print` the page last had for it (from slideOpen,
   * slideStart or an earlier slidePut); when the kept course is no longer that one the answer is "newer" and nothing
   * is kept, unless `over` is true.
   */
  slidePut(id: string, file: string, since: string, over?: boolean): Promise<SlideKept>;
  /**
   * A copy of changes that are not kept yet, put aside in Slide Builder's own data folder so that they are not lost
   * if the window goes away first. `against` is the `print` of the kept course the changes were made on. Get gives
   * the copy back only while the kept course is still that one; otherwise null.
   */
  slideAsideGet(id: string): Promise<string | null>;
  slideAsidePut(id: string, file: string, against: string): Promise<void>;
  slideAsideClear(id: string): Promise<void>;
  // Kept versions: the course as it was kept at a moment, beside the course. They are never cleared away by themselves.
  /** Keeps the course, as it is kept now, as a version. Null when no such course is kept. */
  slideKeepVersion(id: string, how?: { name?: string; reason?: SlideVersionReason }): Promise<SlideKeptVersion | null>;
  /** A course's kept versions, newest first, without the courses themselves. */
  slideListVersions(id: string): Promise<SlideKeptVersion[]>;
  /** One kept version: the course file's text as it was kept then. Null when there is none of that time. */
  slideGetVersion(id: string, time: number): Promise<string | null>;
  slideRemoveVersion(id: string, time: number): Promise<void>;
  // Published versions: each is kept under the next number, and never changes.
  /** A course's published versions, newest first. */
  slidePublishedList(id: string): Promise<SlidePublishedVersion[]>;
  /** One published version as it was kept: a course file's text. Null when there is none of that number. */
  slidePublishedGet(id: string, number: number): Promise<string | null>;
  /**
   * Keeps a course file's text as the published version `number`, which must be the next one: one more than the
   * latest, or 1. The number is taken in the course's own turn, so two publishes never share one.
   */
  slidePublish(id: string, number: number, file: string): Promise<SlidePublishedAnswer>;
  /**
   * Publishes the course as it is kept now, all of it in the main process: runs the check, keeps the course as its
   * next version, and writes that version's web copy, TrainLink file and course file into the course's folder under
   * Published. `since` is the `print` the page last had for the course: a course kept again from somewhere else is
   * not published unseen.
   */
  slidePublishNow(id: string, since: string): Promise<SlidePublishedNow>;
  /** Shows the system's Save window, makes one of a published version's packages again and writes it in the place chosen. */
  slideSavePackage(id: string, number: number, kind: SlidePackageKind): Promise<SlideSaved>;
  // A slide course's own files. The main process reads each one, checks what it really holds, and names it by its bytes.
  /**
   * Shows the system's Open window, offering the kinds wanted (every kind when none is named), and copies the chosen
   * file into the course. The page never holds the file or learns where it was.
   */
  slideAddChosen(id: string, wanted?: readonly SlideFileKind[]): Promise<SlideAdded>;
  /**
   * Starts adding a file the page holds: the name it has on the person's computer (a name, never a path) and its
   * size in bytes. Gives back a writer for slideAddChunk (pieces of at most CHUNK bytes, in order), then slideAddEnd.
   */
  slideAddBegin(id: string, name: string, bytes: number, wanted?: readonly SlideFileKind[]): Promise<string>;
  /** False once the file is already refused: no more of it is wanted, and slideAddEnd says why. */
  slideAddChunk(writer: string, bytes: Uint8Array): Promise<boolean>;
  /** Checks the whole file, puts it in place in one step and answers the media item for it; or says why it was refused. */
  slideAddEnd(writer: string): Promise<SlideAdded>;
  slideAddCancel(writer: string): Promise<void>;
  /** The files kept with a course: names, kinds and sizes. Nothing is loaded to list them; their bytes are read at SLIDE_KEPT. */
  slideFiles(id: string): Promise<SlideFile[]>;
  /**
   * Takes a kept file away, by its name in the folder (SLIDE_FILE). False, and nothing is removed, while the course
   * as it is kept, one of its kept versions, one of its published versions or the copy put aside still names it.
   */
  slideFileRemove(id: string, file: string): Promise<boolean>;
  /** The text of a captions file the course keeps (at most 1 MB), by its name in the folder. Null when it is not there. */
  slideCaptions(id: string, file: string): Promise<string | null>;
  // Files that leave the courses folder.
  /**
   * Shows the system's Save window, and writes the course as it is kept now, with every file added to it, as a slide
   * course file (.slide-course.zip) in the place chosen. The course need not pass the check. `since` is as in
   * slidePublishNow.
   */
  slideSaveCourseFile(id: string, since: string): Promise<SlideSaved>;
  /**
   * Shows the system's Save window for a file a slide course gives: a course file (.slides.json or
   * .slide-course.zip), captions (.vtt) or a package (-web.zip, -scorm12.zip). The grant is written through
   * writeBegin, writeChunk and writeEnd. Null when the person chose nowhere.
   */
  slideChooseSave(name: string): Promise<Granted | null>;
  /**
   * The folder a slide course is published into: under Published in the courses folder, named from its title, and
   * never the folder another course is published into; or one the person chooses in the system's folder window.
   * Written through writeBegin with a name (one slideChooseSave would take).
   */
  slideChoosePublish(course: { id: string; title: string }, choose: boolean): Promise<Granted | null>;
  /** Starts writing a file: the one a Save grant stands for, or `name` inside a published folder. Gives back a writer. */
  writeBegin(grant: string, name?: string): Promise<string>;
  writeChunk(writer: string, bytes: Uint8Array): Promise<void>;
  /** Puts the finished file in place in one step, and gives back where it is. */
  writeEnd(writer: string): Promise<string>;
  writeCancel(writer: string): Promise<void>;
  // The courses folder itself: Slide Builder's own, the Slide Builder folder in Documents unless the person chose another.
  where(): Promise<{ path: string; usual: boolean }>;
  /** What opening the courses folder found and put right, in words; empty when there was nothing. */
  opened(): Promise<string>;
  /** Whether the disk the courses folder is on has little room left. */
  room(): Promise<{ short: boolean }>;
  /** Why the courses folder is not open, or null when it is. Nothing is made or changed by asking. */
  trouble(): Promise<Trouble | null>;
  /** The person agrees to start an empty courses folder where the old one is missing. */
  startEmpty(): Promise<void>;
  /** Keeps courses in the usual place again (the Slide Builder folder in Documents), moving nothing. */
  useUsual(): Promise<void>;
  /** Keeps courses in the folder `trouble` names as `last`, moving nothing. */
  useLast(): Promise<void>;
  /** Shows the courses folder, or a published folder a grant stands for, in the system's file window. */
  openFolder(grant?: string): Promise<void>;
  /**
   * Shows the system's folder window, and says what moving the courses there would do. Nothing is moved. `problem` is
   * a plain sentence when the folder cannot be used: it is where Slide Builder itself is installed, or it is Course
   * Builder's folder, inside it, or holds it.
   */
  planMove(): Promise<MoveOffer | null>;
  /** Moves the courses to a planned folder, or uses it as it is. `left` is true when old copies could not be removed. */
  move(grant: string, how: "move" | "use"): Promise<{ path: string; left: boolean }>;
  about(): Promise<{ name: string; version: string; parts: string[] }>;
  /** The page says the open course is kept (or the person chose to close without it), so the window can close. */
  closeReady(): Promise<void>;
  /** The page says the open course could not be kept and it is asking the person what to do: the window stays open. */
  closeHeld(): Promise<void>;
}

/** The calls, by name: the preload script offers exactly these, and the main process answers exactly these. */
export const CALLS = [
  "slideList", "slideUnread", "slideStart", "slideOpenFile", "slideRemove", "slideRestore", "slideOpen", "slidePut", "slideAsideGet", "slideAsidePut", "slideAsideClear",
  "slideKeepVersion", "slideListVersions", "slideGetVersion", "slideRemoveVersion", "slidePublishedList", "slidePublishedGet", "slidePublish",
  "slidePublishNow", "slideSavePackage", "slideSaveCourseFile",
  "slideAddChosen", "slideAddBegin", "slideAddChunk", "slideAddEnd", "slideAddCancel", "slideFiles", "slideFileRemove", "slideCaptions", "slideChooseSave", "slideChoosePublish",
  "writeBegin", "writeChunk", "writeEnd", "writeCancel",
  "where", "opened", "room", "trouble", "startEmpty", "useUsual", "useLast", "openFolder", "planMove", "move", "about", "closeReady", "closeHeld",
] as const satisfies readonly (keyof Bridge)[];

/** The scheme of Slide Builder's own address, slide-builder://app, and the folder its courses are kept in by default, in Documents. */
export const SCHEME = "slide-builder";
export const FOLDER_NAME = "Slide Builder";
export const CHANNEL = "slide-builder";
export const EVENTS = "slide-builder:event";
/** The name the bridge has on the page. */
export const GLOBAL = "slideBuilderDesktop";

/**
 * What the main process tells the page (BridgeEvent, as Course Builder's): a choice from the menu ("new-course",
 * "where-kept", "about"), a course file chosen there ("course-file", whose token slideOpenFile takes), that the window is
 * closing ("closing"), or a plain line to show ("said").
 */
export type PageBridge = Bridge & { listen(hear: (event: BridgeEvent) => void): () => void };
