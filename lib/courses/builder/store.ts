/**
 * Where the course builder keeps courses: in this browser, and nowhere else. Each course is kept with its earlier
 * versions, so an author can write several courses, copy one, and go back to how a course was. Nothing is sent to a
 * server; a course leaves the browser only as a course file the author downloads.
 *
 * Two kinds of store share one interface: one kept by the browser between visits (IndexedDB), and one in memory, for
 * the tests and for a shared device, where nothing is kept between visits. A browser without IndexedDB keeps one
 * course, in the single draft the builder kept before it had a list (`course-builder-draft-v1`).
 */
import { carriedName, carriedParts, openFile, toFile, withoutCarried, type CourseFile, type Draft } from "./draft";

/** The single draft the builder kept before it kept a list of courses. */
export const DRAFT_KEY = "course-builder-draft-v1";
const DATABASE = "course-builder";
/** Each course keeps up to this many versions kept automatically; the oldest goes first. Named versions stay. */
export const AUTOMATIC_LIMIT = 20;
/** Below this share of room left, the author is asked to make room. */
const LOW_ROOM = 0.1;

export const ROOM_MESSAGE = "This browser is short of room. Download the course file, then delete versions or courses you no longer need.";
export const ONE_COURSE_MESSAGE = "This browser can keep one course here at a time. Download the course file to keep the others.";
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
  /** Photographs, recordings and files the author added to this course. Filled by a later step; empty for now. */
  media: Record<string, unknown>;
};

/** Why a version was kept automatically. */
export type Reason = "restore" | "replace" | "daily";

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
  /** How many courses the store can keep: one where the browser has no IndexedDB. */
  readonly capacity: number;
}

const newestFirst = <T extends { changed?: number; time?: number }>(a: T, b: T) => (b.changed ?? b.time ?? 0) - (a.changed ?? a.time ?? 0);
const copy = <T>(value: T): T => structuredClone(value);

/** A store that keeps courses in memory only: for the tests, and on a shared device. */
export function memoryStore(): CourseStore {
  const courses = new Map<string, CourseRecord>();
  const versions = new Map<string, VersionRecord>();
  const key = (id: string, time: number) => JSON.stringify([id, time]);
  return {
    capacity: Infinity,
    list: async () => [...courses.values()].map(copy).sort(newestFirst),
    get: async id => courses.has(id) ? copy(courses.get(id)!) : undefined,
    put: async record => { courses.set(record.id, copy(record)); },
    remove: async id => { courses.delete(id); for (const [k, v] of versions) if (v.course === id) versions.delete(k); },
    listVersions: async id => [...versions.values()].filter(v => v.course === id).map(copy).sort(newestFirst),
    putVersion: async version => { versions.set(key(version.course, version.time), copy(version)); },
    removeVersion: async (id, time) => { versions.delete(key(id, time)); },
  };
}

const done = <T>(request: IDBRequest<T>) => new Promise<T>((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
const finished = (transaction: IDBTransaction) => new Promise<void>((resolve, reject) => {
  transaction.oncomplete = () => resolve();
  transaction.onerror = () => reject(transaction.error);
  transaction.onabort = () => reject(transaction.error ?? new DOMException("The change was not kept.", "AbortError"));
});

/**
 * The store the browser keeps between visits: one IndexedDB database with a `courses` store, keyed by course id, and
 * a `versions` store, keyed by course id and time.
 */
export async function indexedDbStore(factory: IDBFactory = indexedDB): Promise<CourseStore> {
  const opening = factory.open(DATABASE, 1);
  opening.onupgradeneeded = () => {
    const db = opening.result;
    if (!db.objectStoreNames.contains("courses")) db.createObjectStore("courses", { keyPath: "id" });
    if (!db.objectStoreNames.contains("versions")) db.createObjectStore("versions", { keyPath: ["course", "time"] });
  };
  const db = await done(opening);
  const of = (id: string) => IDBKeyRange.bound([id, -Infinity], [id, Infinity]);
  const write = async (names: string[], act: (t: IDBTransaction) => void) => { const t = db.transaction(names, "readwrite"); act(t); await finished(t); };
  return {
    capacity: Infinity,
    list: async () => (await done(db.transaction("courses").objectStore("courses").getAll()) as CourseRecord[]).sort(newestFirst),
    get: async id => await done(db.transaction("courses").objectStore("courses").get(id)) as CourseRecord | undefined,
    put: record => write(["courses"], t => { t.objectStore("courses").put(record); }),
    remove: id => write(["courses", "versions"], t => { t.objectStore("courses").delete(id); t.objectStore("versions").delete(of(id)); }),
    listVersions: async id => (await done(db.transaction("versions").objectStore("versions").getAll(of(id))) as VersionRecord[]).sort(newestFirst),
    putVersion: version => write(["versions"], t => { t.objectStore("versions").put(version); }),
    removeVersion: (id, time) => write(["versions"], t => { t.objectStore("versions").delete([id, time]); }),
  };
}

type Storage = { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void };
type Envelope = { file?: unknown; openedOrder?: string[]; id?: string; changed?: number; fingerprint?: string; downloaded?: string; media?: Record<string, unknown> };

/**
 * Where the browser has no IndexedDB: the one draft the builder kept before (`course-builder-draft-v1`), as one course.
 * Versions are kept for this visit only.
 */
export function singleDraftStore(storage: Storage): CourseStore {
  const versions = memoryStore();
  const read = (): CourseRecord | undefined => {
    let envelope: Envelope;
    try { envelope = JSON.parse(storage.getItem(DRAFT_KEY) ?? "null") as Envelope; } catch { return undefined; }
    if (!envelope) return undefined;
    const opened = openFile(envelope.file);
    if (!opened.ok) return undefined;
    const file = toFile(opened.draft);
    return {
      id: envelope.id ?? "kept-course", file, ...(envelope.openedOrder ? { openedOrder: envelope.openedOrder } : {}), ...counts(file),
      changed: envelope.changed ?? 0, fingerprint: envelope.fingerprint ?? "", ...(envelope.downloaded ? { downloaded: envelope.downloaded } : {}), media: envelope.media ?? {},
    };
  };
  return {
    capacity: 1,
    list: async () => { const one = read(); return one ? [one] : []; },
    get: async id => { const one = read(); return one?.id === id ? one : undefined; },
    put: async record => {
      const envelope: Envelope = { file: record.file, openedOrder: record.openedOrder, id: record.id, changed: record.changed, fingerprint: record.fingerprint, downloaded: record.downloaded, media: record.media };
      storage.setItem(DRAFT_KEY, JSON.stringify(envelope));
    },
    remove: async id => { if (read()?.id === id) storage.removeItem(DRAFT_KEY); await versions.remove(id); },
    listVersions: id => versions.listVersions(id),
    putVersion: version => versions.putVersion(version),
    removeVersion: (id, time) => versions.removeVersion(id, time),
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

/** The words of the course file "Download the course file" saves: the file with the course's id. */
export const fileText = (id: string, file: CourseFile) => JSON.stringify({ format: file.format, version: file.version, id, course: file.course, look: file.look }, null, 2) + "\n";

/** The name a downloaded course file is given. */
export const fileName = (title: string) => `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "course"}.course.json`;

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
export async function recordOf(id: string, draft: Draft, keep: Partial<Pick<CourseRecord, "downloaded" | "media">> = {}, now = Date.now()): Promise<CourseRecord> {
  const file = toFile(draft);
  return {
    id, file, ...(draft.openedOrder ? { openedOrder: draft.openedOrder } : {}), ...counts(file), changed: now,
    fingerprint: await fingerprint(fileText(id, file)), ...(keep.downloaded ? { downloaded: keep.downloaded } : {}), media: keep.media ?? {},
  };
}

/** The draft to write in, from a kept course or version. */
export function draftOf(kept: Pick<CourseRecord, "file" | "openedOrder">): Draft | null {
  const opened = openFile(kept.file);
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
  const opened = openFile(envelope.file);
  if (!opened.ok) throw new Error(opened.problem);
  const draft = envelope.openedOrder ? { ...opened.draft, openedOrder: envelope.openedOrder } : opened.draft;
  const record = await recordOf(fileId(envelope) ?? newId(), draft, {}, now);
  await store.put(record);
  storage.removeItem(DRAFT_KEY);
  return record;
}

/** A course added to the list: started, opened from a file, or a copy of the Toolkit course. */
export async function addCourse(store: CourseStore, draft: Draft, id = newId(), now = Date.now()): Promise<CourseRecord> {
  const record = await recordOf(id, draft, {}, now);
  await store.put(record);
  return record;
}

/** Keeps the course being written: called a moment after each change. Once a day, the state before the day's changes is kept as a version. */
export async function keepCourse(store: CourseStore, id: string, draft: Draft, now = Date.now()): Promise<{ record: CourseRecord; version?: VersionRecord }> {
  const before = await store.get(id);
  const record = await recordOf(id, draft, before ?? {}, now);
  if (before && before.fingerprint === record.fingerprint) return { record: before };
  let version: VersionRecord | undefined;
  if (before) {
    const day = new Date(now).toDateString();
    const today = (await store.listVersions(id)).some(item => item.reason === "daily" && new Date(item.time).toDateString() === day);
    if (!today) version = await keepVersion(store, before, { reason: "daily" }, now);
  }
  await store.put(record);
  return { record, version };
}

/** Keeps the course as it is now as a version: named by the author, or kept automatically for a reason. */
export async function keepVersion(store: CourseStore, record: CourseRecord, how: { name?: string; reason?: Reason }, now = Date.now()): Promise<VersionRecord> {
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
    const automatic = (await store.listVersions(record.id)).filter(item => item.reason && !item.name);
    for (const old of automatic.slice(AUTOMATIC_LIMIT)) await store.removeVersion(record.id, old.time);
  }
  return version;
}

/** Puts a version back. The course as it was is kept as a version first, so the restore can be undone. */
export async function restoreVersion(store: CourseStore, id: string, time: number, now = Date.now()): Promise<{ record: CourseRecord; before: VersionRecord }> {
  const current = await store.get(id);
  const version = (await store.listVersions(id)).find(item => item.time === time);
  if (!current || !version) throw new Error("That version is no longer kept.");
  const before = await keepVersion(store, current, { reason: "restore" }, now);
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

/** A course file opened in place of the kept course with the same id: the kept one is kept as a version first. */
export async function replaceCourse(store: CourseStore, id: string, draft: Draft, now = Date.now()): Promise<CourseRecord> {
  const current = await store.get(id);
  if (current) await keepVersion(store, current, { reason: "replace" }, now);
  const record = await recordOf(id, draft, current ? { downloaded: current.downloaded, media: current.media } : {}, now);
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
  const record = await addCourse(store, { course: { ...plain.course, title } }, newId(), now);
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

/** "a, b and c" */
export const listed = (items: string[]) => items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
