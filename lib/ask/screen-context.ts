/**
 * Ask Live (owner decision 2026-11-27): Ask sees the screen the person is on. Rather than capturing pixels, the page
 * tells Ask what it shows: the address, the title, the passage in the middle of the screen and the main text.
 * Only the site's own content is read; form fields, buttons, closed sections and the Ask panel are left out.
 * Nothing here is stored beyond the open page, and nothing is sent until the person asks a question.
 */
import { PRIVATE_SCREEN, publicScreenPath, publicScreenText } from "./screen-policy";

export type ScreenContext = { path: string; title: string; focus?: string; text?: string };

const clean = (value: string | null | undefined, max: number) => (value ?? "").replace(/\s+/g, " ").trim().slice(0, max).replace(/[\uD800-\uDBFF]$/, "");
const ASK_PANEL = `#dsd-ask-panel, [data-ask-panel], .ask-panel, [data-ask-private], ${PRIVATE_SCREEN}`;
const OMIT = `input, textarea, select, button, [contenteditable], script, style, noscript, iframe, [hidden], [inert], [aria-hidden='true'], nav, .rise-side, ${ASK_PANEL}`;
const BLOCKED = `${OMIT}, details:not([open])`;

/** The page's own content, without the Ask panel, the site menus, form fields, buttons or hidden parts. */
function readable(root: Element): string {
  const copy = root.cloneNode(true) as Element;
  copy.querySelectorAll(OMIT).forEach(node => node.remove());
  // A closed section shows only its heading on screen, so only the heading is read.
  copy.querySelectorAll("details:not([open])").forEach(node => { node.textContent = node.querySelector("summary")?.textContent ?? ""; });
  // A copy has no layout, so breaks between blocks are added by hand; otherwise words from separate lines run together.
  copy.querySelectorAll("p, li, h1, h2, h3, h4, h5, h6, div, section, article, figure, figcaption, summary, td, th, br, dt, dd, a").forEach(node => node.after(" "));
  return copy.textContent ?? "";
}

function mainArea(): Element | null {
  if (!publicScreenPath(window.location.pathname, window.location.search) || !publicScreenText(document.title)) return null;
  const main = document.querySelector("main#main") ?? document.querySelector("main");
  return main && !main.closest(BLOCKED) && !main.querySelector("[data-ask-search-results]") ? main : null;
}

// The dashboard marks the current public result. Read those regions again on each
// question, even if the URL is unchanged or Ask is covering the page. A hidden
// or empty result must never fall back to unrelated cards or an earlier county.
function selectedEvidence(main: Element): string | undefined {
  const regions = main.querySelectorAll("[data-ask-evidence]");
  if (!regions.length) return undefined;
  const parts: string[] = [];
  for (const region of regions) {
    if (region.closest(BLOCKED) || region.checkVisibility?.({ visibilityProperty: true }) === false) continue;
    const label = region.getAttribute("data-ask-evidence");
    if (label) parts.push(label);
    parts.push(readable(region));
  }
  const text = parts.join(" ");
  return publicScreenText(text) ? clean(text, 24000) : "";
}

/** The block nearest the middle of the screen: a course block, a section or a passage. */
function inView(main: Element): string {
  const middle = window.innerHeight / 2;
  const blocks = Array.from(main.querySelectorAll(".rise-b, .rise-band, section, article, figure, p, li, h2, h3"))
    .filter(element => !element.closest(BLOCKED));
  let best: Element | undefined;
  let bestDistance = Infinity;
  let bestHeight = Infinity;
  for (const block of blocks) {
    const box = block.getBoundingClientRect();
    if (box.height < 12 || box.bottom < 0 || box.top > window.innerHeight) continue;
    const distance = box.top <= middle && box.bottom >= middle ? 0 : Math.min(Math.abs(box.top - middle), Math.abs(box.bottom - middle));
    // Among blocks at the same distance, the smallest is the passage itself rather than a container around it.
    if (distance < bestDistance || (distance === bestDistance && box.height < bestHeight)) { best = block; bestDistance = distance; bestHeight = box.height; }
  }
  if (!best) return "";
  // A course block is the natural unit. Otherwise use the enclosing section when it is short, or the passage
  // itself with the heading above it when the section is the whole page.
  const block = best.closest(".rise-b, .rise-band");
  if (block) return clean(readable(block), 1500);
  const section = best.closest("section, article");
  if (section && clean(readable(section), 1600).length < 1500) return clean(readable(section), 1500);
  const heading = headingBefore(best, main);
  return clean((heading ? heading + ": " : "") + readable(best), 1500);
}

/** The nearest heading above an element, within the main area. */
function headingBefore(element: Element, main: Element): string {
  const headings = Array.from(main.querySelectorAll("h1, h2, h3, h4"));
  let found = "";
  for (const heading of headings) {
    if (heading === element || heading.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING) found = heading.closest(BLOCKED) ? found : readable(heading);
    else break;
  }
  return clean(found, 200);
}

/* The Ask panel covers the page while it is open, so the passage the person was reading is remembered
   as they scroll and just before they open Ask. Kept in this page only. */
let remembered: { path: string; focus: string } | undefined;
/** Only the header's Ask panel covers the page; an Ask form built into a page leaves the page in view. */
function askPanelOpen() {
  const panel = document.getElementById("dsd-ask-panel");
  return !!panel && !panel.hidden && panel.offsetHeight > 0;
}
function remember() {
  if (onAskPage(window.location.pathname) || askPanelOpen()) return;
  remembered = undefined;
  const main = mainArea();
  if (!main) { forgetScreen(); return; }
  if (main.querySelector("[data-ask-evidence]")) return;
  const focus = inView(main);
  if (focus) remembered = { path: window.location.pathname, focus };
}

/* Where Ask is its own page, the person leaves the page they were reading to ask about it. The page they leave
   for Ask is kept in this browser tab only (session storage, gone when the tab closes) and read on the Ask page. */
const LAST_SCREEN = "ask-last-screen";
const LAST_SCREEN_MINUTES = 20;
const onAskPage = (path: string) => /^\/(ask|embedded-tools\/ask)(\/|$)/.test(path);
function forgetScreen() {
  remembered = undefined;
  try { window.sessionStorage.removeItem(LAST_SCREEN); } catch { /* storage is optional */ }
}
/** A previous handoff belongs only to the visit to Ask immediately following it. */
export function clearPreviousScreen() {
  if (!onAskPage(window.location.pathname)) forgetScreen();
}
export function keepForAskPage() {
  if (onAskPage(window.location.pathname)) return;
  try {
    window.sessionStorage.removeItem(LAST_SCREEN);
    const screen = currentScreen();
    if (screen) window.sessionStorage.setItem(LAST_SCREEN, JSON.stringify({ at: Date.now(), screen }));
  } catch { /* storage is optional */ }
}
function leadsToAsk(target: EventTarget | null) {
  const link = target instanceof Element ? target.closest("a[href]") : null;
  if (!link) return false;
  try { return onAskPage(new URL(link.getAttribute("href")!, window.location.href).pathname); } catch { return false; }
}

if (typeof window !== "undefined") {
  let timer: number | undefined;
  const soon = () => { window.clearTimeout(timer); timer = window.setTimeout(remember, 250); };
  window.addEventListener("scroll", soon, { passive: true });
  window.addEventListener("resize", soon, { passive: true });
  // Pressing Ask (or anything else) records the view before the panel opens or the Ask page loads.
  window.addEventListener("pointerdown", event => { remember(); if (leadsToAsk(event.target)) keepForAskPage(); }, { capture: true, passive: true });
  // Keyboard and assistive technology can activate a link without a pointer event.
  window.addEventListener("click", event => { if (leadsToAsk(event.target)) keepForAskPage(); }, { capture: true });
  window.addEventListener("keydown", event => { if (event.key === "Enter" || event.key === " ") { remember(); if (leadsToAsk(event.target)) keepForAskPage(); } }, { capture: true });
  window.addEventListener("load", remember);
  window.addEventListener("pageshow", clearPreviousScreen);
}

function currentScreen(): ScreenContext | undefined {
  const path = window.location.pathname;
  if (onAskPage(path)) return undefined;
  const main = mainArea();
  if (!main) return undefined;
  const selected = selectedEvidence(main);
  const text = selected ?? clean(readable(main), 24000);
  if (!text) return undefined;
  const live = selected ? clean(selected, 1500) : askPanelOpen() ? "" : inView(main);
  const focus = live || (remembered?.path === path ? remembered.focus : "");
  const screen = {
    path: path.slice(0, 300),
    title: clean(document.title, 300),
    focus: focus || undefined,
    text,
  };
  return publicScreenText(screen.title, screen.focus, screen.text) ? screen : undefined;
}

export function captureScreen(): ScreenContext | undefined {
  if (typeof document === "undefined") return undefined;
  // On the Ask page, the screen is the page the person just came from, if they came within the last few minutes.
  if (onAskPage(window.location.pathname)) {
    try {
      const kept = JSON.parse(window.sessionStorage.getItem(LAST_SCREEN) ?? "null") as { at: number; screen: ScreenContext } | null;
      if (kept && kept.at <= Date.now() && Date.now() - kept.at < LAST_SCREEN_MINUTES * 60_000 && publicScreenPath(kept.screen?.path)) {
        const { path, title, focus, text } = kept.screen;
        if (typeof title === "string" && publicScreenText(title, focus, text) && (focus?.trim() || text?.trim())) {
          return { path, title: clean(title, 300), focus: clean(focus, 1500) || undefined, text: clean(text, 24000) || undefined };
        }
      }
    } catch { /* storage is optional */ }
    forgetScreen();
    return undefined;
  }
  const screen = currentScreen();
  if (!screen) forgetScreen();
  return screen;
}
