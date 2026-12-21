import { createRequire } from "node:module";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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
