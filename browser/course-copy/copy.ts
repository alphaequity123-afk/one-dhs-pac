'use strict';
// A course outside the application: a web copy, or the same copy opened by a learning system. Loaded before the player
// (app.ts), which asks window.COURSE_COPY where the course's files are and what was saved. With a learning system the
// record is kept there; otherwise it is kept in this browser, as the application does. See docs/COURSE-ENGINE.md.
{
  const root = document.documentElement, lessons = window.COURSE.lessons;
  const byId = (id: string) => document.getElementById(id);
  const store = 'course:' + root.dataset.course;
  const readStore = (key: string): Partial<PlayerState> => { try { return JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch { return {}; } };

  // scorm.ts is only in the package made for a learning system.
  const api = typeof findScormApi === 'function' ? findScormApi(window) : null;
  const session = api && startScorm(api);
  /** Worksheet responses are too long for a learning system, so they stay in this browser, apart for each learner. */
  const worksheet = () => {
    let learner = '', hash = 5381;
    try { learner = String(api!.LMSGetValue('cmi.core.student_id') ?? ''); } catch { /* Kept without a learner. */ }
    for (const c of learner) hash = (hash * 33 ^ c.codePointAt(0)!) >>> 0;
    return `${store}:worksheet:${hash.toString(36)}`;
  };
  const worksheetKey = session && window.COURSE.full ? worksheet() : '';

  /** The finished lessons by id, so a later version of the course can add or move lessons. Then, while they fit, the speed and places in recordings. */
  const pack = (state: PlayerState) => {
    const kept: { done: string[]; speed: number; at: Record<string, number> } = { done: lessons.filter(l => state.completed[l.id]).map(l => l.id), speed: state.speed, at: {} };
    let text = JSON.stringify(kept);
    for (const [key, seconds] of Object.entries(state.positions)) {
      if (!(seconds >= 1)) continue;
      kept.at[key] = Math.floor(seconds);
      const longer = JSON.stringify(kept);
      if (longer.length > SCORM_DATA_LIMIT) break;
      text = longer;
    }
    return text;
  };
  const unpack = (): Partial<PlayerState> => {
    let kept: { done?: unknown; speed?: unknown; at?: unknown } = {};
    try { kept = JSON.parse(session!.data) || {}; } catch { /* Nothing kept yet, or cleared by the learning system. */ }
    const known = Array.isArray(kept.done), done: unknown[] = known ? kept.done as unknown[] : session!.finished ? lessons.map(l => l.id) : [];
    const place = lessons.findIndex(l => l.id === session!.location);
    return {
      lesson: Math.max(0, place) + 1,
      ...(place >= 0 ? { started: true } : {}),
      completed: Object.fromEntries(done.map(id => [id, true])),
      positions: kept.at && typeof kept.at === 'object' ? kept.at as Record<string, number> : {},
      speed: typeof kept.speed === 'number' ? kept.speed : 1,
      ...(worksheetKey ? (({ answers = {}, mode = 'full' }) => ({ answers, mode }))(readStore(worksheetKey)) : {}),
    };
  };

  const notice = (text: string) => { const box = byId('copy-notice'); if (box) { box.textContent = text; box.hidden = !text; } };
  const NOT_RECORDING = 'The learning system is not recording your progress. Close this window and open the course again. If this message returns, tell the people who run your learning system.';
  if (api && !session) notice(NOT_RECORDING);

  let latest: PlayerState | null = null, timer = 0, ended = false;
  const send = () => {
    clearTimeout(timer);
    timer = 0;
    if (!session || !latest || ended) return;
    // A lesson is finished once the person has viewed it to its end or moved on from it (app.ts); nothing is a gate.
    // The course is completed when every lesson is finished, with no score.
    const complete = lessons.every(l => latest!.completed[l.id]);
    notice(session.save({ location: lessons[latest.lesson - 1]?.id ?? '', data: pack(latest) }, complete) ? '' : NOT_RECORDING);
  };
  const finish = () => {
    if (!session || ended) return true;
    send();
    ended = true;
    return session.finish();
  };

  let sent = '';
  window.COURSE_COPY = {
    site: root.dataset.site || '',
    home: root.dataset.home || '',
    recorded: Boolean(session),
    // The copy keeps the site's folders beside its page.
    file: address => address.replace(/^\//, ''),
    load: () => session ? unpack() : readStore(store),
    save(state) {
      if (!session) { localStorage.setItem(store, JSON.stringify(state)); return; }
      latest = state;
      if (worksheetKey && (Object.keys(state.answers).length || state.mode !== 'full')) localStorage.setItem(worksheetKey, JSON.stringify({ answers: state.answers, mode: state.mode }));
      // A lesson opened or finished is sent at once; a place in a recording waits a moment, as it can change many times a second.
      const now = JSON.stringify([state.lesson, lessons.map(l => Boolean(state.completed[l.id]))]);
      if (now !== sent) { sent = now; send(); }
      else if (!timer) timer = window.setTimeout(send, 1500);
    },
  };

  // Without an address of its own, the course opens where the person left off, until it is finished.
  if (!location.hash) {
    const { lesson, started, completed = {} } = window.COURSE_COPY.load();
    if (started && lesson && lesson <= lessons.length && !lessons.every(l => completed[l.id])) history.replaceState(null, '', '#lesson-' + lesson);
  }

  if (session) {
    const button = byId('exit-course');
    if (button) {
      button.hidden = false;
      button.onclick = () => {
        for (const sound of document.querySelectorAll('audio')) sound.pause();
        const saved = finish();
        button.hidden = true;
        notice('');
        document.title = window.COURSE.title;
        byId('view')!.innerHTML = `<div class="wrap copy-closed"><h1 tabindex="-1">${saved ? 'Your progress is saved' : 'Your progress may not be saved'}</h1><p>${saved ? 'You can close this window. Your place and your finished lessons will be here when you open the course again.' : 'The learning system did not confirm it. Close this window and open the course again to check.'}</p></div>`;
        document.querySelector<HTMLElement>('.copy-closed h1')!.focus();
        // Going back to a lesson after leaving starts a new visit.
        addEventListener('hashchange', () => location.reload());
        // Only a window the learning system opened for the course alone can be closed from here.
        if (window.top === window && window.opener && saved) window.close();
      };
    }
    addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && timer) send(); });
    addEventListener('pagehide', finish);
    // A page brought back from the browser's memory has already ended its visit.
    addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
  }
}
