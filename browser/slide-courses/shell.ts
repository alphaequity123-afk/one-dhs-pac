/*
 * What the application adds round a narrated slide course (lib/courses/slides.ts): an address for each lesson, the
 * analysis step that goes with the lesson on screen, and the page for Ask. The course itself is player.js.
 */
(() => {
"use strict";
const {go, cur, S} = window.PLAYER, lessons = window.COURSE.lessons;
/** The step of the analysis tool each Toolkit lesson is about, as the lessons before these slides linked them. */
const STEP = [1, 1, 1, 1, 2, 3, 4, 4, 5, 5, 5, 6, 6, 1];

function open() {
  const n = Number(/^#lesson-(\d+)$/.exec(location.hash)?.[1]);
  if (!n) return;
  const lesson = lessons[Math.min(lessons.length, n) - 1];
  // Where a person stopped is kept when it is inside the lesson the address asks for.
  if (cur().L !== lesson) go(S.place && S.deck[S.place]?.L === lesson ? S.place : lesson.start);
}
function follow() {
  // A title page has no lesson yet, so its address stays as it is.
  const at = document.body.dataset.page === "title" ? -1 : lessons.findIndex(l => l === cur().L), hash = at < 0 ? "" : `#lesson-${at + 1}`;
  if (location.hash !== hash) history.replaceState(null, "", location.pathname + location.search + hash);
  const tools = document.querySelectorAll<HTMLAnchorElement>("[data-analysis]");
  for (const a of tools) a.href = `/learn/equity-toolkit#analysis-${STEP[at] ?? 1}`;
  // The analysis tool's "Return to lesson" reads the lesson number the Toolkit player has always kept in this browser.
  if (tools.length && at >= 0) try {
    const key = "dhs-toolkit-player-v1", kept = JSON.parse(localStorage.getItem(key) || "{}");
    localStorage.setItem(key, JSON.stringify({...kept, lesson: at + 1}));
  } catch {}
}
open();
follow();
addEventListener("hashchange", open);
new MutationObserver(follow).observe(document.getElementById("stage")!, {childList: true});

/** Keeps the slide on screen for the Ask page, as lib/ask/screen-context.ts does elsewhere: this tab only, never anything typed. */
const ID = /\b\d{3}-\d{2}-\d{4}\b|\b(?:\+?1[ .-]?)?\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}\b|[\w.+-]+@[\w-]+\.[\w.]+/;
const clean = (t: string | null | undefined, m: number) => (t || "").replace(/\s+/g, " ").trim().slice(0, m);
function clearScreen() { try { sessionStorage.removeItem("ask-last-screen"); } catch {} }
addEventListener("pageshow", clearScreen);
function keep() {
  clearScreen();
  const view = document.querySelector("#slide .layout");
  if (!view || view.closest("[data-private],[data-ask-private],[hidden],[inert],[aria-hidden='true']")) return;
  const copy = view.cloneNode(true) as HTMLElement;
  copy.querySelectorAll("input,textarea,select,button,[hidden],[aria-hidden='true'],[data-private],[data-ask-private],[contenteditable],[inert],iframe,script,style,dialog").forEach(n => n.remove());
  copy.querySelectorAll("details:not([open])").forEach(n => { n.textContent = n.querySelector("summary")?.textContent ?? ""; });
  copy.querySelectorAll("p,li,h1,h2,h3,div,section,span").forEach(n => n.after(" "));
  const lesson = cur().L?.title;
  const screen = {path: location.pathname, title: clean((lesson ? lesson + " · " : "") + document.title, 300), text: clean(copy.textContent, 24000) || undefined};
  if (!screen.text || ID.test(screen.title + "\n" + screen.text)) return;
  try { sessionStorage.setItem("ask-last-screen", JSON.stringify({at: Date.now(), screen})); } catch {}
}
for (const a of document.querySelectorAll<HTMLAnchorElement>('a[href="/ask"]')) a.addEventListener("click", keep);
})();
