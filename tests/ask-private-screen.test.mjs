import { createRequire } from "node:module";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Use the HTML parser already bundled with this version of Next. Supply layout and the
// few browser-only methods it omits so the actual selectors run against nested markup.
const { parse, HTMLElement } = createRequire(import.meta.url)("next/dist/compiled/node-html-parser");
Object.assign(HTMLElement.prototype, {
  cloneNode() { return this.clone(); },
  contains(node) { return !!node && (this === node || this.contains(node.parentNode)); },
  after(text) { this.insertAdjacentHTML("afterend", text); },
  replaceChildren(node) { this.set_content(node.toString()); },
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
    <section data-private><h2>Secret name</h2><p data-top="395">Secret greeting</p></section>
    <div class="pac-folio-card"><article class="rise-b"><p data-top="395">Secret note</p></article></div>
    <div class="my-places">Secret saved place</div>
    <div class="decision-note">Secret working draft</div>
    <textarea>Secret input</textarea><div data-ask-panel><p>Secret question</p></div>
    <details><summary>More reading</summary>Secret closed text</details>
    <p id="passage" data-top="370">Public example <span data-private>Secret inside</span></p>
  </main>`).querySelector("main");
  vi.stubGlobal("window", {
    innerHeight: 800, location: { pathname: "/learn", search: "", origin: "https://example.test" },
    sessionStorage: { getItem: k => cache.get(k), setItem: (k,v) => cache.set(k,v), removeItem: k => cache.delete(k) },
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

describe("Ask screen privacy", () => {
  it("filters private headings, nested focus, the page, and the one-time transfer", () => {
    const page = screen.captureScreen();
    expect(page.focus).toContain("Public heading");
    expect(page.focus).toContain("Public example");
    expect(page.text).toContain("More reading");
    expect(JSON.stringify(page)).not.toContain("Secret");
    screen.keepForAskPage();
    expect(cache.get(key)).not.toContain("Secret");
    window.location.pathname = "/ask";
    expect(screen.captureScreen()).toEqual(page);
    expect(screen.captureScreen()).toBeUndefined();
  });

  it("rechecks the remembered node and never revives text hidden while the panel is open", () => {
    events.pointerdown();
    panel.hidden = false;
    expect(screen.captureScreen().focus).toContain("Public example");
    main.querySelector("#passage").setAttribute("data-private", "");
    expect(JSON.stringify(screen.captureScreen())).not.toContain("Public example");
    main.setAttribute("data-private", "");
    expect(screen.captureScreen()).toBeUndefined();
  });

  it("drops a prior handoff on private roots and private pages", () => {
    screen.keepForAskPage();
    main.setAttribute("class", "pac-folio-card");
    screen.keepForAskPage();
    expect(cache.has(key)).toBe(false);
    main.removeAttribute("class");
    for (const path of ["/work-packets", "/practice-tracks", "/practice-tracks/"]) {
      window.location.pathname = path;
      expect(screen.captureScreen()).toBeUndefined();
      screen.keepForAskPage();
      expect(cache.has(key)).toBe(false);
    }
  });

  it("supports a direct same-site Ask link without carrying search terms or attaching to explicit drafts", () => {
    const link = parse('<nav><a href="/ask">Ask</a></nav>').querySelector("a");
    Object.assign(link, { origin: window.location.origin, pathname: "/ask", search: "" });
    events.click({ target: link });
    expect(cache.get(key)).toContain("Public example");
    window.location.pathname = "/ask";
    window.location.search = "?draft=MyQuestion";
    expect(screen.captureScreen()).toBeUndefined();
    expect(cache.has(key)).toBe(false);
    window.location.pathname = "/library";
    window.location.search = "?q=private";
    events.click({ target: link });
    expect(cache.has(key)).toBe(false);
  });

  it("discards earlier releases, expired entries, private paths and malformed payloads", () => {
    window.location.pathname = "/ask";
    const old = { at: Date.now(), screen: { path: "/learn", title: "Learn", text: "Secret old draft" } };
    for (const value of [old, { ...old, version: 2, at: Date.now() - 120000 },
      { ...old, version: 2, screen: { ...old.screen, path: "/work-packets" } },
      { ...old, version: 2, screen: { ...old.screen, focus: {} } }, null]) {
      cache.set(key, JSON.stringify(value));
      expect(screen.captureScreen()).toBeUndefined();
      expect(cache.has(key)).toBe(false);
    }
  });
});
