/**
 * The slide builder's style sheet stands alone, and the builder can be built for a plain page.
 *
 * The sheet lives beside the screens (components/slide-builder/slide-builder.css), not with the website's pages, and
 * asks nothing of the page it is in: the desktop application shows the same screens with none of the website's style
 * sheets around them. So the sheet sets its own typeface and text size, defines every value it uses, reaches nothing
 * outside the builder, and changes its layout by the size of the text, not by a count of pixels.
 *
 * The plain page (scripts/slides/plain/) is the builder on the host that keeps everything in memory, with only that
 * sheet. scripts/slides/check-plain.mjs opens it in a browser; here it is built and its files are read.
 */
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PREVIEW_GIVE } from "../lib/slides/host.ts";
import { buildPlain, canvasStyle } from "../scripts/slides/plain/build.mjs";

const root = process.cwd();
const SHEET = "components/slide-builder/slide-builder.css";
const text = (file: string) => readFileSync(join(root, file), "utf8");
const withoutComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");

/** Each rule of a sheet as its selectors and its declarations; a rule inside @media is read like any other. */
function rules(css: string): Array<{ selectors: string[]; body: string }> {
  const found: Array<{ selectors: string[]; body: string }> = [];
  for (const match of withoutComments(css).replace(/@media[^{]*\{/g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selectors: string[] = [];
    let depth = 0, current = "";
    for (const letter of match[1].trim()) {
      if (letter === "(") depth++;
      if (letter === ")") depth--;
      if (letter === "," && depth === 0) { selectors.push(current.trim()); current = ""; } else current += letter;
    }
    selectors.push(current.trim());
    found.push({ selectors, body: match[2] });
  }
  return found;
}

describe("The builder's style sheet", () => {
  const css = text(SHEET);

  it("lives beside the screens, and the website's pages take it from there", () => {
    expect(existsSync(join(root, "app/manage/slide-builder/slide-builder.css"))).toBe(false);
    for (const page of ["page.tsx", "[courseId]/page.tsx", "[courseId]/preview/page.tsx"]) {
      const source = text(`app/manage/slide-builder/${page}`);
      expect(source, page).toContain(`import "@/components/slide-builder/slide-builder.css";`);
      expect(source.match(/import "[^"]*\.css";/g), page).toHaveLength(1);
    }
  });

  it("sets its own typeface, text size and color, and takes in no other sheet", () => {
    const base = rules(css).find(rule => rule.selectors.length === 1 && rule.selectors[0] === ".sb-root");
    expect(base?.body).toMatch(/font-family: "Google Sans Flex", "Segoe UI", system-ui, sans-serif;/);
    expect(base?.body).toMatch(/font-size: 1rem;/);
    expect(base?.body).toMatch(/line-height: 1\.55;/);
    expect(base?.body).toMatch(/color: var\(--sb-ink\);/);
    // The typeface's file is the page's to declare: the sheet names the family and what to use without it.
    expect(withoutComments(css)).not.toMatch(/@import|@font-face/);
  });

  it("defines every value it uses", () => {
    const plain = withoutComments(css);
    const used = new Set([...plain.matchAll(/var\((--[a-z0-9-]+)/g)].map(match => match[1]));
    const defined = new Set([...plain.matchAll(/(--[a-z0-9-]+)\s*:/g)].map(match => match[1]));
    expect([...used].filter(name => !defined.has(name))).toEqual([]);
    expect(used.size).toBeGreaterThan(8);
    // The values are set where every screen and every dialog of the builder can read them.
    const base = rules(css).find(rule => rule.selectors[0] === ".sb-root");
    expect([...defined].filter(name => !base?.body.includes(`${name}:`))).toEqual([]);
  });

  it("reaches nothing outside the builder", () => {
    const outside = rules(css).flatMap(rule => rule.selectors).filter(selector => !/\.sb-[a-z]|#slide-builder/.test(selector));
    expect(outside).toEqual([]);
  });

  it("gives every element what a website's own sheets would: box, margins, buttons, fields, headings, links", () => {
    const has = (selector: string, declaration: RegExp) => rules(css).some(rule => rule.selectors.includes(selector) && declaration.test(rule.body));
    expect(has(":where(.sb-root) *", /box-sizing: border-box;/)).toBe(true);
    expect(has(":where(.sb-root) *", /margin: 0;/)).toBe(true);
    expect(has(".sb-root :is(button, a.sb-button):not([class*=\"link\"])", /min-height: 44px;.*border-radius: 999px;/s)).toBe(true);
    expect(has(":where(.sb-root) :is(button, input, select, optgroup, textarea)", /font: inherit;/)).toBe(true);
    expect(has(".sb-root h1", /font-size: clamp\(2rem, 3\.3vw, 2\.97rem\);/)).toBe(true);
    expect(has(":where(.sb-root) a", /color: var\(--sb-link\);/)).toBe(true);
    expect(has(".sb-root :focus-visible", /outline: 3px solid var\(--sb-navy\);/)).toBe(true);
    expect(has(".sb-root .sr-only", /position: absolute;.*clip-path: inset\(50%\);/s)).toBe(true);
  });

  it("changes its layout by the size of the text, so large text gets the narrow layout", () => {
    const queries = [...withoutComments(css).matchAll(/@(?:media|container)\s*([^{]+)\{/g)].map(match => match[1].trim());
    const sizes = queries.flatMap(query => [...query.matchAll(/(?:width|height): ([\d.]+)([a-z]+)/g)]);
    expect(sizes.length).toBeGreaterThan(12);
    expect(sizes.filter(([, , unit]) => unit !== "em" && unit !== "rem").map(([whole]) => whole)).toEqual([]);
    // Side by side from 58em (928 pixels at the usual text size), one under the other below it, and no width between.
    expect(queries).toContain("(min-width: 58em) and (min-height: 28em)");
    expect(queries).toContain("(max-width: 57.99em)");
    expect(queries.at(-1)).toBe("(prefers-reduced-motion: reduce)");
  });

  it("fills the window only where the builder has the window to itself, never on a website's page", () => {
    const filling = [...withoutComments(css).matchAll(/@media ([^{]*min-height: 28em[^{]*) \{([\s\S]*?)\n\}/g)];
    // The editor and the preview, and each again for a small window.
    expect(filling.length).toBe(4);
    for (const [, query, block] of filling) {
      const selectors = rules(block).flatMap(rule => rule.selectors);
      expect(selectors.length, query).toBeGreaterThan(2);
      expect(selectors.filter(selector => !selector.startsWith(".sb-app")), query).toEqual([]);
    }
    // Nothing else is given the window's height.
    const tall = rules(css).filter(rule => /(?:^|[\s;{])(?:min-)?height: 100vh/.test(rule.body)).flatMap(rule => rule.selectors);
    expect(tall.filter(selector => !selector.startsWith(".sb-app"))).toEqual([]);
  });

  it("keeps the words only screen readers hear inside what scrolls, so they never make the page longer", () => {
    for (const area of [".sb-map-list", ".sb-tabpanel", ".sb-main"]) expect(rules(css).some(rule => rule.selectors.includes(area) && /position: relative;/.test(rule.body)), area).toBe(true);
  });

  it("moves nothing for a person who asked for less motion", () => {
    const still = /@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/.exec(css)?.[1] ?? "";
    expect(still).toMatch(/\.sb-root \*, \.sb-root \*::before, \.sb-root \*::after \{ transition: none !important; \}/);
    expect(still).toMatch(/:hover \{ transform: none !important; \}/);
  });

  it("draws the button that stands for a link between screens as a link", () => {
    const place = rules(css).find(rule => rule.selectors.includes("#slide-builder .sb-link-button.sb-place"));
    expect(place?.body).toMatch(/color: var\(--sb-link\) !important;/);
    expect(place?.body).toMatch(/text-decoration: underline 2px #4b8617;/);
  });

  it("shows a save that failed, was refused or met newer work in the warning color", () => {
    expect(rules(css).some(rule => rule.selectors.includes(".sb-save:is(.is-error, .is-refused, .is-conflict)") && /color: var\(--sb-warn\);/.test(rule.body))).toBe(true);
  });
});

describe("The plain page", () => {
  let out = "";
  beforeAll(async () => { out = await buildPlain(mkdtempSync(join(tmpdir(), "slide-builder-plain-test-"))); });
  afterAll(() => { if (out) rmSync(out, { recursive: true, force: true }); });
  const built = (name: string) => readFileSync(join(out, name), "utf8");

  it("is the builder with its own sheet and the page's two lines, and no other", () => {
    const page = built("index.html");
    expect([...page.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map(match => match[1])).toEqual(["page.css", "plain.css"]);
    expect([...page.matchAll(/<script[^>]*src="([^"]+)"/g)].map(match => match[1])).toEqual(["plain.js"]);
    expect(withoutComments(built("page.css")).replace(/@font-face\s*\{[^}]*\}/, "").trim()).toBe("html, body { margin: 0; }");
    expect(built("page.css")).toContain(`@font-face { font-family: "Google Sans Flex";`);
  });

  it("carries the builder's sheet whole and nothing of the website's sheets", () => {
    const sheet = built("plain.css");
    const mine = rules(text(SHEET)), theirs = rules(sheet);
    expect(theirs.length).toBe(mine.length);
    expect(theirs.flatMap(rule => rule.selectors).filter(selector => !/\.sb-[a-z]|#slide-builder/.test(selector))).toEqual([]);
  });

  it("is bundled with nothing from Next.js or Node, on the host that keeps everything in memory", () => {
    const script = built("plain.js");
    expect(script).not.toMatch(/from\s*"(next|node:)[^"]*"|require\(/);
    // No address of the website, in any string.
    expect(script).not.toMatch(/["'`]\/(manage\/slide-builder|learn\/course)/);
    expect(script).toContain("memoryHost");
    expect(script).toContain("An example slide course");
  });

  it("has the page the canvas draws in, with the website's own canvas rules", () => {
    expect(built("slide-canvas.css")).toBe(canvasStyle());
    expect(canvasStyle()).toContain("html,body{margin:0;padding:0;background:transparent;overflow:hidden}");
    expect(canvasStyle()).toContain(".reading-number{");
    const page = built("slide-canvas.html");
    expect(page).toContain(`<link rel="stylesheet" href="/slide-player/style.css">`);
    expect(page).toContain(`<div class="frame" id="frame"></div>`);
    expect([...page.matchAll(/<script src="([^"]+)">/g)].map(match => match[1])).toEqual(["wording.js", "engine.js", "saving.js", "media.js", "app.js"].map(name => `/slide-player/${name}`));
  });

  it("has a preview page that asks the builder page for the course", () => {
    expect(built("slide-preview.js")).toContain(`window.parent.${PREVIEW_GIVE}`);
    expect(built("slide-preview.js")).toContain("window.SLIDE_COURSE = given.course;");
    const page = built("slide-preview.html");
    expect(page.indexOf("slide-preview.js")).toBeLessThan(page.indexOf("/slide-player/wording.js"));
    expect(page).toContain("data-slide-player");
  });
});
