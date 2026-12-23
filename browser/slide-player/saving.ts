'use strict';
// Keeping the learner's place. A web copy and the One DSD page keep it in this browser; a SCORM package keeps it in the
// learning system through course-copy/scorm.ts, unchanged. What is kept is small and says nothing about answers or
// values: the slide the learner is on, which slides they have viewed (one bit for each permanent slide number), which
// buttons and cards show "Viewed", and where they stopped in recordings. The course is complete once every slide on
// the main path has been viewed. Practice answers and values are never kept.

/** What is kept between visits. */
interface Progress {
  /** The slide the learner is on: its id, or '' before the first slide. */
  at: string;
  viewed: Set<string>;
  /** Buttons and cards that show "Viewed". */
  marks: Set<string>;
  /** Slide id to seconds into its recording. */
  places: Map<string, number>;
}

/** The most a SCORM 1.2 learning system has to keep in cmi.suspend_data. */
const PACKED_LIMIT = 4096;
/** Recording places kept, most recent first. */
const PLACES_KEPT = 12;

function emptyProgress(): Progress {
  return { at: '', viewed: new Set(), marks: new Set(), places: new Map() };
}

const BASE64URL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/** Positions (from 0) as a bit list in base64url: six positions to a character. */
function packBits(positions: Iterable<number>): string {
  const chars: number[] = [];
  for (const position of positions) {
    if (!Number.isInteger(position) || position < 0) continue;
    const at = Math.floor(position / 6);
    while (chars.length <= at) chars.push(0);
    chars[at] |= 1 << (position % 6);
  }
  return chars.map(n => BASE64URL[n]).join('');
}

function unpackBits(text: string): number[] {
  const positions: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const n = BASE64URL.indexOf(text[i]);
    if (n < 0) return [];
    for (let bit = 0; bit < 6; bit++) if (n & (1 << bit)) positions.push(i * 6 + bit);
  }
  return positions;
}

/** A short fingerprint of a list, so saved marks are only read against the list they were counted along. */
function fingerprint(ids: readonly string[]): string {
  let hash = 0x811c9dc5;
  for (const char of ids.join(',')) { hash ^= char.charCodeAt(0); hash = Math.imul(hash, 0x01000193) >>> 0; }
  return hash.toString(36).slice(0, 5);
}

/** What the packed text is counted against: slide numbers and the list of buttons and cards that can be marked. */
interface CourseIndex {
  numbers: Map<string, number>;
  markable: readonly string[];
}

function courseIndex(course: Pick<LearnerCourse, 'sections'>): CourseIndex {
  return { numbers: courseOrder(course).numbers, markable: markableIds(course) };
}

/**
 * The progress as text for cmi.suspend_data or the browser: the viewed slides always, then the "Viewed" marks and the
 * recording places only while the whole stays within the limit.
 */
function packProgress(progress: Progress, index: CourseIndex, limit = PACKED_LIMIT): string {
  const record: Record<string, unknown> = { v: 1, seen: packBits([...progress.viewed].map(id => (index.numbers.get(id) ?? 0) - 1)) };
  let text = JSON.stringify(record);
  const marks = [...progress.marks].map(id => index.markable.indexOf(id)).filter(n => n >= 0);
  if (marks.length) {
    const withMarks = JSON.stringify({ ...record, marks: `${fingerprint(index.markable)}.${packBits(marks)}` });
    if (withMarks.length <= limit) { record.marks = `${fingerprint(index.markable)}.${packBits(marks)}`; text = withMarks; }
  }
  const places = [...progress.places].filter(([id, at]) => index.numbers.has(id) && at > 0).slice(-PLACES_KEPT).reverse()
    .map(([id, at]) => `${index.numbers.get(id)}:${Math.round(at * 10) / 10}`).join(',');
  if (places) {
    const withPlaces = JSON.stringify({ ...record, places });
    if (withPlaces.length <= limit) text = withPlaces;
  }
  return text;
}

/** Reads packed text. Anything it cannot read is left out; a slide number no longer in the course is ignored. */
function unpackProgress(text: string, at: string, index: CourseIndex): Progress {
  const progress = emptyProgress();
  const byNumber = new Map([...index.numbers].map(([id, number]) => [number, id] as [number, string]));
  if ([...index.numbers.keys()].includes(at)) progress.at = at;
  let record: { v?: unknown; seen?: unknown; marks?: unknown; places?: unknown };
  try { record = JSON.parse(text); } catch { return progress; }
  if (!record || typeof record !== 'object' || record.v !== 1) return progress;
  if (typeof record.seen === 'string') for (const bit of unpackBits(record.seen)) {
    const id = byNumber.get(bit + 1);
    if (id) progress.viewed.add(id);
  }
  if (typeof record.marks === 'string') {
    const [print, bits = ''] = record.marks.split('.');
    if (print === fingerprint(index.markable)) for (const n of unpackBits(bits)) if (index.markable[n]) progress.marks.add(index.markable[n]);
  }
  if (typeof record.places === 'string') for (const entry of record.places.split(',').reverse()) {
    const [number, seconds] = entry.split(':').map(Number);
    const id = byNumber.get(number);
    if (id && seconds > 0) progress.places.set(id, seconds);
  }
  return progress;
}

/** Where progress is kept. */
interface ProgressStore {
  kind: 'learning-system' | 'browser' | 'memory' | 'none';
  /** What was kept, if anything; `finished` when the learning system already has the course completed. */
  read(): { at: string; data: string; finished: boolean } | null;
  /** False when it could not be kept. */
  write(at: string, data: string, complete: boolean): boolean;
  /** Ends the visit (learning system only). False when the learning system did not confirm it. */
  finish(): boolean;
}

/** This browser's own storage, for a web copy and the One DSD page. Absent storage keeps nothing and says so. */
function browserStore(key: string, storage: Storage | null): ProgressStore {
  return {
    kind: storage ? 'browser' : 'none',
    read() {
      try {
        const saved = JSON.parse(storage?.getItem(key) ?? 'null');
        return saved && typeof saved.at === 'string' && typeof saved.data === 'string' ? { at: saved.at, data: saved.data, finished: false } : null;
      } catch { return null; }
    },
    write(at, data) {
      try { storage?.setItem(key, JSON.stringify({ at, data })); return Boolean(storage); } catch { return false; }
    },
    finish() { return true; },
  };
}

/** The owner's preview: kept for this visit only, so a preview never changes a place saved in this browser. */
function memoryStore(): ProgressStore {
  let kept: { at: string; data: string } | null = null;
  return {
    kind: 'memory',
    read: () => (kept ? { ...kept, finished: false } : null),
    write(at, data) { kept = { at, data }; return true; },
    finish() { return true; },
  };
}

/** The learning system, through the shared SCORM 1.2 runtime: lesson_location is the slide id, suspend_data the packed progress. */
function learningSystemStore(session: ScormSession): ProgressStore {
  return {
    kind: 'learning-system',
    read: () => ({ at: session.location, data: session.data, finished: session.finished }),
    write: (at, data, complete) => session.save({ location: at, data }, complete),
    finish: () => session.finish(),
  };
}

/**
 * The store for this page. In the owner's preview it is memory alone. In a SCORM package (course-copy/scorm.js is
 * loaded) it is the learning system; when the learning system cannot be reached, nothing is kept and the page says so
 * (`notRecording`).
 */
function openStore(win: Window, courseId: string, preview = false): { store: ProgressStore; notRecording: boolean } {
  if (preview) return { store: memoryStore(), notRecording: false };
  if (typeof startScorm === 'function' && typeof findScormApi === 'function') {
    const api = findScormApi(win);
    const session = api ? startScorm(api) : null;
    if (session) return { store: learningSystemStore(session), notRecording: false };
    return { store: browserStore('', null), notRecording: true };
  }
  let storage: Storage | null = null;
  try { storage = win.localStorage; } catch { storage = null; }
  return { store: browserStore(`slides:${courseId}`, storage), notRecording: false };
}

/** The progress kept for this course, read against the course as it is now. */
function readProgress(store: ProgressStore, course: Pick<LearnerCourse, 'sections'>, index: CourseIndex): Progress {
  const saved = store.read();
  if (!saved) return emptyProgress();
  const progress = unpackProgress(saved.data, saved.at, index);
  // A course the learning system already has as completed, with nothing else kept: every main slide counts as viewed.
  if (saved.finished && !progress.viewed.size) for (const id of courseOrder(course).main) progress.viewed.add(id);
  return progress;
}
