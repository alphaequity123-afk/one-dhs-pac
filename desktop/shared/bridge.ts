/**
 * The bridge: the only way the builder's page reaches the computer. The page runs in a sandbox with no Node and no
 * Electron; the preload script (preload/preload.ts) gives it this short list of calls and nothing else, and the main
 * process checks every one (main/bridge.ts) before it touches a file. docs/COURSE-BUILDER-DESKTOP.md lists them.
 *
 * The page never names a place on the disk. It names a course by its id and a file by its name inside the course; a
 * place to save or publish is chosen by the person in a system window, and the main process hands back a `grant`, a
 * random word that stands for that place for the rest of the visit.
 */
export type KeptAbout = { course: string; file: string; type: string; name: string; print: string; size: number };
export type Granted = { grant: string; path: string };
export type MoveOffer = Granted & { from: string; to: string; courses: number; there: number; problem: string };

export interface Bridge {
  // Courses, their versions and their own files, in the courses folder.
  list(): Promise<unknown[]>;
  get(id: string): Promise<unknown>;
  put(record: unknown): Promise<void>;
  remove(id: string): Promise<void>;
  listVersions(id: string): Promise<unknown[]>;
  putVersion(version: unknown): Promise<void>;
  removeVersion(id: string, time: number): Promise<void>;
  /** What is kept about each file; its bytes are read at /kept/<course>/<file>. */
  listFiles(id?: string): Promise<KeptAbout[]>;
  putFile(about: Omit<KeptAbout, "size">, bytes: Uint8Array): Promise<void>;
  removeFile(id: string, file: string): Promise<void>;
  /** Whether the disk the courses folder is on has little room left. */
  room(): Promise<{ short: boolean }>;
  /** What opening the courses folder found and put right, in words; empty when there was nothing. */
  opened(): Promise<string>;
  // Files that leave the courses folder.
  /** Shows the system's Save window. Null when the person chose nowhere. */
  chooseSave(name: string): Promise<Granted | null>;
  /** The folder a course is published into, or one the person chooses in the system's folder window. */
  choosePublish(course: { id: string; title: string }, choose: boolean): Promise<Granted | null>;
  /** Starts writing a file: the one a Save grant stands for, or `name` inside a published folder. Gives back a writer. */
  writeBegin(grant: string, name?: string): Promise<string>;
  writeChunk(writer: string, bytes: Uint8Array): Promise<void>;
  /** Puts the finished file in place in one step, and gives back where it is. */
  writeEnd(writer: string): Promise<string>;
  writeCancel(writer: string): Promise<void>;
  // The courses folder itself.
  where(): Promise<{ path: string; usual: boolean }>;
  /** Shows the courses folder, or a published folder a grant stands for, in the system's file window. */
  openFolder(grant?: string): Promise<void>;
  /** Shows the system's folder window, and says what moving the courses there would do. Nothing is moved. */
  planMove(): Promise<MoveOffer | null>;
  /** Moves the courses to a planned folder, or uses it as it is. `left` is true when old copies could not be removed. */
  move(grant: string, how: "move" | "use"): Promise<{ path: string; left: boolean }>;
  about(): Promise<{ name: string; version: string; parts: string[] }>;
  /** The page says the open course is kept, so the window can close. */
  closeReady(): Promise<void>;
}

/** The calls, by name: the preload script offers exactly these, and the main process answers exactly these. */
export const CALLS = [
  "list", "get", "put", "remove", "listVersions", "putVersion", "removeVersion", "listFiles", "putFile", "removeFile", "room", "opened",
  "chooseSave", "choosePublish", "writeBegin", "writeChunk", "writeEnd", "writeCancel",
  "where", "openFolder", "planMove", "move", "about", "closeReady",
] as const satisfies readonly (keyof Bridge)[];

/** What the main process tells the page: a choice from the menu, a course file chosen there, or that the window is closing. */
export type BridgeEvent =
  | { type: "new-course" | "where-kept" | "about" | "closing" }
  | { type: "course-file"; token: string; name: string };

export const CHANNEL = "course-builder";
export const EVENTS = "course-builder:event";
/** The name the bridge has on the page. */
export const GLOBAL = "courseBuilderDesktop";
/** The most one writeChunk call carries. */
export const CHUNK = 4 * 1024 * 1024;

export type PageBridge = Bridge & { listen(hear: (event: BridgeEvent) => void): () => void };

/** What the main process says when the disk has no room left. The page reads it as it reads a browser's refusal for want of room. */
export const FULL = "This computer's disk is full. Make room on it, then try again.";
