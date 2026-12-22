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
  /**
   * Copies every course to the chosen folder, checks each file, then removes them from the old one. `left` is true
   * when some old copies could not be removed (another program held them): they are spare, and stay in `from`.
   */
  move(): Promise<{ path: string; left: boolean }>;
  /** Keeps courses in the chosen folder from now on, moving nothing. */
  use(): Promise<string>;
};

export type BuilderHost = {
  /** Opens the place courses are kept. `mode` says what it keeps; `message` is anything the author should know. */
  open(): Promise<{ store: CourseStore; mode: "kept" | "one" | "shared"; message: string }>;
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
   * Hears what the application's own menu asks for, and is told when the window is about to close: `closing` keeps
   * the open course, and the window closes when it has finished. Gives back a way to stop listening.
   */
  listen(to: {
    newCourse(): void;
    courseFile(file: File): void;
    whereKept(): void;
    about(): void;
    closing(): Promise<void>;
  }): () => void;
};
