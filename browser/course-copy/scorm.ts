'use strict';
// SCORM 1.2: the conversation between a course and the learning system that opened it. It finds the system's API, keeps
// the current lesson, the finished lessons and the time spent, and reports the course completed. It never sends a score.
// It knows nothing about the page; copy.ts decides what to save and when. See docs/COURSE-ENGINE.md.

/** The SCORM 1.2 functions this course uses. Every argument and answer is text. */
interface ScormApi {
  LMSInitialize(nothing: ''): unknown;
  LMSGetValue(name: string): unknown;
  LMSSetValue(name: string, value: string): unknown;
  LMSCommit(nothing: ''): unknown;
  LMSFinish(nothing: ''): unknown;
}

/** What is kept between visits. */
interface ScormRecord {
  /** cmi.core.lesson_location: the id of the current lesson. */
  location: string;
  /** cmi.suspend_data. */
  data: string;
}

interface ScormSession extends ScormRecord {
  /** The course was already completed before this visit. */
  finished: boolean;
  /** Sends what changed. False when the learning system refused any of it; the next save tries again. */
  save(record: ScormRecord, complete: boolean): boolean;
  /** Ends the visit, once. False when the learning system could not confirm that it saved. */
  finish(): boolean;
}

/** The largest cmi.suspend_data and cmi.core.lesson_location that SCORM 1.2 allows. */
const SCORM_DATA_LIMIT = 4096, SCORM_LOCATION_LIMIT = 255;

/** The learning system's API: in this window, one it sits inside, or the window that opened any of them. */
function findScormApi(start: Window): ScormApi | null {
  const seen = new Set<Window>(), waiting: Window[] = [start];
  while (waiting.length && seen.size < 50) {
    let at: Window | null = waiting.shift()!;
    const openers: Window[] = [];
    while (at && !seen.has(at)) {
      seen.add(at);
      try {
        const api = (at as Window & { API?: ScormApi }).API;
        if (api && typeof api.LMSInitialize !== 'undefined') return api;
      } catch { /* A window from another address cannot be read; keep looking above it. */ }
      try { if (at.opener) openers.push(at.opener); } catch { /* As above. */ }
      try { at = at.parent; } catch { at = null; }
    }
    waiting.push(...openers);
  }
  return null;
}

/** A length of time as SCORM 1.2 writes it: HHHH:MM:SS.SS. */
function scormTime(milliseconds: number): string {
  const hundredths = Math.min(Math.max(0, Math.round(milliseconds / 10)), 9999 * 360000 + 359999);
  const two = (n: number) => String(Math.floor(n)).padStart(2, '0');
  return `${String(Math.floor(hundredths / 360000)).padStart(4, '0')}:${two(hundredths / 6000 % 60)}:${two(hundredths / 100 % 60)}.${two(hundredths % 100)}`;
}

/** Starts a visit. Null when the learning system would not start one. */
function startScorm(api: ScormApi, now: () => number = Date.now): ScormSession | null {
  // Systems answer with the text "true" or the value true.
  const call = (action: () => unknown) => { try { return String(action()) === 'true'; } catch { return false; } };
  const read = (name: string) => { try { return String(api.LMSGetValue(name) ?? ''); } catch { return ''; } };
  if (!call(() => api.LMSInitialize(''))) return null;

  const started = now();
  const sent: Record<string, string> = {
    'cmi.core.lesson_status': read('cmi.core.lesson_status').trim().toLowerCase(),
    'cmi.core.lesson_location': read('cmi.core.lesson_location'),
    'cmi.suspend_data': read('cmi.suspend_data'),
  };
  const done = () => /^(completed|passed)$/.test(sent['cmi.core.lesson_status']);
  const finished = done();
  let open = true, unsaved = false, saved = true;

  const set = (name: string, value: string) => {
    if (sent[name] === value) return true;
    if (!call(() => api.LMSSetValue(name, value))) return false;
    sent[name] = value;
    unsaved = true;
    return true;
  };
  const commit = () => {
    if (unsaved && call(() => api.LMSCommit(''))) unsaved = false;
    return !unsaved;
  };

  // A finished course stays finished: its status is never written again.
  if (!finished) set('cmi.core.lesson_status', 'incomplete');
  // Always "suspend", so the learning system keeps the place for the next visit even if this window is simply closed.
  set('cmi.core.exit', 'suspend');
  commit();

  return {
    location: sent['cmi.core.lesson_location'],
    data: sent['cmi.suspend_data'],
    finished,
    save(record, complete) {
      if (!open) return false;
      const location = record.location.length > SCORM_LOCATION_LIMIT || set('cmi.core.lesson_location', record.location);
      const data = record.data.length <= SCORM_DATA_LIMIT && set('cmi.suspend_data', record.data);
      const status = !complete || done() || set('cmi.core.lesson_status', 'completed');
      saved = commit() && location && data && status;
      return saved;
    },
    finish() {
      if (!open) return saved;
      open = false;
      set('cmi.core.session_time', scormTime(now() - started));
      const committed = commit();
      const ended = call(() => api.LMSFinish(''));
      saved = saved && (committed || ended);
      return saved;
    },
  };
}
