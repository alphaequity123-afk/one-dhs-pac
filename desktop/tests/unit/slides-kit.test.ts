import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { SLIDE_PAGES, slidePageAddresses } from "../../../lib/slides/preview";
import { PLAYER_SCRIPTS, SLIDE_KIT } from "../../../scripts/courses/package/slides";
import { bringFiles } from "../../scripts/bring";
import { playerFolder, SLIDE_MUST_HAVE, slideKit, slidePages, writeSlidePages } from "../../scripts/slide-kit";
import { scratch } from "./help";

// What Slide Builder's payload holds beside its own page (scripts/slide-kit.ts, called by scripts/build.mjs for Slide
// Builder only): the two pages it shows in frames, and the learner player those pages and every published slide
// course are made of.
const folder = scratch();
const repo = join(import.meta.dirname, "../../..");

/** A stand-in for the repository's public/ folder: every file the slide builder must have, each with words of its own. */
function standIn(more: string[] = []) {
  const root = folder(), from = join(root, "public"), app = join(root, "app");
  for (const address of [...SLIDE_MUST_HAVE, ...more]) {
    mkdirSync(dirname(join(from, address)), { recursive: true });
    writeFileSync(join(from, address), `the file at ${address}`);
  }
  mkdirSync(app, { recursive: true });
  return { from, app };
}
/** Every file under a folder, as addresses. */
const filesIn = (root: string) => (readdirSync(root, { recursive: true, withFileTypes: true }))
  .filter(entry => entry.isFile()).map(entry => `/${join(entry.parentPath, entry.name).slice(root.length + 1).split("\\").join("/")}`).sort();

describe("the two framed pages in Slide Builder's files", () => {
  it("are the four files, made from the learner player's own page", () => {
    const pages = slidePages();
    expect(Object.keys(pages).sort()).toEqual(Object.values(SLIDE_PAGES).sort());
    expect(pages[SLIDE_PAGES.preview]).toContain("<body data-slide-player>");
    expect(pages[SLIDE_PAGES.preview]).toContain(`<script src="/${SLIDE_PAGES.previewScript}"></script>`);
    expect(pages[SLIDE_PAGES.canvas]).toContain(`<link rel="stylesheet" href="/${SLIDE_PAGES.canvasStyle}">`);
    for (const name of PLAYER_SCRIPTS) for (const page of [SLIDE_PAGES.canvas, SLIDE_PAGES.preview]) expect(pages[page], `${page} loads ${name}`).toContain(`<script src="/${name}"></script>`);
    // The preview says whose course it is as a published copy does, and its links to the application lead there.
    expect(pages[SLIDE_PAGES.preview]).toContain("<strong>One DSD</strong> Disability Services Division");
    expect(pages[SLIDE_PAGES.preview]).toContain('data-site="https://dsd.peopleaccessculture.com"');
  });

  it("are written beside the builder's page", () => {
    const { app } = standIn();
    expect(writeSlidePages(app).sort()).toEqual(Object.values(SLIDE_PAGES).sort());
    for (const [name, words] of Object.entries(slidePages())) expect(readFileSync(join(app, name), "utf8"), name).toBe(words);
    expect(filesIn(app)).toEqual(Object.values(SLIDE_PAGES).map(name => `/${name}`).sort());
  });
});

describe("the files the slide builder must have", () => {
  it("are every file a published slide course holds and every file its two pages load", () => {
    expect(SLIDE_MUST_HAVE).toEqual([...new Set(SLIDE_MUST_HAVE)]);
    for (const address of Object.values(SLIDE_KIT)) expect(SLIDE_MUST_HAVE, address).toContain(address);
    for (const address of slidePageAddresses(slidePages())) expect(SLIDE_MUST_HAVE, address).toContain(address);
    for (const address of ["/slide-player/app.js", "/slide-player/engine.js", "/slide-player/media.js", "/slide-player/saving.js", "/slide-player/wording.js", "/slide-player/style.css", "/course-copy/copy.css", "/course-copy/scorm.js", "/equity-toolkit-player/sans.woff2", "/equity-toolkit-player/logo-3x.webp"]) {
      expect(SLIDE_MUST_HAVE, address).toContain(address);
    }
    for (const address of SLIDE_MUST_HAVE) expect(address, address).toMatch(/^\/[a-z0-9][a-z0-9./_-]*$/i);
  });

  it("are all in this repository, once the player's scripts are compiled", async () => {
    const { compileBrowser } = await import("../../../scripts/browser/build.mjs");
    compileBrowser();
    const missing = slideKit(join(repo, "public")).filter(address => !existsSync(join(repo, "public", address)));
    expect(missing).toEqual([]);
  });
});

describe("bringing the player into Slide Builder's files", () => {
  it("takes the player's folder as it is, so a file added to the player comes too", () => {
    const { from, app } = standIn(["/slide-player/motion.js", "/slide-player/icons/next.svg"]);
    expect(playerFolder(from)).toEqual(expect.arrayContaining(["/slide-player/app.js", "/slide-player/style.css", "/slide-player/motion.js", "/slide-player/icons/next.svg"]));
    const wanted = slideKit(from);
    expect(wanted).toEqual([...new Set(wanted)]);
    expect(wanted).toEqual(expect.arrayContaining([...SLIDE_MUST_HAVE, "/slide-player/motion.js", "/slide-player/icons/next.svg"]));
    expect(bringFiles(from, app, wanted)).toBe(wanted.length);
    expect(filesIn(app)).toEqual([...wanted].sort());
    expect(readFileSync(join(app, "slide-player/motion.js"), "utf8")).toBe("the file at /slide-player/motion.js");
    expect(readFileSync(join(app, "slide-player/icons/next.svg"), "utf8")).toBe("the file at /slide-player/icons/next.svg");
  });

  it("brings nothing but the player's folder and the files named: not the rest of public/", () => {
    const { from, app } = standIn(["/other-area/app.js", "/slide-player-old/app.js", "/course-copy/copy.js"]);
    bringFiles(from, app, slideKit(from));
    expect(filesIn(app)).toEqual([...SLIDE_MUST_HAVE].sort());
  });

  it("leaves out what a computer adds to a folder by itself", () => {
    const { from } = standIn(["/slide-player/.DS_Store", "/slide-player/Thumbs.db", "/slide-player/desktop.ini", "/slide-player/icons/.DS_Store"]);
    expect(slideKit(from).sort()).toEqual([...SLIDE_MUST_HAVE].sort());
  });

  it.each([
    ["one of the player's scripts", "/slide-player/engine.js"],
    ["the player's style sheet", "/slide-player/style.css"],
    ["a file the preview page loads", "/course-copy/copy.css"],
    ["a file only a published copy holds", "/course-copy/scorm.js"],
    ["the logo", "/equity-toolkit-player/logo-3x.webp"],
  ])("stops the build when %s is missing, and names it", (_what, address) => {
    const { from, app } = standIn();
    rmSync(join(from, address));
    expect(() => bringFiles(from, app, slideKit(from))).toThrow(`The application needs files that are not in public/:\n${address}`);
  });

  it("stops the build when the player's folder is not there at all, naming every file of it", () => {
    const { from, app } = standIn();
    rmSync(join(from, "slide-player"), { recursive: true });
    let said = "";
    try { bringFiles(from, app, slideKit(from)); } catch (error) { said = (error as Error).message; }
    expect(said.split("\n")[0]).toBe("The application needs files that are not in public/:");
    expect(said.split("\n").slice(1).sort()).toEqual(SLIDE_MUST_HAVE.filter(address => address.startsWith("/slide-player/")).sort());
  });

  it("names every missing file at once, and a folder in a file's place counts as missing", () => {
    const { from, app } = standIn();
    rmSync(join(from, "slide-player/app.js"));
    rmSync(join(from, "course-copy/copy.css"));
    mkdirSync(join(from, "course-copy/copy.css"));
    expect(() => bringFiles(from, app, slideKit(from))).toThrow(/not in public\/:\n(\/slide-player\/app\.js\n\/course-copy\/copy\.css|\/course-copy\/copy\.css\n\/slide-player\/app\.js)$/);
  });
});
