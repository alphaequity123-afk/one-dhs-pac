import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { runInNewContext } from "node:vm";
import { afterAll, describe, expect, it } from "vitest";
import { compileSource } from "../scripts/browser/build.mjs";
import { courseFiles, coursePackages, exportCourse, readSource } from "../scripts/courses/export";
import { page } from "../scripts/courses/package/page";
import { apply, FILE_FORMAT, newCourse, openFile, toCourse, toFile, type Action, type Draft } from "@/lib/courses/builder/draft";
import { backgroundCss, hasBackgrounds, lookProblems, readCourseFile } from "@/lib/courses/builder/look";
import { previewDocument } from "@/lib/courses/builder/preview";
import type { Course } from "@/lib/courses/schema";

/**
 * A course written in the course builder keeps its look (block backgrounds and cover) in the builder's preview, in
 * the web copy and in the SCORM package, because all three give the same look to the same player.
 */
const base = mkdtempSync(join(tmpdir(), "course-look-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));
const put = (path: string, data: string) => { mkdirSync(dirname(join(base, path)), { recursive: true }); writeFileSync(join(base, path), data); };
const must = (draft: Draft, action: Action): Draft => { const result = apply(draft, action); if (result.refused) throw new Error(result.refused); return result.draft; };

/** A course as an author leaves it: three blocks on white, navy and light blue, and a cover photograph. */
function written(): Draft {
  let draft = newCourse("Meeting a new colleague");
  const lesson = draft.course.lessons[0].id;
  draft = must(draft, { type: "addBlock", lesson, index: 1, kind: "statement" });
  draft = must(draft, { type: "addBlock", lesson, index: 2, kind: "quote" });
  const [, second, third] = draft.course.lessons[0].blocks;
  draft = must(draft, { type: "background", lesson, block: second.key, value: "navy" });
  draft = must(draft, { type: "background", lesson, block: third.key, value: "blue" });
  draft = must(draft, { type: "addLesson", title: "Second lesson" });
  return must(draft, { type: "cover", photo: { base: "/course-media/photos/welcome", alt: "Two colleagues talk over coffee.", width: 3840, height: 2560, focus: "50% 20%" } });
}

/** Saves a course file where an author would, and puts a stand-in for every file it names in public/. */
function save(name: string, file: unknown): string {
  put(`files/${name}`, JSON.stringify(file, null, 2));
  const course = readCourseFile(file)?.course as Course | undefined;
  if (course?.lessons) for (const address of courseFiles(course)) put(`public${address}`, address);
  return join(base, "files", name);
}

const file = toFile(written());
const path = save("meeting-a-new-colleague.course.json", file);
const text = (entries: { name: string; data: Buffer }[], name: string) => entries.find(entry => entry.name === name)?.data.toString("utf8");

describe("exporting a course written in the builder", () => {
  it("keeps its backgrounds in the web copy and the SCORM package", () => {
    const { web, scorm } = coursePackages(path, base);
    for (const entries of [web, scorm]) {
      expect(text(entries, "course-copy/look.css")).toBe(backgroundCss() + "\n");
      expect(text(entries, "course-copy/look.js")).toBe(`window.COURSE_LOOK = ${JSON.stringify(file.look)};\n`);
      const html = text(entries, "index.html")!;
      expect(html).toContain('<link rel="stylesheet" href="course-copy/look.css">');
      // The look is set before the player draws, as in the builder's preview.
      const scripts = [...html.matchAll(/<script src="([^"]+)">/g)].map(m => m[1]);
      expect(scripts.indexOf("course-copy/look.js")).toBe(scripts.indexOf("course-copy/course-data.js") + 1);
      expect(scripts.at(-1)).toBe("equity-toolkit-player/app.js");
      // The course itself is the course the builder saved, cover included, with nothing of the look mixed in.
      expect(text(entries, "course-copy/course-data.js")).toBe(`window.COURSE = ${JSON.stringify(file.course)};\n`);
    }
    const manifest = text(scorm, "imsmanifest.xml")!;
    for (const name of ["course-copy/look.css", "course-copy/look.js"]) expect(manifest).toContain(`<file href="${name}"/>`);
  });

  it("carries the cover photograph in the sizes the player offers", () => {
    const names = coursePackages(path, base).web.map(entry => entry.name);
    for (const width of [960, 1600, 2560]) expect(names).toContain(`course-media/photos/welcome-${width}.webp`);
    expect(file.course.cover).toMatchObject({ base: "/course-media/photos/welcome", focus: "50% 20%" });
  });

  it("names the packages after the course file", () => {
    const [web, scorm] = exportCourse(path, { base, out: join(base, "out") });
    expect([web.path, scorm.path]).toEqual([join(base, "out/meeting-a-new-colleague-web.zip"), join(base, "out/meeting-a-new-colleague-scorm12.zip")]);
  });

  it("exports a course with no coloured block exactly as a course on its own", () => {
    // A course opened on its own has every block on white.
    const opened = openFile(toCourse(written()));
    if (!opened.ok) throw new Error(opened.problem);
    const plain = toFile(opened.draft);
    expect(hasBackgrounds(plain.look)).toBe(false);
    const wrapped = coursePackages(save("plain.course.json", plain), base);
    const alone = coursePackages(save("plain.json", plain.course), base);
    for (const kind of ["web", "scorm"] as const) {
      expect(wrapped[kind].map(entry => entry.name)).toEqual(alone[kind].map(entry => entry.name));
      expect(wrapped[kind].some(entry => entry.name.startsWith("course-copy/look"))).toBe(false);
      expect(text(wrapped[kind], "index.html")).not.toContain("look");
    }
  });

  it("uses a cover photograph an earlier course file kept beside the course", () => {
    const { cover, ...course } = file.course;
    const source = readSource(save("earlier.course.json", { ...file, course, look: { ...file.look, cover } }), base);
    expect(source.course.cover).toEqual(cover);
    expect(source.look).toEqual(file.look);
  });

  it("checks the Toolkit course with its worksheet when the builder saved it", () => {
    const toolkit = JSON.parse(readFileSync("data/courses/equity-analysis-toolkit.json", "utf8"));
    const opened = openFile(toolkit);
    if (!opened.ok) throw new Error(opened.problem);
    const saved = toFile(opened.draft);
    const lesson = saved.course.lessons[0];
    saved.look.backgrounds[lesson.id] = lesson.blocks.map((_, i) => i === 0 ? "navy" : "white");
    const source = readSource(save("toolkit-copy.course.json", saved), base);
    expect(source.course).toEqual(toolkit);
    expect(source.look.backgrounds[lesson.id][0]).toBe("navy");
  });

  it("stops and says what is wrong with the backgrounds", () => {
    const lessons = file.course.lessons;
    const wrong = (name: string, backgrounds: unknown) => () => readSource(save(name, { ...file, look: { backgrounds } }), base);
    expect(wrong("unknown.course.json", { elsewhere: ["navy"] })).toThrow("Backgrounds are given for a lesson the course does not have: elsewhere.");
    expect(wrong("count.course.json", { [lessons[0].id]: ["navy"] })).toThrow(`Lesson ${lessons[0].id} has 3 blocks, and 1 background is given for it.`);
    expect(wrong("tone.course.json", { [lessons[0].id]: ["white", "green", "blue"] })).toThrow(/are not in the form the course builder saves/);
    expect(lookProblems(file.course, file.look)).toEqual([]);
    expect(() => readSource(join(base, "files/none.course.json"), base)).toThrow("There is no course file at");
    expect(() => readSource(save("Not a Name.json", file), base)).toThrow("small letters, numbers and hyphens");
    expect(() => readSource(save("not-a-course.json", { format: FILE_FORMAT }), base)).toThrow("does not hold a course");
  });
});

/** The player's script run against a small stand-in for the page, returning what it draws for one address. */
function draw(course: unknown, look: unknown, hash: string): string {
  const drawn = new Map<string, Record<string, unknown>>();
  const element = (): Record<string, unknown> => ({
    innerHTML: "", textContent: "", hidden: false, open: false, scrollTop: 0, clientHeight: 0, style: {}, dataset: {},
    classList: { toggle() {}, add() {}, remove() {}, contains: () => false },
    addEventListener() {}, setAttribute() {}, removeAttribute() {}, getAttribute: () => null, focus() {}, scrollIntoView() {}, close() {},
    querySelector: () => element(), querySelectorAll: () => [], closest: () => null, matches: () => false, getBoundingClientRect: () => ({ top: 0 }),
  });
  const document = {
    title: "",
    querySelector: (selector: string) => { if (!drawn.has(selector)) drawn.set(selector, element()); return drawn.get(selector); },
    querySelectorAll: () => [],
  };
  const context: Record<string, unknown> = {
    COURSE: course, COURSE_LOOK: look, document, location: { hash },
    history: { replaceState() {}, scrollRestoration: "auto" }, localStorage: { getItem: () => null, setItem() {} },
    matchMedia: () => ({ matches: false }), addEventListener() {}, scrollTo() {}, confirm: () => false,
  };
  context.window = context;
  runInNewContext(compileSource(readFileSync("browser/equity-toolkit-player/app.ts", "utf8"), "app.ts"), context);
  return String(drawn.get("#view")?.innerHTML);
}

describe("the player draws the look it is given", () => {
  const course = file.course;
  const sections = (html: string) => [...html.matchAll(/<section class="(learning-block[^"]*)"/g)].map(m => m[1]);

  it("puts each block on its background", () => {
    expect(sections(draw(course, file.look, "#lesson-1"))).toEqual(["learning-block kind-text", "learning-block kind-statement bg-navy", "learning-block kind-quote bg-blue"]);
    // Without a look, as on the application's own page, every block is drawn as before.
    expect(sections(draw(course, undefined, "#lesson-1"))).toEqual(["learning-block kind-text", "learning-block kind-statement", "learning-block kind-quote"]);
    // Only the builder's backgrounds become a class.
    expect(sections(draw(course, { backgrounds: { [course.lessons[0].id]: ["x\" onclick=\"y", "navy"] } }, "#lesson-1"))[0]).toBe("learning-block kind-text");
  });

  it("shows a cover photograph in the size that suits the screen, kept in view where the author chose", () => {
    const html = draw(course, file.look, "#overview");
    expect(html).toMatch(/<img class="hero" src="\/course-media\/photos\/welcome-1600\.webp" srcset="\/course-media\/photos\/welcome-960\.webp 960w, [^"]*welcome-2560\.webp 2560w"/);
    expect(html).toContain('alt="Two colleagues talk over coffee." width="3840" height="2560" fetchpriority="high" style="object-position:50% 20%"');
    expect(html).toContain("<h1>Meeting a new colleague</h1>");
    // A cover that is one picture file, as the Toolkit course has, is shown as it was.
    const single = { ...course, cover: { src: "/course-media/cover.webp", alt: "A cover.", width: 100, height: 50 }, shortTitle: "Colleagues" };
    const drawn = draw(single, undefined, "#overview");
    expect(drawn).toContain('<img class="hero" src="/course-media/cover.webp" alt="A cover." width="100" height="50" fetchpriority="high">');
    expect(drawn).toContain("<h1>Colleagues</h1>");
    const { cover: _none, ...bare } = course;
    expect(draw(bare, undefined, "#overview")).not.toContain("hero");
  });

  it("is given the same look and style in the builder's preview", () => {
    const preview = previewDocument(readFileSync("public/equity-toolkit-player/index.html", "utf8"));
    expect(preview).toContain("window.COURSE_LOOK=give.look;");
    // The course is given as it is, with nothing added, so a lesson draws as it does in an exported copy.
    expect(preview).toContain("window.COURSE=give.course;");
    expect(preview).toContain(`<style>${backgroundCss()}</style>`);
    // The export's page takes the same two parts: the look before the player, and the style.
    const copied = page({ id: "a", course, site: { name: "One DSD", organization: "Disability Services Division", address: "https://example.org" }, home: "", scorm: false, look: true });
    expect(copied).toContain('<script src="course-copy/look.js"></script>');
  });
});
