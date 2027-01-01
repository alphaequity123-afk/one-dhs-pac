import { findExample, guideHref, prompts, toolkitHome } from "@/lib/equity-toolkit/decision-guide";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { SLIDE_COURSES } from "@/lib/courses/slides";
import { currentUnit } from "@/lib/unit";

// The owner's DHS Equity Analysis Toolkit player (course, cultural briefs and the six-step analysis tool) replaced the
// earlier interactive toolkit here on 2026-12-20. It is imported as written by scripts/toolkit/import-player.mjs and
// served as a complete document on each origin, without an iframe or an external runtime. The earlier toolkit was removed
// at the owner's direction; the companion pages under this address are unchanged.
export const dynamic = "force-dynamic";

const PRIVATE_BADGE = /<span class="private">[\s\S]*?<\/span>/;
const NAV_END = '<a id="tool-tab" href="#analysis-1">Analysis tool</a></nav>';

/**
 * Ask on the player (owner, 2026-12-21: Ask is on every page and reads the page the person is on). Ask is added to
 * the player's own navigation when it is served, so the imported player files stay as the owner wrote them. Pressing
 * it keeps what the player is showing for the Ask page, the way the program's other pages do
 * (lib/ask/screen-context.ts): this tab only, read for 20 minutes, without buttons, fields or anything typed. The
 * analysis tool's own steps are a person's work, so they are never kept, as on the program's other work pages.
 */
const ASK_HANDOFF = `<script>(()=>{"use strict";
const ID=/\\b\\d{3}-\\d{2}-\\d{4}\\b|\\b(?:\\+?1[ .-]?)?\\(?\\d{3}\\)?[ .-]\\d{3}[ .-]\\d{4}\\b|[\\w.+-]+@[\\w-]+\\.[\\w.]+/;
const clean=(t,m)=>(t||"").replace(/\\s+/g," ").trim().slice(0,m);
function clearScreen(){try{sessionStorage.removeItem("ask-last-screen")}catch{}}
addEventListener("pageshow",clearScreen);
function keep(){clearScreen();if(/^#analysis/.test(location.hash))return;const view=document.getElementById("view");if(!view||view.closest("[data-private],[data-ask-private],[hidden],[inert],[aria-hidden='true']"))return;
const copy=view.cloneNode(true);copy.querySelectorAll("input,textarea,select,button,script,style,audio,video,[hidden],[aria-hidden='true'],dialog,[data-private],[data-ask-private],[contenteditable],[inert],iframe").forEach(n=>n.remove());
copy.querySelectorAll("details:not([open]) > :not(summary)").forEach(n=>n.remove());
copy.querySelectorAll("p,li,h1,h2,h3,h4,h5,h6,div,section,article,figure,figcaption,summary,td,th,br,dt,dd,a").forEach(n=>n.after(" "));
const heading=clean(copy.querySelector("h1,h2")?.textContent,200);
const screen={path:location.pathname.slice(0,300),title:clean(heading&&!document.title.includes(heading)?heading+" · "+document.title:document.title,300),text:clean(copy.textContent,24000)||undefined};
if(!screen.text||ID.test(screen.title+"\\n"+screen.text))return;
try{sessionStorage.setItem("ask-last-screen",JSON.stringify({at:Date.now(),screen}))}catch{}}
const toAsk=t=>{const a=t instanceof Element?t.closest("a[href]"):null;if(!a)return false;try{return /^\\/ask(\\/|$)/.test(new URL(a.getAttribute("href"),location.href).pathname)}catch{return false}};
addEventListener("pointerdown",e=>{if(toAsk(e.target))keep()},{capture:true,passive:true});
addEventListener("click",e=>{if(toAsk(e.target))keep()},{capture:true});
addEventListener("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&toAsk(e.target))keep()},{capture:true});})();</script>`;

/**
 * "Find your starting point" (docs/MAPPING.md): a link from the player to Start from a decision on Your work, added
 * the same way as Ask. A starting point there opens the analysis tool with ?track=full or ?track=scan; the few lines
 * below set the player's own saved worksheet type before the player starts, so it opens in that mode. The person can
 * still switch it. Only the two known values are accepted, and nothing from the address is written into the page.
 */
const START_LINK = '<a href="/learn/equity-toolkit/resources">Toolkit examples</a>';
const TRACKS = new Set(["full", "scan"]);
const PLAYER_SCRIPT = '<script src="/equity-toolkit-player/app.js"></script>';
/**
 * One DSD: the course as it was made in Articulate Rise 360 (owner, 2026-12-22: the same course, the look and
 * everything, beside the analysis tool). The page keeps the player and its analysis tool and cultural briefs, and adds
 * the Rise copy of the course (course-data-rise.js, written from data/courses/equity-analysis-toolkit-rise.json), the
 * script that draws it (rise.js) and its look (rise.css), with the DHS header the Rise course has: the logo in a white
 * box, then One DSD and the division's name, on navy with a gold line. One DHS is served exactly as before.
 */
const HEADER = /<header class="top">[\s\S]*?<\/header>/;
const ADDITIONS_CSS = '<link rel="stylesheet" href="/equity-toolkit-additions/additions.css">';
const riseHeader = (nav: string, back: string) => `<header class="top dhs-header"><div class="dhs-header__row">
<p class="dhs-header__id"><img class="dhs-header__logo" src="/equity-toolkit-player/logo-3x.webp" width="340" height="72" alt="Minnesota Department of Human Services"><span class="dhs-header__name"><strong>One DSD</strong> Disability Services Division</span></p>
${nav}
${back}
</div></header>`;
const RISE_SCRIPTS = '<script src="/equity-toolkit-player/course-data-rise.js"></script><script src="/equity-toolkit-player/rise.js"></script>';

/**
 * The course is the narrated slide course (owner, 2026-12-22; lib/courses/slides.ts). The analysis tool and the
 * cultural briefs stay on this page; its course addresses (no step, #overview, #lesson-6) open the slides instead.
 */
const COURSE = SLIDE_COURSES.toolkit.path;
const COURSE_TAB = '<a id="course-tab" href="#overview">Course</a>';
const TO_COURSE = `<script>(()=>{"use strict";
if(!location.hash && !location.search){location.replace("${toolkitHome}");return}
const lesson=()=>/^(#overview|#lesson-\\d+)?$/.test(location.hash),open=()=>location.replace("${COURSE}"+(location.hash==="#overview"?"":location.hash));
if(lesson()){document.documentElement.hidden=true;open()}
addEventListener("hashchange",e=>{if(lesson()){e.stopImmediatePropagation();open()}});})();</script>`;

const trackScript = (track: "full" | "scan") => `<script>try{const k="dhs-toolkit-player-v1",s=JSON.parse(localStorage.getItem(k)||"{}");s.mode="${track}";localStorage.setItem(k,JSON.stringify(s))}catch{}</script>`;

export function GET(): Promise<Response>;
export function GET(request: Request): Promise<Response>;
export async function GET(request?: Request) {
  const unit = currentUnit();
  const asked = request ? new URL(request.url).searchParams.get("track") : null;
  const track = asked && TRACKS.has(asked) ? asked as "full" | "scan" : null;
  const template = await readFile(join(process.cwd(), "public/equity-toolkit-player/index.html"), "utf8");
  const rise = unit.id === "dsd";
  const example = request && findExample(new URL(request.url).searchParams.get("example"));
  const detail = example ? JSON.stringify({ ...example, href: guideHref(example.id), prompts: prompts(example) }).replaceAll("<","\\u003c") : "";
  const caseData = example ? '<script id="kit-example" type="application/json">'+detail+'</script>' : "";
  const cue = '<script defer src="/equity-toolkit-additions/decision-example.js"></script>';
  let html = template
    .replace(PRIVATE_BADGE, `<a class="private" href="/learn" aria-label="Back to ${unit.short} Learn">${unit.short} · Learn</a>`)
    .replace('<meta name="robots" content="noindex,nofollow">', "")
    .replace(NAV_END, NAV_END.replace("</nav>", `<a href="/ask">Ask</a>${START_LINK}</nav>`))
    .replace(COURSE_TAB, COURSE_TAB.replace("#overview", COURSE))
    .replace(PLAYER_SCRIPT, TO_COURSE + caseData + cue + (track && !example ? trackScript(track) : "") + (rise ? RISE_SCRIPTS : "") + PLAYER_SCRIPT)
    .replace("</main>", '<aside style="max-width:70ch;margin:2rem auto;padding:1rem" aria-label="Apply the analysis"><details><summary>Try an example from disability services</summary><p>A program shortens the time to approval. People still wait for a worker. Compare the date of the request, the decision and the first visit. Keep people without a start date in view. Ask what support they wanted, then decide whose agreement is needed to change the handoff.</p><a href="/olmstead?case=wait#decision">Check how the state measures access</a></details></aside></main>')
    .replace("</body>", `${ASK_HANDOFF}</body>`);
  if (rise) {
    const header = html.match(HEADER)?.[0] ?? "";
    const nav = header.match(/<nav [\s\S]*?<\/nav>/)?.[0] ?? "";
    const back = header.match(/<a class="private"[\s\S]*?<\/a>/)?.[0] ?? "";
    html = html
      .replace('<html lang="en">', '<html lang="en" class="rise">')
      .replace(ADDITIONS_CSS, `${ADDITIONS_CSS}<link rel="stylesheet" href="/equity-toolkit-player/rise.css">`)
      .replace(HEADER, riseHeader(nav, back));
  }
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-cache",
      "Referrer-Policy": "no-referrer",
      // The player attaches its controls with inline handlers, so scripts on this page may run inline.
      "Content-Security-Policy": "default-src 'self'; script-src 'self' 'unsafe-inline'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'",
    },
  });
}
