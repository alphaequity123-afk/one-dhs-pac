/**
 * How Course Builder keeps courses: each with its earlier versions, so an author can write several courses, copy one,
 * and go back to how a course was. Nothing is sent to a server; a course leaves the author's computer only as a course
 * file the author saves or publishes.
 *
 * Every kind of store shares one interface, `CourseStore`. The desktop application keeps courses as ordinary files in
 * the courses folder (desktop/main/store.ts, reached through desktop/renderer/host.ts). The stores here are the ones a
 * web page can use: one kept by a browser between visits (IndexedDB), one in memory, for the tests, and one that keeps
 * a single draft where a browser has no IndexedDB (`course-builder-draft-v1`). No page mounts the browser stores now;
 * the file store is tested against them, so the three behave alike (desktop/tests/unit/store.test.ts).
 */
import { carriedName, carriedParts, openFile, toFile, withoutCarried, type CourseFile, type Draft } from "./draft";
import { toBase64, usedNames, type FileEntry, type InFile } from "./in-file";

/** The single draft the builder kept before it kept a list of courses. */
export const DRAFT_KEY = "course-builder-draft-v1";
const DATABASE = "course-builder";
/** Each course keeps up to this many versions kept automatically; the oldest goes first. Named versions stay. */
export const AUTOMATIC_LIMIT = 20;
/** Below this share of room left, the author is asked to make room. */
const LOW_ROOM = 0.1;

export const ROOM_MESSAGE = "This computer is short of room. Download the course file, then delete versions or courses you no longer need.";
export const ONE_COURSE_MESSAGE = "One course can be kept here at a time. Download the course file to keep the others.";
export const CHANGED_MESSAGE = "Changed since you last downloaded the course file";

/** One course as the builder keeps it. */
export type CourseRecord = {
  id: string;
  /** The course file, as "Download the course file" saves it (without its id, which is `id`). */
  file: CourseFile;
  /** The lessons' order when a course with a step-to-lesson table was opened (Draft.openedOrder). */
  openedOrder?: string[];
  title: string;
  lessons: number;
  blocks: number;
  /** When the course last changed, in milliseconds since 1970. */
  changed: number;
  /** Fingerprint (SHA-256) of the course file as it is now. */
  fingerprint: string;
  /** Fingerprint of the course file when it was last downloaded. */
  downloaded?: string;
};

/**
 * A photograph, recording or document an author added to a course, as this browser keeps it: beside the course, in a
 * store of its own, so keeping the course after each change does not write every file again. A file's name in the
 * course (`file`) ends with the start of its fingerprint, so a changed file is a new name and the course's own words
 * change with it.
 */
export type KeptFile = {
  course: string;
  /** Its name under /course-media/in-file/. */
  file: string;
  type: string;
  /** Its name on the author's computer. */
  name: string;
  data: Blob;
  /** Fingerprint (SHA-256) of its bytes. */
  print: string;
};

/**
 * Why a version was kept automatically: before a restore, before a course file replaced the course, once a day while
 * it was written, or because another tab or window had changed the course and this one's changes were about to replace
 * what it kept (`elsewhere`).
 */
export type Reason = "restore" | "replace" | "daily" | "elsewhere";

/** An earlier state of a course. Named versions are the author's; others were kept automatically. */
export type VersionRecord = {
  course: string;
  time: number;
  /** The name the author gave it, if any. */
  name?: string;
  /** Kept automatically, before a restore, before a course file replaced it, or once a day while it was edited. */
  reason?: Reason;
  file: CourseFile;
  openedOrder?: string[];
  title: string;
  lessons: number;
  blocks: number;
};

export interface CourseStore {
  /** Every course kept here, the one changed most recently first. */
  list(): Promise<CourseRecord[]>;
  get(id: string): Promise<CourseRecord | undefined>;
  put(record: CourseRecord): Promise<void>;
  /** Removes a course and every version of it. */
  remove(id: string): Promise<void>;
  /** A course's versions, the newest first. */
  listVersions(id: string): Promise<VersionRecord[]>;
  putVersion(version: VersionRecord): Promise<void>;
  removeVersion(id: string, time: number): Promise<void>;
  /** The files kept with a course, or with every course when no course is named. */
  listFiles(id?: string): Promise<KeptFile[]>;
  putFile(file: KeptFile): Promise<void>;
  removeFile(id: string, file: string): Promise<void>;
  /** How many courses the store can keep: one where the browser has no IndexedDB. */
  readonly capacity: number;
  /** False where files are kept for this visit only (a browser that keeps one course). */
  readonly keepsFiles: boolean;
}

const newestFirst = <T extends { changed?: number; time?: number }>(a: T, b: T) => (b.changed ?? b.time ?? 0) - (a.changed ?? a.time ?? 0);
const byName = (a: KeptFile, b: KeptFile) => a.course.localeCompare(b.course) || a.file.localeCompare(b.file);
const copy = <T>(value: T): T => structuredClone(value);

/** A store that keeps courses in memory only: for the tests, and on a shared device. */
export function memoryStore(): CourseStore {
  const courses = new Map<string, CourseRecord>();
  const versions = new Map<string, VersionRecord>();
  const files = new Map<string, KeptFile>();
  const key = (id: string, time: number | string) => JSON.stringify([id, time]);
  return {
    capacity: Infinity,
    keepsFiles: true,
    list: async () => [...courses.values()].map(copy).sort(newestFirst),
    get: async id => courses.has(id) ? copy(courses.get(id)!) : undefined,
    put: async record => { courses.set(record.id, copy(record)); },
    remove: async id => {
      courses.delete(id);
      for (const [k, v] of versions) if (v.course === id) versions.delete(k);
      for (const [k, v] of files) if (v.course === id) files.delete(k);
    },
    listVersions: async id => [...versions.values()].filter(v => v.course === id).map(copy).sort(newestFirst),
    putVersion: async version => { versions.set(key(version.course, version.time), copy(version)); },
    removeVersion: async (id, time) => { versions.delete(key(id, time)); },
    // A file's bytes never change, so the same Blob is handed out rather than a copy of it.
    listFiles: async id => [...files.values()].filter(f => id === undefined || f.course === id).map(f => ({ ...f })).sort(byName),
    putFile: async file => { files.set(key(file.course, file.file), { ...file }); },
    removeFile: async (id, file) => { files.delete(key(id, file)); },
  };
}

const done = <T>(request: IDBRequest<T>) => new Promise<T>((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
const finished = (transaction: IDBTransaction) => new Promise<void>((resolve, reject) => {
  transaction.oncomplete = () => resolve();
  transaction.onerror = () => reject(transaction.error);
  transaction.onabort = () => reject(transaction.error ?? new DOMException("The change was not kept.", "AbortError"));
});

/**
 * The store the browser keeps between visits: one IndexedDB database with a `courses` store, keyed by course id; a
 * `versions` store, keyed by course id and time; and (since version 2 of the database) a `files` store for the
 * photographs, recordings and documents an author adds, keyed by course id and the file's name.
 */
export async function indexedDbStore(factory: IDBFactory = indexedDB): Promise<CourseStore> {
  const opening = factory.open(DATABASE, 2);
  opening.onupgradeneeded = () => {
    const db = opening.result;
    if (!db.objectStoreNames.contains("courses")) db.createObjectStore("courses", { keyPath: "id" });
    if (!db.objectStoreNames.contains("versions")) db.createObjectStore("versions", { keyPath: ["course", "time"] });
    if (!db.objectStoreNames.contains("files")) db.createObjectStore("files", { keyPath: ["course", "file"] });
  };
  const db = await done(opening);
  const of = (id: string) => IDBKeyRange.bound([id, -Infinity], [id, Infinity]);
  const named = (id: string) => IDBKeyRange.bound([id, ""], [id, "\uffff"]);
  const write = async (names: string[], act: (t: IDBTransaction) => void) => { const t = db.transaction(names, "readwrite"); act(t); await finished(t); };
  return {
    capacity: Infinity,
    keepsFiles: true,
    list: async () => (await done(db.transaction("courses").objectStore("courses").getAll()) as CourseRecord[]).sort(newestFirst),
    get: async id => await done(db.transaction("courses").objectStore("courses").get(id)) as CourseRecord | undefined,
    put: record => write(["courses"], t => { t.objectStore("courses").put(record); }),
    remove: id => write(["courses", "versions", "files"], t => { t.objectStore("courses").delete(id); t.objectStore("versions").delete(of(id)); t.objectStore("files").delete(named(id)); }),
    listVersions: async id => (await done(db.transaction("versions").objectStore("versions").getAll(of(id))) as VersionRecord[]).sort(newestFirst),
    putVersion: version => write(["versions"], t => { t.objectStore("versions").put(version); }),
    removeVersion: (id, time) => write(["versions"], t => { t.objectStore("versions").delete([id, time]); }),
    listFiles: async id => (await done(db.transaction("files").objectStore("files").getAll(id === undefined ? undefined : named(id))) as KeptFile[]).sort(byName),
    putFile: file => write(["files"], t => { t.objectStore("files").put(file); }),
    removeFile: (id, file) => write(["files"], t => { t.objectStore("files").delete([id, file]); }),
  };
}

type Storage = { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void };
type Envelope = { file?: unknown; openedOrder?: string[]; id?: string; changed?: number; fingerprint?: string; downloaded?: string };

/**
 * Where the browser has no IndexedDB: the one draft the builder kept before (`course-builder-draft-v1`), as one course.
 * Versions, and the files an author adds, are kept for this visit only: local storage has no room for them.
 */
export function singleDraftStore(storage: Storage): CourseStore {
  const visit = memoryStore();
  const read = (): CourseRecord | undefined => {
    let envelope: Envelope;
    try { envelope = JSON.parse(storage.getItem(DRAFT_KEY) ?? "null") as Envelope; } catch { return undefined; }
    if (!envelope) return undefined;
    const opened = openFile(envelope.file, { kept: true });
    if (!opened.ok) return undefined;
    const file = toFile(opened.draft);
    return {
      id: envelope.id ?? "kept-course", file, ...(envelope.openedOrder ? { openedOrder: envelope.openedOrder } : {}), ...counts(file),
      changed: envelope.changed ?? 0, fingerprint: envelope.fingerprint ?? "", ...(envelope.downloaded ? { downloaded: envelope.downloaded } : {}),
    };
  };
  return {
    capacity: 1,
    keepsFiles: false,
    list: async () => { const one = read(); return one ? [one] : []; },
    get: async id => { const one = read(); return one?.id === id ? one : undefined; },
    put: async record => {
      const envelope: Envelope = { file: record.file, openedOrder: record.openedOrder, id: record.id, changed: record.changed, fingerprint: record.fingerprint, downloaded: record.downloaded };
      storage.setItem(DRAFT_KEY, JSON.stringify(envelope));
    },
    remove: async id => { if (read()?.id === id) storage.removeItem(DRAFT_KEY); await visit.remove(id); },
    listVersions: id => visit.listVersions(id),
    putVersion: version => visit.putVersion(version),
    removeVersion: (id, time) => visit.removeVersion(id, time),
    listFiles: id => visit.listFiles(id),
    putFile: file => visit.putFile(file),
    removeFile: (id, file) => visit.removeFile(id, file),
  };
}

/** The store for this browser: kept between visits where it can be, otherwise the single draft, or memory on a shared device. */
export async function openStore(storage: Storage & { shared?: boolean }): Promise<{ store: CourseStore; mode: "kept" | "one" | "shared" }> {
  if (storage.shared) return { store: memoryStore(), mode: "shared" };
  try {
    if (typeof indexedDB !== "undefined") return { store: await indexedDbStore(), mode: "kept" };
  } catch { /* Some browsers refuse IndexedDB, for instance in a private window: the single draft is kept instead. */ }
  return { store: singleDraftStore(storage), mode: "one" };
}

/** Title and size of a course file, as the list of courses and versions shows them. */
export function counts(file: CourseFile) {
  return { title: file.course.title, lessons: file.course.lessons.length, blocks: file.course.lessons.reduce((sum, lesson) => sum + lesson.blocks.length, 0) };
}

/**
 * The words of the course file "Download the course file" saves: the file with the course's id, and the files the
 * course uses (`media`). Without `media`, the words a fingerprint is taken of: a file's name in the course changes
 * with its bytes, so the course's own words show any change to its files.
 */
export const fileText = (id: string, file: CourseFile, media?: Record<string, FileEntry>, absent: string[] = []) =>
  JSON.stringify({
    format: file.format, version: file.version, id, course: file.course, look: file.look,
    // Notes for authors, and the mark of a copy for review, beside the course and never in it (notes.ts).
    ...(file.notes ? { notes: file.notes } : {}), ...(file.review ? { review: file.review } : {}),
    // Files the course names that this browser does not have: named, so the file still opens and the checks list them.
    ...(absent.length ? { absent } : {}), ...(media ? { media } : {}),
  }, null, 2) + "\n";

/** The files a course uses, with their bytes: what a downloaded course file holds. */
export async function filesOf(course: unknown, kept: KeptFile[]): Promise<Record<string, InFile>> {
  const used = new Set(usedNames(course));
  const files: Record<string, InFile> = {};
  for (const item of kept) if (used.has(item.file)) files[item.file] = { type: item.type, name: item.name, data: new Uint8Array(await item.data.arrayBuffer()) };
  return files;
}

/**
 * The course file a person downloads, in parts: the course's words, then each file the course uses in base64, as a
 * part of its own. The parts are saved as one file (a Blob), so a course with many large files is never one string, which
 * a browser cannot make past a few hundred megabytes. A file the course names that this browser does not have is
 * listed as `absent`, so the course file still opens, and `absent` says which.
 */
export async function downloadParts(id: string, file: CourseFile, kept: KeptFile[]): Promise<{ parts: string[]; size: number; held: string[]; absent: string[] }> {
  const used = usedNames(file.course);
  const byName = new Map(kept.map(item => [item.file, item]));
  const held = used.filter(name => byName.has(name)), absent = used.filter(name => !byName.has(name));
  // The words, then "media" written as JSON.stringify(…, null, 2) writes it, one file at a time.
  const head = fileText(id, file, undefined, absent).replace(/\n}\n$/, "");
  const parts = [head, held.length ? ',\n  "media": {' : ',\n  "media": {}'];
  for (const [i, name] of held.entries()) {
    const item = byName.get(name)!;
    parts.push(`${i ? "," : ""}\n    ${JSON.stringify(name)}: {\n      "type": ${JSON.stringify(item.type)},\n      "name": ${JSON.stringify(item.name)},\n      "data": "`);
    parts.push(toBase64(new Uint8Array(await item.data.arrayBuffer())));
    parts.push('"\n    }');
  }
  parts.push(held.length ? "\n  }\n}\n" : "\n}\n");
  return { parts, size: parts.reduce((sum, part) => sum + part.length, 0), held, absent };
}

/** The whole course file a person downloads, as text: for the tests, and for a course small enough to be one string. */
export async function downloadText(id: string, file: CourseFile, kept: KeptFile[]): Promise<string> {
  return (await downloadParts(id, file, kept)).parts.join("");
}

/** A file as this browser keeps it, from its bytes. */
export async function keptFile(course: string, file: string, from: InFile): Promise<KeptFile> {
  return { course, file, type: from.type, name: from.name, data: new Blob([from.data as Uint8Array<ArrayBuffer>], { type: from.type }), print: await bytesPrint(from.data) };
}

/** Keeps the files a course file brought with it, beside the course. */
export async function keepFiles(store: CourseStore, course: string, files: Record<string, InFile>): Promise<void> {
  for (const [name, from] of Object.entries(files)) await store.putFile(await keptFile(course, name, from));
}

/** A SHA-256 fingerprint of a file's bytes. */
export async function bytesPrint(bytes: Uint8Array): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (subtle) return [...new Uint8Array(await subtle.digest("SHA-256", bytes as Uint8Array<ArrayBuffer>))].map(byte => byte.toString(16).padStart(2, "0")).join("");
  let hash = 2166136261;
  for (let i = 0; i < bytes.length; i++) hash = Math.imul(hash ^ bytes[i], 16777619) >>> 0;
  return `${hash.toString(16).padStart(8, "0")}${bytes.length.toString(16)}`;
}

/**
 * The name a downloaded course file is given: the title in plain letters, an accented letter as its plain one. A title
 * with no such letter at all (one written in Japanese, Russian or Arabic, say) gives the course's id as the name, so
 * two such courses never share a file name.
 */
export const fileName = (title: string, id?: string) => {
  const plain = (words: string) => words.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/, "");
  const stem = plain(title) || (id ? plain(id) : "") || "course";
  // Windows keeps a few names for devices ("con", "nul", "com1"): a file cannot have one, whatever its ending.
  return `${/^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/.test(stem) ? `course-${stem}` : stem}.course.json`;
};

/** A SHA-256 fingerprint of a course file's words, to notice when the course has changed since it was downloaded. */
export async function fingerprint(text: string): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (subtle) return [...new Uint8Array(await subtle.digest("SHA-256", new TextEncoder().encode(text)))].map(byte => byte.toString(16).padStart(2, "0")).join("");
  // A page served without HTTPS has no crypto.subtle: a shorter fingerprint still notices a change.
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619) >>> 0;
  return `fnv-${hash.toString(16)}-${text.length}`;
}

/** True when the course has changed since its course file was last downloaded. */
export const changedSinceDownload = (record: Pick<CourseRecord, "fingerprint" | "downloaded">) => Boolean(record.downloaded) && record.downloaded !== record.fingerprint;

/** A new course id: letters and numbers, safe in a file and an address. */
export function newId(): string {
  const bytes = new Uint8Array(8);
  globalThis.crypto.getRandomValues(bytes);
  return `course-${[...bytes].map(byte => byte.toString(36).padStart(2, "0")).join("").slice(0, 12)}`;
}

/** The id a course file names, when it names one in the form the builder gives. */
export function fileId(value: unknown): string | undefined {
  const id = value && typeof value === "object" ? (value as { id?: unknown }).id : undefined;
  return typeof id === "string" && /^[a-z0-9][a-z0-9-]{0,63}$/.test(id) ? id : undefined;
}

/** A course as it is kept, from a draft. */
export async function recordOf(id: string, draft: Draft, keep: Partial<Pick<CourseRecord, "downloaded">> = {}, now = Date.now()): Promise<CourseRecord> {
  const file = toFile(draft);
  return {
    id, file, ...(draft.openedOrder ? { openedOrder: draft.openedOrder } : {}), ...counts(file), changed: now,
    fingerprint: await fingerprint(fileText(id, file)), ...(keep.downloaded ? { downloaded: keep.downloaded } : {}),
  };
}

/** The draft to write in, from a kept course or version. Its files are kept beside it, in the store. */
export function draftOf(kept: Pick<CourseRecord, "file" | "openedOrder">): Draft | null {
  const opened = openFile(kept.file, { kept: true });
  if (!opened.ok) return null;
  return kept.openedOrder ? { ...opened.draft, openedOrder: kept.openedOrder } : opened.draft;
}

/** True when a write was refused for want of room. */
export const isQuotaError = (error: unknown) => error instanceof Error && /quota/i.test(`${error.name} ${error.message}`);

/** True when the browser says less than a tenth of its room for this site is left. */
export async function shortOfRoom(estimate: (() => Promise<StorageEstimate>) | undefined = globalThis.navigator?.storage?.estimate?.bind(globalThis.navigator.storage)): Promise<boolean> {
  if (!estimate) return false;
  try {
    const { quota, usage } = await estimate();
    return Boolean(quota) && (quota! - (usage ?? 0)) / quota! < LOW_ROOM;
  } catch { return false; }
}

/**
 * On first load, the single draft the builder kept before becomes a course in the list. The old draft is removed only
 * once the course is kept, so nothing is lost if keeping it fails.
 */
export async function moveDraft(store: CourseStore, storage: Storage, now = Date.now()): Promise<CourseRecord | null> {
  if (store.capacity === 1) return null;
  const kept = storage.getItem(DRAFT_KEY);
  if (!kept) return null;
  const envelope = JSON.parse(kept) as Envelope;
  const opened = openFile(envelope.file, { kept: true });
  if (!opened.ok) throw new Error(opened.problem);
  const draft = envelope.openedOrder ? { ...opened.draft, openedOrder: envelope.openedOrder } : opened.draft;
  const record = await recordOf(fileId(envelope) ?? newId(), draft, {}, now);
  await store.put(record);
  storage.removeItem(DRAFT_KEY);
  return record;
}

/**
 * A course added to the list: started, opened from a file (with the files it holds), or a copy of the Toolkit course.
 * In a browser that keeps one course, the new course takes the place of the one kept: that one is removed only once
 * the new one is kept, so nothing is lost if keeping it fails.
 */
export async function addCourse(store: CourseStore, draft: Draft, id = newId(), now = Date.now(), files: Record<string, InFile> = {}): Promise<CourseRecord> {
  const before = store.capacity === 1 ? (await store.list()).filter(item => item.id !== id) : [];
  const record = await recordOf(id, draft, {}, now);
  await keepFiles(store, id, files);
  await store.put(record);
  for (const other of before) await store.remove(other.id);
  return record;
}

/**
 * Keeps the course being written: called a moment after each change. Once a day, the state before the day's changes is
 * kept as a version. `basedOn` is the fingerprint of the course as this page last opened or kept it: when the kept
 * course is no longer that one, another tab or window has changed it, and what it kept is kept as a version (`elsewhere`)
 * before this page's course takes its place, so neither one's work is lost.
 */
export async function keepCourse(store: CourseStore, id: string, draft: Draft, now = Date.now(), basedOn?: string): Promise<{ record: CourseRecord; version?: VersionRecord; elsewhere?: VersionRecord }> {
  const before = await store.get(id);
  const record = await recordOf(id, draft, before ?? {}, now);
  if (before && before.fingerprint === record.fingerprint) return { record: before };
  let version: VersionRecord | undefined, elsewhere: VersionRecord | undefined;
  if (before && basedOn !== undefined && before.fingerprint !== basedOn) {
    elsewhere = await keepVersion(store, before, { reason: "elsewhere" }, now);
  } else if (before) {
    const day = new Date(now).toDateString();
    const today = (await store.listVersions(id)).some(item => item.reason === "daily" && new Date(item.time).toDateString() === day);
    if (!today) version = await keepVersion(store, before, { reason: "daily" }, now);
  }
  await store.put(record);
  return { record, version, elsewhere };
}

/** Keeps the course as it is now as a version: named by the author, or kept automatically for a reason. */
export async function keepVersion(store: CourseStore, record: CourseRecord, how: { name?: string; reason?: Reason }, now = Date.now(), protect: number[] = []): Promise<VersionRecord> {
  const taken = new Set((await store.listVersions(record.id)).map(item => item.time));
  let time = now;
  while (taken.has(time)) time++;
  const name = how.name?.trim();
  const version: VersionRecord = {
    course: record.id, time, ...(name ? { name } : {}), ...(how.reason ? { reason: how.reason } : {}),
    file: record.file, ...(record.openedOrder ? { openedOrder: record.openedOrder } : {}), title: record.title, lessons: record.lessons, blocks: record.blocks,
  };
  await store.putVersion(version);
  if (version.reason) {
    // The oldest go first, never the one just kept, and never a version the author is restoring (`protect`). The one
    // just kept is named, not taken to be the newest: with the computer's clock set back it reads as the oldest.
    const stay = [...protect, version.time];
    const automatic = (await store.listVersions(record.id)).filter(item => item.reason && !item.name);
    const held = automatic.filter(item => stay.includes(item.time)).length;
    const removable = automatic.filter(item => !stay.includes(item.time));
    for (const old of removable.slice(Math.max(0, AUTOMATIC_LIMIT - held))) await store.removeVersion(record.id, old.time);
  }
  return version;
}

/** Puts a version back. The course as it was is kept as a version first, so the restore can be undone. */
export async function restoreVersion(store: CourseStore, id: string, time: number, now = Date.now()): Promise<{ record: CourseRecord; before: VersionRecord }> {
  const current = await store.get(id);
  const version = (await store.listVersions(id)).find(item => item.time === time);
  if (!current || !version) throw new Error("That version is no longer kept.");
  const before = await keepVersion(store, current, { reason: "restore" }, now, [time]);
  const record = await putFile(store, current, version, now);
  return { record, before };
}

/** Brings back the course as it was before a restore. */
export async function undoRestore(store: CourseStore, before: VersionRecord, now = Date.now()): Promise<CourseRecord> {
  const current = await store.get(before.course);
  if (!current) throw new Error("The course is no longer kept.");
  return putFile(store, current, before, now);
}

async function putFile(store: CourseStore, current: CourseRecord, from: Pick<VersionRecord, "file" | "openedOrder">, now: number): Promise<CourseRecord> {
  const { openedOrder: _old, ...rest } = current;
  const record: CourseRecord = { ...rest, file: from.file, ...(from.openedOrder ? { openedOrder: from.openedOrder } : {}), ...counts(from.file), changed: now, fingerprint: await fingerprint(fileText(current.id, from.file)) };
  await store.put(record);
  return record;
}

/**
 * A course file opened in place of the kept course with the same id: the kept one is kept as a version first. The
 * files the file brought are added; the kept course's files stay, for that version.
 */
export async function replaceCourse(store: CourseStore, id: string, draft: Draft, now = Date.now(), files: Record<string, InFile> = {}): Promise<CourseRecord> {
  const current = await store.get(id);
  if (current) await keepVersion(store, current, { reason: "replace" }, now);
  const record = await recordOf(id, draft, current ? { downloaded: current.downloaded } : {}, now);
  await keepFiles(store, id, files);
  await store.put(record);
  return record;
}

/**
 * A copy of a course under a new title and id, with the same lessons (and lesson ids) and backgrounds. Parts the
 * builder carries but does not edit, such as the Toolkit's worksheets and its step-to-lesson table, are left out of
 * the copy, and named.
 */
export async function copyCourse(store: CourseStore, id: string, title: string, now = Date.now()): Promise<{ record: CourseRecord; left: string[] }> {
  const original = await store.get(id);
  const draft = original && draftOf(original);
  if (!original || !draft) throw new Error("The course is no longer kept.");
  const left = carriedParts(draft).map(carriedName);
  const plain = withoutCarried(draft);
  const copyId = newId();
  // The copy keeps the files the course uses, as files of its own. They are kept first: in a browser that keeps one
  // course, the copy takes the original's place (addCourse), and the original's files go with it.
  const used = new Set(usedNames(original.file.course));
  for (const file of await store.listFiles(id)) if (used.has(file.file)) await store.putFile({ ...file, course: copyId });
  const record = await addCourse(store, { course: { ...plain.course, title } }, copyId, now);
  return { record, left };
}

/** Deletes a course and its versions. Returns how many versions went with it. */
export async function deleteCourse(store: CourseStore, id: string): Promise<number> {
  const versions = (await store.listVersions(id)).length;
  await store.remove(id);
  return versions;
}

/** Notes that the course file was just downloaded, so the change marker clears. */
export async function markDownloaded(store: CourseStore, id: string, print: string): Promise<CourseRecord | undefined> {
  const record = await store.get(id);
  if (!record) return undefined;
  const next = { ...record, downloaded: print };
  await store.put(next);
  return next;
}

/**
 * Changes made just before the page closes. Keeping a course is a chain of steps the browser may not finish once a tab
 * is closing, so the page also writes the course at once, here in local storage, and the next visit keeps it
 * (recoverRescued). One entry for each course, by its id.
 */
export const RESCUE_KEY = "course-builder-unkept-v1";
type Rescued = { file: CourseFile; openedOrder?: string[]; basedOn?: string; time: number };
const rescued = (storage: Storage): Record<string, Rescued> => {
  try {
    const value = JSON.parse(storage.getItem(RESCUE_KEY) ?? "{}") as unknown;
    return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, Rescued> : {};
  } catch { return {}; }
};
const writeRescued = (storage: Storage, all: Record<string, Rescued>) => {
  if (Object.keys(all).length) storage.setItem(RESCUE_KEY, JSON.stringify(all)); else storage.removeItem(RESCUE_KEY);
};

/** Writes the open course at once, as the page closes. False when local storage refused it. */
export function rescue(storage: Storage, id: string, draft: Draft, basedOn: string | undefined, now = Date.now()): boolean {
  try {
    writeRescued(storage, { ...rescued(storage), [id]: { file: toFile(draft), ...(draft.openedOrder ? { openedOrder: draft.openedOrder } : {}), ...(basedOn ? { basedOn } : {}), time: now } });
    return true;
  } catch { return false; }
}

/** Once the course is kept, what was written as the page closed is no longer needed: written no later than `before`. */
export function clearRescue(storage: Storage, id: string, before = Infinity) {
  try {
    const all = rescued(storage);
    if (all[id] && all[id].time <= before) { delete all[id]; writeRescued(storage, all); }
  } catch { /* Local storage may refuse; what is there is kept again on the next visit, which changes nothing. */ }
}

/**
 * On the next visit: each course written as the page closed is kept, as keepCourse keeps a change. One that is the
 * same as the kept course changes nothing, and one deleted since is not brought back. Returns the courses whose
 * changes were kept.
 */
export async function recoverRescued(store: CourseStore, storage: Storage, now = Date.now()): Promise<CourseRecord[]> {
  const all = rescued(storage);
  const kept: CourseRecord[] = [];
  for (const [id, entry] of Object.entries(all)) {
    const opened = fileId({ id }) ? openFile(entry?.file, { kept: true }) : null;
    // A course deleted since (in another tab or window) stays deleted.
    const before = opened?.ok ? await store.get(id) : undefined;
    if (opened?.ok && before) {
      const draft = entry.openedOrder ? { ...opened.draft, openedOrder: entry.openedOrder } : opened.draft;
      const { record } = await keepCourse(store, id, draft, now, entry.basedOn);
      if (before.fingerprint !== record.fingerprint) kept.push(record);
    }
    clearRescue(storage, id);
  }
  return kept;
}

/** "a, b and c" */
export const listed = (items: string[]) => items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
