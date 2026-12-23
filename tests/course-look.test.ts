import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { courseFiles, coursePackages, exportCourse, readSource } from "../scripts/courses/export";
import { page } from "../scripts/courses/package/page";
import { apply, FILE_FORMAT, newCourse, openFile, starterBlock, toCourse, toFile, type Action, type Draft } from "@/lib/courses/builder/draft";
import { KINDS, type Field } from "@/lib/courses/builder/kinds";
import { backgroundCss, hasBackgrounds, lookProblems, readCourseFile } from "@/lib/courses/builder/look";
import { PREVIEW_FILES, previewFiles } from "@/lib/courses/builder/preview";
import type { Course } from "@/lib/courses/schema";
import { openPlayer, smallCourse } from "./course-player-page";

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

  it("exports both packages of a course whose lessons have no spoken introduction", () => {
    // New lessons start without one (owner decision), so this course has none.
    expect(file.course.lessons.map(lesson => "introduction" in lesson)).toEqual([false, false]);
    const [web, scorm] = exportCourse(path, { base, out: join(base, "silent") });
    for (const zip of [web, scorm]) expect(statSync(zip.path).size).toBeGreaterThan(1000);
    expect(coursePackages(path, base).web.some(entry => /introduction/.test(entry.name))).toBe(false);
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

/** What the player draws for one address (tests/course-player-page.ts). */
const draw = (course: unknown, look: unknown, hash: string) => openPlayer({ course, look, hash }).view();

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
    const files = previewFiles(), preview = files[PREVIEW_FILES.before];
    expect(preview).toContain("window.COURSE_LOOK=give.look;");
    // The course is given as it is, with nothing added, so a lesson draws as it does in an exported copy.
    expect(preview).toContain("window.COURSE=give.course;");
    expect(files[PREVIEW_FILES.style].startsWith(`${backgroundCss()}\n`)).toBe(true);
    // The export's page takes the same two parts: the look before the player, and the style.
    const copied = page({ id: "a", course, site: { name: "One DSD", organization: "Disability Services Division", address: "https://example.org" }, home: "", scorm: false, look: true });
    expect(copied).toContain('<script src="course-copy/look.js"></script>');
  });
});

describe("the player draws every block as the builder describes it", () => {
  const one = (block: unknown, extra: Record<string, unknown> = {}) => {
    const course = smallCourse(extra);
    return draw({ ...course, lessons: [{ ...course.lessons[1], blocks: [block] }] }, undefined, "#lesson-1");
  };

  it("draws a text block's words under the heading", () => {
    const html = one({ kind: "text", heading: "Before the first day", intro: "Two things help most.", paragraphs: ["Say hello.", "Show the way."] });
    expect(html).toContain("<h2>Before the first day</h2><p>Two things help most.</p><p>Say hello.</p><p>Show the way.</p>");
  });

  it("draws a key message as a paragraph of its own, and a quotation with who said it", () => {
    const statement = one({ kind: "statement", text: "Ask before you assume." });
    expect(statement).toContain('<p class="statement">Ask before you assume.</p>');
    expect(statement).not.toContain("<blockquote");
    const quote = one({ kind: "quote", text: "We learn by asking.", who: "A colleague" });
    expect(quote).toContain('<figure class="quote"><blockquote>We learn by asking.</blockquote><figcaption>A colleague</figcaption></figure>');
  });

  /**
   * Every part the block library offers an author (lib/courses/builder/kinds.ts) is given a value of its own in the
   * builder's starter block, and that value must reach the page.
   */
  it("shows every part an author can write, for every kind of block", () => {
    let count = 0;
    const mark = () => `Part${String(++count).padStart(3, "0")}x`;
    type Shown = { text: string; field: string; full?: boolean };
    const fill = (fields: Field[], value: Record<string, unknown>, shown: Shown[], at: string) => {
      for (const field of fields) {
        const name = `${at}.${field.key}`;
        switch (field.type) {
          case "line": case "area": { const text = mark(); value[field.key] = text; shown.push({ text, field: name }); break; }
          case "lines": { const items = [mark(), mark()]; value[field.key] = items; for (const text of items) shown.push({ text, field: name }); break; }
          case "list": {
            const items = (value[field.key] as Record<string, unknown>[] | undefined)?.length ? value[field.key] as Record<string, unknown>[] : [field.starter()];
            value[field.key] = items.map((item, i) => { const next = { ...item }; fill(field.fields, next, shown, `${name}[${i}]`); return next; });
            break;
          }
          case "number": {
            if (field.key === "pages") { value.pages = 7; shown.push({ text: "7 pages", field: name }); }
            // The step of the analysis tool: a course that carries the worksheet opens it in the page.
            else if (field.key === "toolStep") { value.toolStep = 4; shown.push({ text: 'href="#analysis-4"', field: name, full: true }); }
            else throw new Error(`No check for the number ${name}.`);
            break;
          }
          case "choice": { value[field.key] = field.options[0]; shown.push({ text: `<span>(${field.options[0]}, 7 pages)</span>`, field: name }); break; }
          case "pick": {
            const last = field.options.at(-1)!.value;
            value[field.key] = last;
            const looks: Record<string, string> = { level: "<h3>", side: "beside-right", look: at === "statement" ? `statement-${last}` : `quote-${last}` };
            shown.push({ text: looks[field.key], field: name });
            break;
          }
          case "toggle": {
            value[field.key] = true;
            shown.push({ text: field.key === "rowHeaders" ? 'scope="row"' : '<span class="part-number">Part 1:</span>', field: name });
            break;
          }
          case "amount": { value[field.key] = 42.5; shown.push({ text: ">42.5", field: name }); break; }
          case "table": {
            const columns = [mark(), mark()], rows = [[mark(), mark()], [mark(), mark()]];
            Object.assign(value, { columns, rows });
            for (const text of [...columns, ...rows.flat()]) shown.push({ text, field: name });
            break;
          }
          case "face": { value[field.key] = { cast: 5 }; shown.push({ text: "/equity-toolkit-player/images/C5.webp", field: name }); break; }
          case "conversation": {
            // The first step is on the page; the rest come as a person chooses.
            const [role, says, first, second] = [mark(), mark(), mark(), mark()];
            value.steps = [
              { id: "s1", role, says, choices: [{ text: first, response: mark(), next: "s2" }, { text: second, response: mark(), end: mark() }] },
              { id: "s2", role: mark(), says: mark(), choices: [{ text: mark(), response: mark(), end: mark() }, { text: mark(), response: mark(), end: mark() }] },
            ];
            for (const text of [role, says, first, second]) shown.push({ text, field: name });
            break;
          }
          case "address": { const href = `/${mark().toLowerCase()}`; value[field.key] = href; shown.push({ text: `href="${href}"`, field: name, full: at.endsWith("useAtWork") ? false : undefined }); break; }
          case "photo": {
            const alt = mark();
            value[field.key] = { ...(value[field.key] as object ?? { src: "/course-media/pictures/event.webp", width: 1200, height: 800 }), alt };
            shown.push({ text: `alt="${alt}"`, field: name });
            break;
          }
          case "recording": {
            const title = mark(), words = mark();
            value.recording = { ...(value.recording as object), title, transcript: [words] };
            shown.push({ text: title, field: `${name}.title` }, { text: `<p>${words}</p>`, field: `${name}.transcript` });
            break;
          }
          case "mark": { shown.push({ text: 'data-good="1"', field: name }); break; }
          case "category": { value.category = 1; shown.push({ text: 'data-answer="1"', field: name }); break; }
          case "portrait": { value.cast = 3; shown.push({ text: "/equity-toolkit-player/images/C3.webp", field: name }); break; }
          default: field satisfies never;
        }
      }
    };
    for (const entry of KINDS) {
      const block = { ...starterBlock(entry.kind, "part") } as Record<string, unknown>;
      const shown: Shown[] = [];
      fill(entry.fields, block, shown, entry.kind);
      const plain = one(block), withWorksheet = one(block, { full: { stages: [] } });
      for (const part of shown) {
        if (part.full !== true) expect(plain, `${part.field} on a page`).toContain(part.text);
        if (part.full === true) expect(withWorksheet, `${part.field} in a course with the worksheet`).toContain(part.text);
      }
      if (entry.kind === "continue") expect(plain).toContain(">Continue</button>");
    }
    expect(count).toBeGreaterThan(40);
  });
});

describe("the player draws the cover the author laid out", () => {
  const cover = { base: "/course-media/photos/welcome", alt: "Two colleagues talk over coffee.", width: 3840, height: 2560 };
  const layout = (coverLayout?: string, extra: Record<string, unknown> = { cover }) => draw(smallCourse({ ...extra, ...(coverLayout ? { coverLayout } : {}) }), undefined, "#overview");

  it("puts the photograph beside the title unless the author chose otherwise", () => {
    for (const html of [layout(), layout("beside")]) {
      expect(html).toContain('<section class="cover cover-beside"><div class="cover-copy">');
      expect(html).toMatch(/<\/div><img class="hero" [^>]*sizes="\(max-width: 960px\) 100vw, 60vw"[^>]*><\/section>/);
    }
  });

  it("puts the photograph across the top, with the title below it", () => {
    const html = layout("above");
    expect(html).toMatch(/<section class="cover cover-above"><img class="hero" [^>]*sizes="100vw"[^>]*><div class="cover-copy">/);
    expect(html).toContain('alt="Two colleagues talk over coffee."');
  });

  it("shows no picture when the author chose none, or the course has none", () => {
    for (const html of [layout("none"), layout(undefined, {}), layout("above", {})]) {
      expect(html).toContain('<section class="cover cover-none"><div class="cover-copy">');
      expect(html).not.toContain("<img");
      expect(html).toContain("<h1>Meeting a new colleague</h1>");
    }
  });

  it("stacks every layout in one column on a narrow screen", () => {
    const style = readFileSync("public/equity-toolkit-player/style.css", "utf8");
    expect(style).toContain(".cover.cover-above,.cover.cover-none{display:block}");
    // The layout beside the title stacks as it always has.
    expect(style).toContain(" .cover,.briefhero{display:flex;flex-direction:column-reverse;align-items:stretch}");
  });
});

describe("a lesson without a spoken introduction", () => {
  it("has no recording at its top, and one where the lesson has it", () => {
    const course = smallCourse();
    const silent = draw(course, undefined, "#lesson-1");
    expect(silent).not.toContain('class="rec"');
    expect(silent).toContain("<h1>First lesson</h1>");
    expect(draw(course, undefined, "#lesson-2")).toContain('data-rec="second:introduction"');
  });
});
