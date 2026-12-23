/**
 * What Course Builder asks of the place it runs in. The builder's screens (components/course-builder) and its rules
 * (lib/courses/builder) know nothing about that place: whoever shows the builder hands it a host. The desktop
 * application's host is in desktop/renderer/host.ts, and reaches the computer through a small bridge
 * (docs/COURSE-BUILDER-DESKTOP.md); the tests hand over a host that keeps everything in memory.
 */
import type { Fetch } from "./publish";
import type { CourseStore } from "./store";

/** What a file is made of: words in parts, or bytes. Parts are written one after another and never joined first. */
export type FileData = string | string[] | Uint8Array;

/** A folder the person can publish into. */
export type PublishFolder = {
  /** The folder, as the person reads it. */
  path: string;
  /** Writes one file into the folder, replacing a file of the same name, and gives back where it is. */
  write(name: string, data: FileData): Promise<string>;
  /** Shows the folder in the system's own file window. */
  open(): Promise<void>;
  /**
   * Whose course file is already in the folder under `name`: that course's id, an empty word when the file names no
   * course, and nothing when no such file is there. Publish asks before it replaces another course's files.
   */
  courseIn?(name: string): Promise<string | undefined>;
};

/** Where courses are kept, and what moving them would do. Nothing has moved when this comes back. */
export type MovePlan = {
  from: string;
  to: string;
  /** How many courses are kept in `from`. */
  courses: number;
  /** How many courses the chosen folder already holds: it can be used as it is, and nothing is moved. */
  there: number;
  /** Why the chosen folder cannot be used, in words; empty when it can. */
  problem: string;
  /** An earlier move into the chosen folder stopped part-way: moving there again clears what it left and starts over. */
  unfinished?: boolean;
  /** The folder used now cannot be opened, so nothing can be moved from it: the chosen folder can only be used as it is. */
  stuck?: boolean;
  /**
   * Copies every course to the chosen folder, checks each file, then removes them from the old one. `left` is true
   * when some old copies could not be removed (another program held them): they are spare, and stay in `from`.
   */
  move(): Promise<{ path: string; left: boolean }>;
  /** Keeps courses in the chosen folder from now on, moving nothing. */
  use(): Promise<string>;
};

/** One way on when the place courses are kept could not be opened. */
export type WayOn = {
  label: string;
  /** Takes that way. Gives back words to show when nothing was changed; nothing when the courses can be opened again. */
  act(): Promise<string | void>;
};
/** Why the place courses are kept was not opened, in words an author reads, and the ways on from there. */
export type OpenTrouble = { title: string; words: string[]; ways: WayOn[] };
/** A file where courses are kept that could not be read just now, or (`copy`) another copy of a course found beside it. */
export type FolderNote = { part: "course" | "version" | "copy"; file: string; why: string };
/** Another copy of a course, or of one of its versions, that a sync program left beside the real one. */
export type FoundCopy = { where: "course" | "versions"; name: string; changed: number; title: string };
/** A course that could not be kept, set aside as the words of its course file, under the course's id. */
export type SetAside = { id: string; text: string };

export type BuilderHost = {
  /**
   * Opens the place courses are kept. `mode` says what it keeps; `message` is anything the author should know. With
   * `trouble`, the place was not opened and nothing was made or changed: the author chooses a way on.
   */
  open(): Promise<{ store: CourseStore; mode: "kept" | "one" | "shared"; message: string; trouble?: OpenTrouble }>;
  /**
   * What the last list of courses could not read, and other copies found beside a course; for one course, its kept
   * versions that cannot be read now. A course is never left off the list without being named here.
   */
  unread?(id?: string): Promise<FolderNote[]>;
  /** Other copies of a course a sync program left beside it, and keeping one as a version of the course. */
  copies?(id: string): Promise<FoundCopy[]>;
  keepCopy?(id: string, copy: FoundCopy): Promise<void>;
  /**
   * A place of the application's own, away from where courses are kept, for a course that could not be kept there.
   * What is set aside is offered back the next time the builder opens.
   */
  aside?: { put(id: string, text: string): Promise<void>; list(): Promise<SetAside[]>; clear(id: string): Promise<void> };
  /** Lets the window close now, after the author chose to close with changes that could not be kept. */
  closeNow?(): Promise<void>;
  /** True when there is little room left to keep courses. */
  shortOfRoom(): Promise<boolean>;
  /**
   * Saves a file where the person chooses in the system's Save window. Gives back where it was saved, as the person
   * reads it, or null when they chose nowhere. `data` is asked for only once a place is chosen.
   */
  save(name: string, type: string, data: () => Promise<FileData> | FileData): Promise<string | null>;
  /** The Equity Analysis Toolkit course, as a course file's data. */
  toolkitCourse(): Promise<unknown>;
  /** Reads a fixed file of the player, or of the program's own media, by its address. */
  fetch: Fetch;
  /** The address of the preview page (lib/courses/builder/preview.ts). */
  preview: string;
  /**
   * The folder a course is published into: its own folder under Published in the courses folder, or one the person
   * chooses in the system's folder window (`choose`). Null when they chose none.
   */
  publishFolder(course: { id: string; title: string }, choose: boolean): Promise<PublishFolder | null>;
  /** Where courses are kept, as the person reads it. */
  coursesFolder(): Promise<{ path: string; usual: boolean }>;
  /** Shows the courses folder in the system's own file window. */
  openCoursesFolder(): Promise<void>;
  /** Asks where to keep courses instead, in the system's folder window. Null when the person chose nowhere. */
  planMove(): Promise<MovePlan | null>;
  /** The application's name and version, for About. */
  about(): Promise<{ name: string; version: string; parts: string[] }>;
  /**
   * Hears what the application's own menu asks for, and is told when the window is about to close. `closing` keeps
   * the open course and answers whether it is kept: the window closes only when it is. When it is not, the window
   * stays open and the builder asks the author what to do (`closeNow`). `said` is a plain line to show, when
   * something the menu asked for could not be done. Gives back a way to stop listening.
   */
  listen(to: {
    newCourse(): void;
    courseFile(file: File): void;
    whereKept(): void;
    about(): void;
    said(words: string): void;
    closing(): Promise<boolean>;
  }): () => void;
};
