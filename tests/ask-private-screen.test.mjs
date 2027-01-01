import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as toolkit } from "../app/learn/equity-toolkit/route";
vi.mock("server-only", () => ({}));

// Ported from the December 2026 private-work change and adapted to the 2027 screen reader:
// whatever Ask reads from the page never includes a name, a journal or anything marked private.
// Use the HTML parser bundled with Next; supply layout and the few browser-only methods it omits.
const { parse, HTMLElement } = createRequire(import.meta.url)("next/dist/compiled/node-html-parser");
Object.assign(HTMLElement.prototype, {
  cloneNode() { return this.clone(); },
  contains(node) { return !!node && (this === node || this.contains(node.parentNode)); },
  after(text) { this.insertAdjacentHTML("afterend", text); },
  compareDocumentPosition() { return 4; }, // The fixture's headings all precede the visible passage.
  getBoundingClientRect() {
    const top = Number(this.getAttribute("data-top") ?? 0);
    return { top, bottom: top + 30, height: 30 };
  },
});

const cache = new Map();
const key = "ask-last-screen";
let screen, main, events, panel;
beforeEach(async () => {
  vi.resetModules();
  cache.clear();
  panel = { hidden: true, offsetHeight: 40 };
  events = {};
  main = parse(`<main id="main">
    <h1>Public heading <span data-private>Secret in heading</span></h1>
    <div class="personal-welcome"><section><h2>Good to see you, Secret Name.</h2><a href="/learn">Secret place</a></section></div>
    <section data-private><h2>Secret journal</h2><p data-top="395">Secret entry</p></section>
    <textarea>Secret input</textarea><div data-ask-panel><p>Secret question</p></div>
    <p id="passage" data-top="370">Public example <span data-private>Secret inside</span></p>
  </main>`).querySelector("main");
  vi.stubGlobal("window", {
    innerHeight: 800, location: { pathname: "/learn", search: "", origin: "https://example.test", href: "https://example.test/learn" },
    sessionStorage: { getItem: k => cache.get(k) ?? null, setItem: (k, v) => cache.set(k, v), removeItem: k => cache.delete(k) },
    addEventListener: (name, fn) => { events[name] = fn; },
  });
  vi.stubGlobal("document", {
    title: "Learn", getElementById: () => panel,
    querySelector: selector => selector.startsWith("main") ? main : null,
  });
  vi.stubGlobal("Node", class { static DOCUMENT_POSITION_FOLLOWING = 4; });
  vi.stubGlobal("Element", HTMLElement);
  screen = await import("../lib/ask/screen-context.ts");
});
afterEach(() => vi.unstubAllGlobals());

describe("Ask never reads personal content from the page", () => {
  it("drops the whole Library result, including labels, titles, focus and older screens", () => {
    for (const [pathname, search] of [
      ["/library", "?q=Secret"], ["/library/", "?scope=all&%71=Secret"],
      ["/search", "?q=Secret"], ["/resources", "?query=Secret"],
      ["/collections/a", "?term=Secret"], ["/%6Cibrary", "?Q=Secret"],
    ]) {
      Object.assign(window.location, { pathname, search });
      main = parse('<main><label>Secret label</label><h2>Secret heading</h2><p>Secret result</p></main>').querySelector("main");
      cache.set(key, "previous page");
      expect(screen.captureScreen()).toBeUndefined();
      expect(cache.has(key)).toBe(false);
      screen.keepForAskPage();
      expect(cache.has(key)).toBe(false);
    }
    window.location.search = "";
    window.location.pathname = "/library";
    document.title = "Search results for “Secret” — Library";
    expect(screen.captureScreen()).toBeUndefined();
    document.title = "Library";
    main = parse('<main><div data-ask-search-results><p>Secret</p></div></main>').querySelector("main");
    expect(screen.captureScreen()).toBeUndefined();
    main = parse('<main><h1>Browse collections</h1><input value="Secret"></main>').querySelector("main");
    window.location.search = "?collection=leadership&page=2";
    expect(screen.captureScreen()?.text).toBe("Browse collections");
    screen.keepForAskPage();
    window.location.pathname = "/ask";
    expect(screen.captureScreen()?.path).toBe("/library");
    cache.set(key, JSON.stringify({ at: Date.now(), screen: { path: "/library", title: "Library", text: "No Library resources matched “Secret”" } }));
    expect(screen.captureScreen()).toBeUndefined();
    expect(cache.has(key)).toBe(false);
  });

  it("invalidates the last Ask visit on a new page and preserves the current handoff on Ask", () => {
    screen.keepForAskPage();
    window.location.pathname = "/ask";
    events.pageshow();
    expect(screen.captureScreen()?.title).toBe("Learn");
    window.location.pathname = "/journal";
    screen.clearPreviousScreen();
    expect(cache.has(key)).toBe(false);
  });
  it("leaves out the welcome, the journal, private headings and private parts of a passage", () => {
    const page = screen.captureScreen();
    expect(page.focus).toContain("Public example");
    expect(page.text).toContain("Public heading");
    expect(JSON.stringify(page)).not.toContain("Secret");
  });

  it("reads nothing at all on the journal, the privacy settings or Ask", () => {
    for (const path of ["/journal", "/personal-settings", "/personal-settings/", "/JOURNAL", "/ask", "/journal%2F"]) {
      window.location.pathname = path;
      expect(screen.captureScreen()).toBeUndefined();
      screen.keepForAskPage();
      expect(cache.has(key)).toBe(false);
    }
  });

  it("carries only the public page to the Ask page, and ignores a handoff from a personal page", () => {
    screen.keepForAskPage();
    expect(cache.get(key)).toContain("Public example");
    expect(cache.get(key)).not.toContain("Secret");
    window.location.pathname = "/ask";
    expect(screen.captureScreen()?.path).toBe("/learn");
    cache.set(key, JSON.stringify({ at: Date.now(), screen: { path: "/journal", title: "Your journal", text: "Secret entry" } }));
    expect(screen.captureScreen()).toBeUndefined();
  });

  it("rechecks the passage while the Ask panel covers the page", () => {
    events.pointerdown({ target: null });
    panel.hidden = false;
    expect(screen.captureScreen().focus).toContain("Public example");
    expect(JSON.stringify(screen.captureScreen())).not.toContain("Secret");
  });
});

describe("Ask reads the selected public dashboard results", () => {
  function dashboard(markup) {
    window.location.pathname = "/work/equity-data";
    document.title = "Data and dashboards";
    main = parse(`<main id="main"><p>Unrelated directory entry</p>${markup}</main>`).querySelector("main");
  }

  it("replaces the first county and group on a second turn and carries only the current comparison to Ask", () => {
    dashboard('<section data-ask-evidence="Clay County">Older adults</section>');
    screen.keepForAskPage();
    expect(screen.captureScreen()?.focus).toBe("Clay County Older adults");
    panel.hidden = false;
    dashboard(`<section hidden data-ask-evidence="Clay County">Older adults</section>
      <section data-ask-evidence="Hennepin County">Developmental disabilities</section>
      <table data-ask-evidence="FY 2024"><tr><td>County share</td><td>Example</td></tr></table>`);
    screen.keepForAskPage();
    window.location.pathname = "/ask";
    expect(screen.captureScreen()).toEqual({
      path: "/work/equity-data", title: "Data and dashboards",
      text: "Hennepin County Developmental disabilities FY 2024 County share Example",
      focus: "Hennepin County Developmental disabilities FY 2024 County share Example",
    });
    expect(cache.get(key)).not.toMatch(/Clay|Older adults|Unrelated/);
  });

  it("excludes private and hidden ancestors, closed panels, personal calculations, controls and embedded documents", () => {
    dashboard(`<section data-ask-evidence>Public finding
      <input value="Secret"><select><option>Secret</option></select><textarea>Secret</textarea>
      <div contenteditable>Secret</div><div data-ask-private>Secret</div><iframe>Secret</iframe>
      <details><summary>Details</summary>Secret</details></section>
      <details><summary>More</summary><div data-ask-evidence="Secret">Secret</div></details>
      ${["data-private","data-ask-private","data-ask-panel","hidden",'aria-hidden="true"',"inert"].map(attr =>
        `<section ${attr}><p data-ask-evidence="Secret">Secret</p></section>`).join("")}`);
    expect(screen.captureScreen()?.text).toBe("Public finding Details");
    screen.keepForAskPage();
    expect(cache.get(key)).not.toContain("Secret");
  });

  it("clears the prior result when leaving an empty, hidden, private or identifying page", () => {
    for (const markup of ["", "<section hidden>Do not show</section>", "someone@example.org", "612-555-0142", "123-45-6789", null]) {
      dashboard("<p data-ask-evidence>Public finding</p>");
      screen.keepForAskPage();
      expect(cache.has(key)).toBe(true);
      if (markup === null) window.location.pathname = "/journal";
      else dashboard(`<section data-ask-evidence>${markup}</section>`);
      screen.keepForAskPage();
      expect(cache.has(key)).toBe(false);
      window.location.pathname = "/ask";
      expect(screen.captureScreen()).toBeUndefined();
    }
  });

  it("limits the current result and refuses an altered or expired handoff", () => {
    dashboard(`<p data-ask-evidence>${"a".repeat(25000)}</p>`);
    expect(screen.captureScreen().focus).toHaveLength(1500);
    expect(screen.captureScreen().text).toHaveLength(24000);
    window.location.pathname = "/ask";
    for (const [at, text] of [[Date.now(), "someone@example.org"], [Date.now() - 21 * 60000, "Older page"]]) {
      cache.set(key, JSON.stringify({ at, screen: { path: "/work/equity-data", title: "Dashboard", text } }));
      expect(screen.captureScreen()).toBeUndefined();
    }
  });
});

// Run the actual, self-contained handoff handlers from each non-React reader.
describe("Standalone readers discard stale context before deciding what is safe to share", () => {
  it.each(["compact", "slide", "toolkit"])("%s clears prior content on a skipped handoff", async kind => {
    let source;
    if (kind === "toolkit") {
      const html = await (await toolkit()).text();
      source = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(m => m[1].includes("ask-last-screen"))?.[1];
    } else {
      const file = kind === "slide" ? "public/slide-courses/shell.js" : "public/essentials/app.js";
      const script = readFileSync(file, "utf8");
      const at = script.indexOf("ask-last-screen");
      source = script.slice(script.lastIndexOf("(() => {", at), script.indexOf("})();", at) + 5);
    }
    expect(source).toContain("ask-last-screen");
    const actions = {};
    const addEventListener = (name, fn) => { actions[name] = fn; };
    const link = parse('<a href="/ask">Ask</a>').querySelector("a");
    link.addEventListener = addEventListener;
    const location = new URL("https://example.test/learn");
    const context = {
      location, URL, URLSearchParams, Element: HTMLElement, addEventListener,
      sessionStorage: window.sessionStorage,
      window: { addEventListener, PLAYER: { cur: () => ({}), S: {} }, COURSE: { lessons: [] } },
      document: {
        body: { dataset: { page: "title" } }, title: "Public lesson",
        querySelector: () => main, getElementById: () => main,
        querySelectorAll: selector => selector.includes("/ask") ? [link] : [],
      },
      MutationObserver: class { observe() {} },
    };
    runInNewContext(source, context);
    const open = () => actions.click({ target: link });
    main = parse('<main><h1>Lesson <span data-private>Secret</span></h1><p>Public text</p><div contenteditable>Secret</div></main>').querySelector("main");
    open();
    expect(cache.get(key)).toContain("Public text");
    expect(cache.get(key)).not.toContain("Secret");
    for (const html of ["<main>info@example.test</main>", "<main hidden>Secret</main>", "<main></main>", ""]) {
      cache.set(key, "previous page");
      main = parse(html).querySelector("main");
      open();
      expect(cache.has(key)).toBe(false);
    }
    main = parse("<main>Secret</main>").querySelector("main");
    if (kind === "toolkit") location.hash = "#analysis-1";
    else if (kind === "compact") location.search = "?q=Secret";
    else main.setAttribute("data-private", "");
    cache.set(key, "previous page");
    open();
    expect(cache.has(key)).toBe(false);
  });
});
