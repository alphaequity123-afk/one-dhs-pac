import { publicScreenPath, publicScreenText } from "./screen-policy";

/**
 * Ask Live (owner decision 2026-11-27): Ask sees the screen the person is on. Rather than capturing pixels, the page
 * tells Ask what it shows: the address, the title, the passage in the middle of the screen and the main text.
 * Only the site's own content is read; form fields, buttons, closed sections and the Ask panel are left out.
 * A link to Ask can carry the public view across one navigation in this tab.
 */
export type ScreenContext = { path: string; title: string; focus?: string; text?: string };

const clean = (value: string | null | undefined, max: number) => (value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const EXCLUDED = [
  "[data-private]", ".pac-folio-card", ".pac-draft-panel", ".decision-note", ".work-lens",
  ".personal-welcome", ".my-places", "#my-places", ".save-place", ".planner-plan",
  "#dsd-ask-panel", "[data-ask-panel]", ".ask-panel",
  "input", "textarea", "select", "button", "output", "[contenteditable]", "pre", "script", "style",
  "noscript", "[hidden]", "[aria-hidden='true']", "nav", ".rise-side",
].join(", ");

function excluded(node: Element) {
  if (node.closest(EXCLUDED)) return true;
  const closed = node.closest("details:not([open])");
  return !!closed && !closed.querySelector("summary")?.contains(node);
}

/** The page's own content, without the Ask panel, the site menus, form fields, buttons or hidden parts. */
function readable(root: Element): string {
  if (excluded(root)) return "";
  const copy = root.cloneNode(true) as Element;
  copy.querySelectorAll(EXCLUDED).forEach(node => node.remove());
  // A closed section shows only its heading on screen, so only the heading is read.
  copy.querySelectorAll("details:not([open])").forEach(node => node.replaceChildren(node.querySelector("summary") ?? ""));
  // A copy has no layout, so breaks between blocks are added by hand; otherwise words from separate lines run together.
  copy.querySelectorAll("p, li, h1, h2, h3, h4, h5, h6, div, section, article, figure, figcaption, summary, td, th, br, dt, dd, a").forEach(node => node.after(" "));
  return copy.textContent ?? "";
}

function mainArea(): Element | null {
  return document.querySelector("main#main") ?? document.querySelector("main");
}

/** The block nearest the middle of the screen: a course block, a section or a passage. */
function inView(main: Element): Element | undefined {
  const middle = window.innerHeight / 2;
  const blocks = Array.from(main.querySelectorAll(".rise-b, .rise-band, section, article, figure, p, li, h2, h3"))
    .filter(element => !excluded(element));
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
  return best;
}

function passage(main: Element, best: Element | undefined): string {
  if (!best || !main.contains(best) || excluded(best)) return "";
  // A course block is the natural unit. Otherwise use the enclosing section when it is short, or the passage
  // itself with the heading above it when the section is the whole page.
  const block = best.closest(".rise-b, .rise-band");
  if (block) return clean(readable(block), 1500);
  const section = best.closest("section, article");
  if (section) {
    const text = clean(readable(section), 1600);
    if (text.length < 1500) return text;
  }
  const heading = headingBefore(best, main);
  return clean((heading ? heading + ": " : "") + readable(best), 1500);
}

/** The nearest heading above an element, within the main area. */
function headingBefore(element: Element, main: Element): string {
  const headings = Array.from(main.querySelectorAll("h1, h2, h3, h4"));
  let found = "";
  for (const heading of headings) {
    if (heading !== element && !(heading.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING)) break;
    found = readable(heading).trim() || found;
  }
  return clean(found, 200);
}

// Keep no passage text. Recheck the live node and its ancestors if the panel covers the page.
let remembered: { path: string; node: Element } | undefined;
/** Only the header's Ask panel covers the page; an Ask form built into a page leaves the page in view. */
function askPanelOpen() {
  const panel = document.getElementById("dsd-ask-panel");
  return !!panel && !panel.hidden && panel.offsetHeight > 0;
}
function remember() {
  if (askPanelOpen()) return;
  remembered = undefined;
  const path = window.location.pathname;
  if (!publicScreenPath(path)) return;
  const main = mainArea();
  if (!main || excluded(main)) return;
  const node = inView(main);
  if (node) remembered = { path, node };
}

// A direct link to Ask can carry a single public screen across the navigation in this tab.
const LAST_SCREEN = "ask-last-screen";
const TRANSFER_MS = 60_000;
export const onAskPage = (path: string) => /^\/(ask|embedded-tools\/ask)(\/|$)/.test(path);
function discardTransfer() {
  try { window.sessionStorage.removeItem(LAST_SCREEN); } catch { /* storage is optional */ }
}
export function keepForAskPage() {
  discardTransfer();
  const screen = currentScreen();
  if (!screen) return;
  try { window.sessionStorage.setItem(LAST_SCREEN, JSON.stringify({ version: 2, at: Date.now(), screen })); } catch { /* storage is optional */ }
}

if (typeof window !== "undefined") {
  if (!onAskPage(window.location.pathname)) discardTransfer();
  let timer: number | undefined;
  const soon = () => { window.clearTimeout(timer); timer = window.setTimeout(remember, 250); };
  window.addEventListener("scroll", soon, { passive: true });
  window.addEventListener("resize", soon, { passive: true });
  // Pressing Ask (or anything else) records the view before the panel opens or the Ask page loads.
  window.addEventListener("pointerdown", remember, { capture: true, passive: true });
  window.addEventListener("keydown", event => { if (event.key === "Enter" || event.key === " ") remember(); }, { capture: true });
  window.addEventListener("click", event => {
    const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target === "_blank") return;
    if (link.origin === window.location.origin && onAskPage(link.pathname) && !link.search && !link.closest("[data-private], .pac-folio-card")) keepForAskPage();
    else discardTransfer();
  }, { capture: true });
  window.addEventListener("pagehide", () => { remembered = undefined; });
  window.addEventListener("load", remember);
}

function currentScreen(): ScreenContext | undefined {
  const path = window.location.pathname;
  // Search results may repeat the person's query in a heading.
  if (!publicScreenPath(path) || new URLSearchParams(window.location.search).has("q")) { remembered = undefined; return undefined; }
  const main = mainArea();
  if (!main || excluded(main)) { remembered = undefined; return undefined; }
  const node = askPanelOpen() ? (remembered?.path === path ? remembered.node : undefined) : inView(main);
  const focus = passage(main, node) || undefined;
  const text = clean(readable(main), 24000) || undefined;
  const title = document.querySelector("title")?.closest("[data-private]") ? "" : clean(document.title, 300);
  return publicScreenText(title, focus, text) ? { path, title, focus, text } : undefined;
}

export function captureScreen(): ScreenContext | undefined {
  if (typeof document === "undefined") return undefined;
  // Consume the handoff once, even if invalid. Earlier versions could contain draft text.
  if (onAskPage(window.location.pathname)) {
    remembered = undefined;
    try {
      const raw = window.sessionStorage.getItem(LAST_SCREEN);
      window.sessionStorage.removeItem(LAST_SCREEN);
      const main = mainArea();
      if (!raw || window.location.search || (main && excluded(main))) return undefined;
      const kept = JSON.parse(raw);
      if (kept?.version !== 2 || !Number.isFinite(kept.at) || kept.at > Date.now() || Date.now() - kept.at > TRANSFER_MS) return undefined;
      const { path, title, focus, text } = kept.screen;
      if (publicScreenPath(path) && typeof title === "string" && publicScreenText(title, focus, text)
          && title.length <= 300 && (focus?.length ?? 0) <= 1500 && (text?.length ?? 0) <= 24000)
        return { path, title, focus, text };
    } catch { /* storage is optional */ }
    return undefined;
  }
  discardTransfer();
  return currentScreen();
}
