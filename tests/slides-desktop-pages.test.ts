/**
 * The two pages the slide builder shows in frames where there is no website (lib/slides/preview.ts): the page the
 * canvas draws a slide in, and the owner's preview. Course Builder on a person's own computer serves them with a
 * policy that runs no script and reads no style written inside a page, so each page's script and style is a file
 * beside it, and the pages themselves are made from the learner player's own page.
 */
import { describe, expect, it } from "vitest";
import { PREVIEW_GIVE } from "../lib/slides/host";
import { CANVAS_RULES, PREVIEW_SCRIPT, previewPageOptions, SLIDE_PAGES, slidePageAddresses, slidePageFiles } from "../lib/slides/preview";
import { playerPage, PLAYER_SCRIPTS, SLIDE_KIT } from "../scripts/courses/package/slides";
import { canvasStyle } from "../scripts/slides/plain/build.mjs";

const SITE = { name: "One DSD", organization: "Disability Services Division", address: "https://dsd.peopleaccessculture.com" };
const player = () => playerPage(previewPageOptions(SITE));
const files = () => slidePageFiles(player());
const page = (name: "canvas" | "preview") => files()[SLIDE_PAGES[name]];

/** Every script tag of a page: what it names, and what is written inside it. */
const scripts = (html: string) => [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)].map(found => ({ src: /\bsrc="([^"]*)"/.exec(found[1])?.[1], inside: found[2] }));

describe("the slide builder's framed pages, where there is no website", () => {
  it("are four files: each page, and its style or script beside it", () => {
    expect(SLIDE_PAGES).toEqual({ canvas: "slide-canvas.html", canvasStyle: "slide-canvas.css", preview: "slide-preview.html", previewScript: "slide-preview.js" });
    expect(Object.keys(files()).sort()).toEqual(Object.values(SLIDE_PAGES).sort());
    for (const words of Object.values(files())) expect(words.length).toBeGreaterThan(0);
  });

  it.each(["canvas", "preview"] as const)("write no script, style or handler into the %s page", name => {
    const html = page(name);
    const found = scripts(html);
    expect(found.length).toBeGreaterThan(0);
    for (const script of found) {
      expect(script.src, "every script is a file").toMatch(/^\/[a-z0-9/-]+\.js$/);
      expect(script.inside, "nothing is written inside a script tag").toBe("");
    }
    expect(html).not.toMatch(/<style\b/i);
    expect(html).not.toMatch(/\sstyle\s*=/i);
    expect(html).not.toMatch(/\son[a-z]+\s*=/i);
    expect(html).not.toMatch(/javascript:/i);
    // Nothing is read from outside the application: every address a tag loads is one of its own.
    for (const [, address] of html.matchAll(/<(?:script|link|img)\b[^>]*?\b(?:src|href)="([^"]*)"/g)) expect(address === "data:," || address.startsWith("/"), address).toBe(true);
  });

  it("draw the canvas with the player's own style sheet and scripts, in the player's order, and no course", () => {
    const html = page("canvas");
    expect(scripts(html).map(script => script.src)).toEqual(PLAYER_SCRIPTS.map(name => `/${name}`));
    expect([...html.matchAll(/<link rel="stylesheet" href="([^"]*)">/g)].map(found => found[1])).toEqual(["/slide-player/style.css", `/${SLIDE_PAGES.canvasStyle}`]);
    expect(html).toContain('<div class="frame" id="frame"></div>');
    expect(html).toContain('<html lang="en">');
    expect(html).toContain("<title>Slide drawing</title>");
    // The player starts by itself only in a page marked as the player's, with a course. The canvas page is neither.
    expect(html).not.toContain("data-slide-player");
    expect(html).not.toContain("SLIDE_COURSE");
  });

  it("give the canvas the website's own canvas rules, as a file", () => {
    expect(files()[SLIDE_PAGES.canvasStyle]).toBe(CANVAS_RULES);
    expect(CANVAS_RULES).toBe(canvasStyle());
    expect(CANVAS_RULES).toContain("html,body{margin:0;padding:0;background:transparent;overflow:hidden}");
    expect(CANVAS_RULES).toContain(".reading-number{");
  });

  it("make the preview from the player's own page: only the course written into it becomes a script beside it", () => {
    const made = page("preview");
    expect(made).toBe(player().replace("<script></script>", `<script src="/${SLIDE_PAGES.previewScript}"></script>`));
    expect(made).toContain('data-preview=""');
    expect(made).toContain("<body data-slide-player>");
    expect(made).toContain('<p id="copy-notice" role="alert" hidden></p>');
    expect(made).toContain("<title>Slide preview</title>");
    // The preview's script comes first, so the course is there when the player starts.
    expect(scripts(made).map(script => script.src)).toEqual([`/${SLIDE_PAGES.previewScript}`, ...PLAYER_SCRIPTS.map(name => `/${name}`)]);
  });

  it("stop when the player's page is no longer what they are made from", () => {
    const changed = (from: string | RegExp, to: string) => () => slidePageFiles(player().replace(from, to));
    expect(changed("<script></script>", "")).toThrow(/The slide player's page has changed/);
    expect(changed("<script></script>", "<script>window.SLIDE_COURSE = {};</script>")).toThrow(/The slide player's page has changed/);
    expect(changed("</head>", "<style>body{margin:0}</style></head>")).toThrow(/The slide player's page has changed/);
    expect(changed("<body data-slide-player>", '<body data-slide-player onload="start()">')).toThrow(/The slide player's page has changed/);
    expect(changed(/<script src="\/slide-player\/[^"]*"><\/script>\n?/g, "")).toThrow(/The slide player's page has changed/);
    expect(() => slidePageFiles(playerPage({ ...previewPageOptions(SITE), assets: "" }))).toThrow(/The slide player's page has changed/);
  });

  it("name only files every slide package holds, so the application has them all", () => {
    const named = slidePageAddresses(files());
    expect(named).toEqual([...new Set(named)]);
    expect(named).toContain("/slide-player/style.css");
    expect(named).toContain("/course-copy/copy.css");
    for (const name of PLAYER_SCRIPTS) expect(named).toContain(`/${name}`);
    const kit: string[] = Object.values(SLIDE_KIT);
    for (const address of named) expect(kit, address).toContain(address);
    for (const own of Object.values(SLIDE_PAGES)) expect(named).not.toContain(`/${own}`);
  });
});

describe("the preview page's script", () => {
  type Tag = { hidden: boolean; textContent: string };
  /** Runs the script as a page would, in a stand-in window framed (or not) by a builder page. */
  function run(parent: (self: object) => unknown) {
    const notice: Tag = { hidden: true, textContent: "" };
    // The stand-in has no header: what the script writes there is in tests/slides-application.test.tsx.
    const document = { title: "Slide preview", documentElement: { dataset: {} as Record<string, string> }, getElementById: (id: string) => id === "copy-notice" ? notice : null, querySelector: () => null, addEventListener: () => {} };
    const window: Record<string, unknown> = {};
    Object.defineProperty(window, "parent", { get: () => parent(window) });
    new Function("window", "document", PREVIEW_SCRIPT)(window, document);
    return { window, document, notice, data: document.documentElement.dataset };
  }
  const course = { id: "course-1", title: "An example slide course", sections: [] };

  it("is the file the preview page loads, and asks the page that frames it by the name the builder offers", () => {
    expect(files()[SLIDE_PAGES.previewScript]).toBe(PREVIEW_SCRIPT);
    expect(PREVIEW_SCRIPT).toContain(`window.parent.${PREVIEW_GIVE}`);
    expect(PREVIEW_GIVE).toBe("slideBuilderPreview");
  });

  it("takes the course, the slide and the view from the builder page that frames it", () => {
    const made = run(() => ({ [PREVIEW_GIVE]: () => ({ course, start: "slide-3", view: "reading" }) }));
    expect(made.window.SLIDE_COURSE).toBe(course);
    expect(made.data).toEqual({ course: "course-1", start: "slide-3", view: "reading", site: "https://dsd.peopleaccessculture.com" });
    expect(made.document.title).toBe("An example slide course");
    expect(made.notice).toEqual({ hidden: true, textContent: "" });
  });

  it("opens in slide view unless reading view is asked for, and at the start when no slide is named", () => {
    const made = run(() => ({ [PREVIEW_GIVE]: () => ({ course, start: "", view: "anything" }) }));
    expect(made.data).toEqual({ course: "course-1", view: "slide", site: "https://dsd.peopleaccessculture.com" });
  });

  it.each([
    ["it is not in a frame", (self: object) => self],
    ["the page around it offers nothing", () => ({})],
    ["the page around it has no course to give", () => ({ [PREVIEW_GIVE]: () => null })],
    ["what it is given is not a course", () => ({ [PREVIEW_GIVE]: () => ({ start: "slide-1", view: "slide" }) })],
    ["the page around it fails", () => ({ [PREVIEW_GIVE]: () => { throw new Error("no"); } })],
    ["the page around it may not be read", () => { throw new Error("blocked"); }],
  ])("says where the preview is opened from, and starts no course, when %s", (_when, parent) => {
    const made = run(parent as (self: object) => unknown);
    expect(made.window.SLIDE_COURSE).toBeUndefined();
    expect(made.data).toEqual({});
    expect(made.notice).toEqual({ hidden: false, textContent: "Open the preview from the slide builder." });
  });
});
