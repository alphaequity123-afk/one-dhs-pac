/**
 * What the slide builder's screens need from wherever they run. The screens (components/slide-builder/) are the same
 * on the website, in a plain page and in the desktop application: they keep, list, publish and show nothing
 * themselves, name no address, and ask a host for each of those things.
 *
 * Three hosts:
 * - the website's (lib/slides/web-host.ts) wraps the addresses under /manage/slide-builder exactly as the screens
 *   used to call them;
 * - one that keeps everything in memory (lib/slides/memory-host.ts), for tests and for a page with no website
 *   around it;
 * - the desktop application's, written against a folder on the person's disk through its bridge.
 *
 * Rules every host keeps, and every call here is shaped for:
 * - No call takes a place on disk, and none gives one but as words for the person to read (`PublishedFolder.where`).
 *   A file of the person's own is chosen in the system's own window, run by the host (`media.adding: "window"`), or
 *   handed over as the file a page's own field chose. A file is saved through `save`, where the host asks the person
 *   where it goes.
 * - A large file never has to pass whole through the page: a recording is played and a picture drawn from an address
 *   (`media.address`), a file from the page is a Blob the host reads in pieces, and what `save` writes may be a list
 *   of pieces.
 * - A course is kept only when `put` answers `{ kept: true }`. Any other answer, and a `put` that throws, means it is
 *   not kept, and the screens say so (components/slide-builder/saver.ts). Refusals come as plain sentences.
 *
 * Imports here are relative, and nothing here needs Node, Next.js or a browser.
 */
import type { MediaKind } from "./file-types.ts";
import type { LearnerCourse } from "./learner.ts";
import type { MediaItem, SlideCourseFile } from "./schema.ts";

// ---------------------------------------------------------------------------------------------------------------
// Screens

/** One of the builder's screens: the list of courses, or one course's editor or preview, each opened at a slide. */
export type Place =
  | { screen: "list" }
  | { screen: "editor"; course: string; slide?: string }
  | { screen: "preview"; course: string; slide?: string };

export type SlideNav = {
  /** The address of a screen, where each screen has one (a website). Null where one page shows every screen. */
  address(place: Place): string | null;
  /** Shows a screen. */
  go(place: Place): void;
};

/** Moving between screens inside one page: the screen shown now, and a way to hear that it changed. */
export type PageNav = SlideNav & { place(): Place; watch(changed: () => void): () => void };

/** The navigation of a host that shows every screen in one page (components/slide-builder/app.tsx reads it). */
export function pageNav(start: Place = { screen: "list" }): PageNav {
  let place = start;
  const watching = new Set<() => void>();
  return {
    address: () => null,
    go(next) { place = next; for (const changed of [...watching]) changed(); },
    place: () => place,
    watch(changed) { watching.add(changed); return () => { watching.delete(changed); }; },
  };
}

// ---------------------------------------------------------------------------------------------------------------
// The list of courses

/**
 * A course as the list shows it. `shownVersion` is the published version the list names: on the website the one
 * learners are shown, in an application the latest one published; null when there is none.
 */
export type ListedCourse = { id: string; title: string; updatedAt: string; shownVersion: number | null };

export type Listed = { ok: true; courses: ListedCourse[]; deleted: ListedCourse[] } | { ok: false; problem: string };

/** The four ways a course starts: new, from a course file's contents, from a slide script's lessons, or as a copy. */
export type Start =
  | { start: "new"; title: string }
  | { start: "file"; file: unknown }
  | { start: "script"; lessons: unknown[]; title?: string }
  | { start: "copy"; id: string };

export type Started =
  | { ok: true; course: ListedCourse; slides?: number; sections?: number; notes?: number }
  | { ok: false; problems: string[] };

export type Done = { ok: true } | { ok: false; problem: string };
/** "canceled": the host asked the person first, and they said no. */
export type Removed = Done | { ok: false; canceled: true };

/**
 * A course file opened as a new course, with anything the person should know about it (`notes`); why it was not, in
 * plain sentences; or that the person chose no file.
 */
export type FileOpened = { ok: true; course: ListedCourse; notes?: string[] } | { ok: false; problems: string[] } | { ok: false; canceled: true };

export type SlideCourses = {
  list(): Promise<Listed>;
  start(how: Start): Promise<Started>;
  /**
   * Opens a course file as a new course, where the host shows the system's own window for choosing it, reads it and
   * checks it: the page never holds the file. A host without this is handed what a field in the page read
   * (`start: "file"`).
   */
  openFile?(): Promise<FileOpened>;
  /**
   * Deletes a course. Where the host can bring a course back (`restore`), it stays in `deleted` until it is
   * restored, and nothing is asked. Where it cannot, the course is gone for good: the host asks the person first, in
   * its own window, and the list shows no deleted courses.
   */
  remove(id: string): Promise<Removed>;
  restore?(id: string): Promise<Done>;
};

// ---------------------------------------------------------------------------------------------------------------
// One open course

/**
 * What became of keeping a course. Only `kept: true` means it is kept.
 * - "failed": it could not be written or sent this time; trying again may work. `problem` is a plain sentence, when
 *   the host has one.
 * - "refused": it will be refused again until the course changes. `problem` is the whole sentence to show.
 * - "newer": newer work on the same course was kept from somewhere else since this copy was opened. The person
 *   chooses: `newer()` to open that copy, or `put(file, { over: true })` to keep this one over it. A host with one
 *   window never answers this.
 */
export type Kept =
  | { kept: true }
  | { kept: false; why: "failed"; problem?: string }
  | { kept: false; why: "refused"; problem: string }
  | { kept: false; why: "newer" };

/**
 * A copy of changes that are not kept yet, put aside so they are not lost if the page goes away first. It is offered
 * back the next time the course opens. `put` is called after every change, so a host may write only the latest.
 */
export type SlideAside = {
  /** The copy put aside for this course, as a course file's text, if it still belongs to the kept course. */
  get(): Promise<string | null>;
  put(file: string): Promise<void>;
  clear(): Promise<void>;
};

export type SlideStore = {
  readonly id: string;
  /** The course as it was kept when it was opened: a course file's text. */
  readonly file: string;
  /** Keeps the course. See `Kept`: nothing but `{ kept: true }` means it is kept. */
  put(file: SlideCourseFile, how?: { over: true }): Promise<Kept>;
  /** The newer copy, after `put` answered "newer". */
  newer?(): Promise<{ ok: true; file: string } | { ok: false; problem: string }>;
  /**
   * Saves the course as it is kept now, with the files added to it, as one file where the person chooses. A host
   * without this is given the course's text to save (`SlideHost.save`), which holds no pictures or recordings.
   */
  saveFile?(): Promise<Saved>;
  aside: SlideAside;
  media: SlideMedia;
  publishing: SlidePublishing;
};

export type Opened = { ok: true; store: SlideStore } | { ok: false; problems: string[] };

// ---------------------------------------------------------------------------------------------------------------
// A course's files

/** A file the host already has, offered beside the person's own: where it is, what it is and its size. */
export type LibraryFile = { src: string; kind: MediaKind | string; bytes: number };

/** A file added to the course: the media item to add, why it was refused, or that the person chose nothing. */
export type Added =
  | { ok: true; item: Omit<MediaItem, "id"> }
  | { ok: false; why: "refused"; problems: string[] }
  | { ok: false; why: "canceled" };

export type SlideMedia = {
  /**
   * The address the page loads a file from, to draw a picture or play a recording, given the name the course keeps
   * for it (`src`: "/path" or "bucket:<sha256>.<ext>"). Never a place on disk.
   */
  address(src: string): string;
  /**
   * How a file of the person's own is added.
   * - "field": the page shows a file field, and hands the chosen file to `add`. The host reads it in pieces.
   * - "window": `add(null, wanted)` opens the system's own window for choosing a file. The page never holds the file
   *   or learns where it was.
   * - null: files cannot be added here; the person chooses from `library()`.
   */
  adding: "field" | "window" | null;
  /** Checks a file by its contents, keeps it with the course and answers the media item for it. */
  add(file: File | null, wanted?: readonly MediaKind[]): Promise<Added>;
  /** The files the host already has. Names, kinds and sizes only: nothing is loaded to list them. */
  library(): Promise<LibraryFile[]>;
  fromLibrary(src: string): Promise<Added>;
  /** The text of a captions file the course keeps (at most 1 MB), for a preview drawn in the page. Null when it is not there. */
  captions(src: string): Promise<string | null>;
};

// ---------------------------------------------------------------------------------------------------------------
// Publishing

export type PublishedVersion = { number: number; createdAt: string; title: string; slug: string; slides: number };

/** Where a host on the person's own computer wrote a version's files when it was published. */
export type PublishedFolder = {
  /** Where the folder is, for the person to read. */
  where: string;
  /** Each file by its name, with a sentence that says what it is for. */
  files: { name: string; use: string }[];
  /** Shows the folder in the system's own file window. */
  open(): Promise<Done>;
};

/**
 * What publishing came to. `problems` and `notes` are plain sentences, when there are any.
 * - "not-kept": the course has changes that are not kept yet.
 * - "not-written": the version is kept, and its files could not all be written into the folder.
 */
export type Published =
  | { ok: true; version: PublishedVersion; versions: PublishedVersion[]; renumbered: number; folder?: PublishedFolder; notes?: string[] }
  | { ok: false; why: "not-kept" | "failed"; problems: string[] }
  | { ok: false; why: "not-written"; problems: string[]; version: PublishedVersion; versions: PublishedVersion[] };

/** A version's two packages: the web copy, and the SCORM 1.2 file for a learning system. */
export type PackageKind = "web" | "scorm12";

export type SlidePublishing = {
  /** The published versions, newest first, and the one shown to learners where the host shows one. */
  versions(): Promise<{ versions: PublishedVersion[]; shown: number | null }>;
  /** Keeps the course, as it is kept now, as the next numbered version. A version never changes. */
  publish(): Promise<Published>;
  /**
   * A version's packages: an address each downloads from (a website), or `save`, which makes the package and writes
   * it where the person chooses (an application). With neither, the dialog lists the versions and offers no files.
   */
  packages?:
    | { address(version: number, kind: PackageKind): string }
    | { save(version: number, kind: PackageKind): Promise<Saved> };
  /** Showing a version to learners at an address of the website. A host with no website leaves this out. */
  showing?: {
    address(slug: string): string;
    set(version: number | null): Promise<{ ok: true; shown: number | null } | { ok: false; problem: string }>;
  };
};

// ---------------------------------------------------------------------------------------------------------------
// The pages drawn in frames

export type View = "slide" | "reading";
export type PreviewAt = { course: string; start: string; view: View };

/**
 * What a preview page may ask the builder page that frames it for, where the page is not made for one course by a
 * server: `window.parent.slideBuilderPreview()`. The preview screen offers it whenever it holds the course.
 */
export type PreviewGive = {
  course: LearnerCourse; start: string; view: View;
  /** Told of each press in the preview: whether it was on a download, which such a page never saves. */
  pressed?(download: boolean): void;
};
export const PREVIEW_GIVE = "slideBuilderPreview";

export type SlideFrames = {
  /**
   * The page the canvas draws in: the learner player's scripts and style, and an element with the id "frame". It
   * comes from the same place as the builder's own page, because the builder calls the player inside it.
   */
  canvas: string;
  /** The page that plays a course as a learner meets it, opened at a slide in a view. It keeps nothing. */
  preview(at: PreviewAt): string;
};

// ---------------------------------------------------------------------------------------------------------------
// Saving a file on the person's computer, and leaving

/** What a saved file holds. A list is written piece by piece, so a large file is never one block in the page. */
export type FileData = string | Uint8Array | readonly (string | Uint8Array)[];

/** "canceled": the person closed the window for choosing where it goes. */
export type Saved = { saved: true } | { saved: false; why: "canceled" } | { saved: false; why: "failed"; problem: string };

/** What the editor tells its host while a course is open, so the host can ask before the page or window goes away. */
export type OpenWork = {
  /** Whether the open course has changes that are not kept yet. Answers at once. */
  unkept(): boolean;
  /** Keeps the changes now. True only when everything is kept. */
  keep(): Promise<boolean>;
};

// ---------------------------------------------------------------------------------------------------------------

/**
 * Words a website and an application say differently: where work is kept, and what the builder is called. A host gives
 * its own where the builder's (written for the website: "on the server", "this browser") would be wrong.
 */
export type HostWords = {
  /** Announced when keeping works again after it failed. */
  keptAgain?: string;
  /** Said when changes put aside on an earlier visit are offered back. */
  asideBody?: string;
  /** What the builder is called: at the top of the list, and in the page's title. */
  product?: string;
  /** Said when newer work on the open course was kept from somewhere else, and the person chooses which copy to keep. */
  newer?: { title: string; body: string };
};

export type SlideHost = {
  nav: SlideNav;
  words?: HostWords;
  courses: SlideCourses;
  /** Opens a course for editing. */
  open(id: string): Promise<Opened>;
  frames: SlideFrames;
  /**
   * Saves a file on the person's computer under a name they may change. `data` is asked for only once the person
   * has chosen where it goes.
   */
  save(name: string, type: string, data: () => FileData): Promise<Saved>;
  /** Called while a course is open. Answers how to stop. */
  leaving(work: OpenWork): () => void;
  /**
   * Asked when the person leaves the open course for another screen with changes that could not be kept, after the
   * editor has tried to keep them: true to leave them behind. A host with an address for each screen leaves this out:
   * there, the browser asks as the page goes away.
   */
  mayLeave?(): Promise<boolean>;
};
