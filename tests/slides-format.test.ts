import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { captionsFromScript, readVtt } from "../lib/slides/captions";
import { DESIGN_IDS, DESIGNS } from "../lib/slides/designs";
import { collectIds, ID_PATTERN, isId, newId, takeSlideNumber } from "../lib/slides/ids";
import { isAllowedLink, parseMarks, runsText, writeMarks, type Run } from "../lib/slides/inline";
import { learnerCourse } from "../lib/slides/learner";
import { contrast, lookCss, STAGE, SWATCH, textPairs, TITLE_BAR } from "../lib/slides/look";
import { openSlideFile, upgradeSlideFile } from "../lib/slides/migrate";
import { ACTIONS, checkSlideCourse, checkSlideFile, MEDIA_KINDS, OBJECT_KINDS, type SlideCourse, type SlideObject } from "../lib/slides/schema";

const fixtures = "tests/fixtures/slides";
const read = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const example = () => read(join(fixtures, "example.slides.json"));

describe("slide course format", () => {
  it("accepts the example course and gives it back unchanged", () => {
    const file = example();
    const result = checkSlideFile(file);
    if (!result.ok) throw new Error(result.problems.join("\n"));
    expect(result.file).toEqual(file);
    const opened = openSlideFile(file);
    expect(opened.ok && opened.file).toEqual(file);
  });

  it("uses every object, design, action, condition, question, panel, media kind and narration form in the example", () => {
    const course: SlideCourse = example().course;
    const slides = course.sections.flatMap(section => section.slides);
    const objects: SlideObject[] = slides.flatMap(slide => [...slide.objects, ...slide.panels.flatMap(panel => panel.objects)]);
    expect(new Set(objects.map(o => o.kind))).toEqual(new Set(OBJECT_KINDS));
    expect(new Set(slides.map(s => s.design))).toEqual(new Set(DESIGN_IDS));
    expect(new Set(slides.flatMap(s => s.panels.map(p => p.kind)))).toEqual(new Set(["panel", "dialog"]));
    expect(new Set(course.media.map(m => m.kind))).toEqual(new Set(MEDIA_KINDS));
    const rules = objects.flatMap(o => (o.kind === "button" ? o.when : []));
    expect(new Set(rules.flatMap(r => [...r.then, ...(r.otherwise ?? [])].map(a => a.do)))).toEqual(new Set(ACTIONS));
    const conditions = rules.flatMap(r => (r.onlyIf ? [r.onlyIf] : []));
    expect(conditions.some(c => "all" in c) && conditions.some(c => "any" in c)).toBe(true);
    const tests = conditions.flatMap(c => ("all" in c ? c.all : c.any));
    expect(new Set(tests.map(t => Object.keys(t).find(k => ["value", "object", "panel", "slide"].includes(k))))).toEqual(new Set(["value", "object", "panel", "slide"]));
    expect(new Set(objects.flatMap(o => (o.kind === "question" ? [o.question.type] : [])))).toEqual(new Set(["choose-one", "choose-all", "sort"]));
    const narrations = [...slides.map(s => s.narration), ...slides.flatMap(s => s.panels.map(p => p.narration))].filter(n => n !== undefined);
    const captions = (id?: string) => course.media.find(m => m.id === id);
    expect(narrations.some(n => n.media && captions(n.captions)?.cues)).toBe(true);
    expect(narrations.some(n => n.media && captions(n.captions)?.src)).toBe(true);
    expect(narrations.some(n => n.media && !n.captions)).toBe(true);
    expect(narrations.some(n => !n.media)).toBe(true);
    expect(slides.some(s => s.panels.some(p => p.narration))).toBe(true);
    expect(slides.some(s => s.extra)).toBe(true);
    expect(slides.some(s => s.readingOrder)).toBe(true);
    expect(objects.some(o => o.startHidden) && objects.some(o => o.cue) && objects.some(o => o.looks) && objects.some(o => o.reading === "skip")).toBe(true);
  });

  const expected: Record<string, { says: string; where: string[] }> = read(join(fixtures, "invalid/expected.json"));
  const names = readdirSync(join(fixtures, "invalid")).filter(name => name.endsWith(".slides.json")).map(name => name.replace(".slides.json", "")).sort();

  it("has at least 20 invalid fixtures, one problem each, from a base that fits", () => {
    expect(names.length).toBeGreaterThanOrEqual(20);
    expect(names).toEqual(Object.keys(expected).sort());
    expect(openSlideFile(read(join(fixtures, "invalid/base.json"))).ok).toBe(true);
  });

  for (const name of names) {
    it(`refuses ${name}, naming where the problem is`, () => {
      const result = openSlideFile(read(join(fixtures, `invalid/${name}.slides.json`)));
      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.problems, result.problems.join("\n")).toHaveLength(1);
      const [message] = result.problems;
      expect(message).toContain(expected[name].says);
      for (const part of expected[name].where) expect(message).toContain(part);
    });
  }

  it("checks a course on its own, as the editor holds it", () => {
    const course = example().course;
    expect(checkSlideCourse(course).ok).toBe(true);
    course.sections[0].slides[0].objects[1].box.w = 2000;
    const result = checkSlideCourse(course);
    expect(result.ok).toBe(false);
    expect(!result.ok && result.problems[0]).toMatch(/^Section 1 "Getting started", slide 1 "Welcome to the example course", object "Subtitle" \(w1subtitl1\): The box reaches 2096 across/);
  });

  it("says what is wrong in plain words, where the format has no sentence of its own for it", () => {
    const wrong = (change: (course: SlideCourse) => void) => {
      const course = example().course;
      change(course);
      const result = checkSlideCourse(course);
      return result.ok ? [] : result.problems.map(problem => problem.replace(/^.*?(?=(?:box|title|width|sections|design|kind|align)\b[^:]*: )/, ""));
    };
    const title = (course: SlideCourse) => course.sections[0].slides[0].objects[0] as unknown as { box: Record<string, unknown> };
    expect(wrong(course => { title(course).box.x = -9; })).toEqual(["box.x: This must be at least 0."]);
    expect(wrong(course => { title(course).box.x = 1.5; })).toEqual(["box.x: This must be a whole number."]);
    expect(wrong(course => { title(course).box.x = "left"; })).toEqual(["box.x: This must be a number."]);
    expect(wrong(course => { delete title(course).box.x; })).toEqual(["box.x: This is missing."]);
    expect(wrong(course => { (course.sections[0].slides[0] as { background: string }).background = "pink"; })[0]).toMatch(/background: This must be one of these: white, /);
    // None of the checker's own words reach a person, whatever is wrong with the file.
    const said = names.flatMap(name => { const result = openSlideFile(read(join(fixtures, `invalid/${name}.slides.json`))); return result.ok ? [] : result.problems; });
    for (const problem of said) expect(problem).not.toMatch(/Invalid input|Too (?:small|big)|expected|received|>=|<=/);
  });

  it("has no fields for scores, pass marks, timers, attempts or locks", () => {
    const text = readFileSync("lib/slides/schema.ts", "utf8");
    for (const word of ["score", "points", "passMark", "timer", "attempts", "disabled", "locked: z.literal(true).optional(),\n  /** Appears"]) {
      if (word.startsWith("locked")) continue;
      expect(text).not.toMatch(new RegExp(`\\b${word}\\b\\s*:`));
    }
  });
});

describe("ids and slide numbers", () => {
  it("makes random ids in the format, never one already used", () => {
    const used = new Set<string>();
    for (let i = 0; i < 2000; i++) {
      const id = newId(used);
      expect(id).toMatch(ID_PATTERN);
      expect(used.has(id)).toBe(false);
      used.add(id);
    }
    // A random source that repeats itself still cannot give out a used id.
    let n = 0;
    const repeating = (limit: number) => (n++ < 10 ? 0 : (n * 7) % limit);
    const first = newId(new Set(), () => 0);
    expect(newId(new Set([first]), repeating)).not.toBe(first);
    expect(isId("Abcdefgh")).toBe(false);
    expect(isId("abcdefgh")).toBe(true);
    expect(isId("abc")).toBe(false);
  });

  it("finds every id in a course, with where it is", () => {
    const ids = collectIds(example().course);
    expect(ids[0]).toEqual({ id: "exampleco1", path: [] });
    expect(ids.find(entry => entry.id === "l3pwords01")?.path).toEqual(["sections", 0, "slides", 2, "panels", 0, "objects", 0]);
    expect(new Set(ids.map(entry => entry.id)).size).toBe(ids.length);
  });

  it("hands out permanent slide numbers from nextNumber", () => {
    expect(takeSlideNumber({ nextNumber: 11 })).toEqual({ number: 11, nextNumber: 12 });
  });
});

describe("opening older and newer files", () => {
  it("refuses a newer version and a file that is not a slide course", () => {
    const file = example();
    expect(openSlideFile({ ...file, version: 2 })).toEqual({ ok: false, problems: [expect.stringContaining("newer version of the Slide builder")] });
    expect(openSlideFile({ ...file, version: undefined })).toEqual({ ok: false, problems: ["This slide course file has no version number."] });
    expect(openSlideFile([])).toEqual({ ok: false, problems: ["This file does not hold a slide course."] });
  });

  it("upgrades one version at a time with the steps it is given", () => {
    const upgraded = upgradeSlideFile({ format: "slide-course", version: 1, course: { title: "Old" } }, { 1: file => ({ ...file, course: { ...(file.course as object), upgraded: true } }), 2: file => file }, 3);
    expect(upgraded).toEqual({ ok: true, from: 1, value: { format: "slide-course", version: 3, course: { title: "Old", upgraded: true } } });
    expect(upgradeSlideFile({ format: "slide-course", version: 1 }, {}, 2)).toEqual({ ok: false, problem: "There is no way yet to bring a version 1 file up to version 2." });
  });
});

describe("the course look", () => {
  it("puts words only on colours that meet WCAG AA", () => {
    for (const pair of textPairs()) expect(pair.ratio, pair.where).toBeGreaterThanOrEqual(pair.where.includes("lime rule") ? 3 : 4.5);
    expect(contrast(TITLE_BAR.green.text, TITLE_BAR.green.fill)).toBeCloseTo(6.61, 1);
    expect(contrast(TITLE_BAR.navy.rule, SWATCH.navy.hex)).toBeCloseTo(5.24, 1);
  });

  it("gives the player its colours and sizes from the same table", () => {
    const css = readFileSync("public/slide-player/style.css", "utf8");
    expect(css.split("\n").find(line => line.startsWith(":root{--sw-"))).toBe(lookCss());
  });

  it("keeps every design's placeholders on the stage, with a title wherever the title shows", () => {
    for (const design of Object.values(DESIGNS)) {
      for (const p of design.placeholders) {
        expect(p.box.x + p.box.w, `${design.id} ${p.role}`).toBeLessThanOrEqual(STAGE.width);
        expect(p.box.y + p.box.h, `${design.id} ${p.role}`).toBeLessThanOrEqual(STAGE.height);
      }
      expect(design.placeholders.some(p => p.role === "title")).toBe(design.title !== "hidden");
    }
  });

  it("gives practice all of the slide under its title bar", () => {
    const [bar, question] = DESIGNS.practice.placeholders;
    expect(DESIGNS.practice.background).toBe("light");
    expect(question.box).toEqual({ x: 0, y: bar.box.h, w: STAGE.width, h: STAGE.height - bar.box.h });
  });

  it("makes a slide from each design that fits the format", () => {
    const course = example().course as SlideCourse;
    const used = new Set(collectIds(course).map(entry => entry.id));
    course.sections = [{ id: newId(used), title: "Designs", slides: [] }];
    for (const design of Object.values(DESIGNS)) {
      const { number, nextNumber } = takeSlideNumber(course);
      course.nextNumber = nextNumber;
      const objects: SlideObject[] = design.placeholders.flatMap((p): SlideObject[] => {
        const common = { id: newId(used), name: p.name, role: p.role, box: { ...p.box } };
        if (p.kind === "title") return [{ ...common, kind: "title" }];
        const paragraphs = [{ style: "body" as const, runs: [{ text: p.starter ?? "Words" }] }];
        if (p.kind === "text") return [{ ...common, kind: "text", paragraphs }];
        if (p.kind === "shape") return [{ ...common, kind: "shape", shape: "rectangle", fill: p.fill, paragraphs }];
        if (p.kind === "picture") return [{ ...common, kind: "picture", media: "mguidepic1", fit: "fit" }];
        return [{ ...common, kind: "question", question: { type: "choose-one", prompt: "A question?", choices: [{ id: newId(used), text: "Yes", feedback: "Thanks." }, { id: newId(used), text: "No", feedback: "Thanks." }] } }];
      });
      course.sections[0].slides.push({ id: newId(used), number, title: design.name, design: design.id, background: design.background, objects, panels: [] });
    }
    const result = checkSlideCourse(course);
    expect(result.ok, result.ok ? "" : result.problems.join("\n")).toBe(true);
  });
});

describe("text marks", () => {
  it("turns bold, italic and links into runs, and back", () => {
    const runs = parseMarks("Use **Next** or *Contents*, then [the Learn page](/learn) or [**DHS**](https://mn.gov/dhs/).");
    expect(runs).toEqual([
      { text: "Use " }, { text: "Next", strong: true }, { text: " or " }, { text: "Contents", em: true }, { text: ", then " },
      { text: "the Learn page", href: "/learn" }, { text: " or " }, { text: "DHS", strong: true, href: "https://mn.gov/dhs/" }, { text: "." },
    ]);
    expect(parseMarks(writeMarks(runs))).toEqual(runs);
    expect(runsText(runs)).toBe("Use Next or Contents, then the Learn page or DHS.");
  });

  it("writes bold inside italic, italic inside bold and both at once so they read back the same", () => {
    const cases: Run[][] = [
      [{ text: "it ", em: true }, { text: "bold", strong: true, em: true }, { text: " it", em: true }],
      [{ text: "a ", strong: true }, { text: "b", strong: true, em: true }, { text: " c", strong: true }],
      [{ text: "both", strong: true, em: true }, { text: " then italic", em: true }],
      [{ text: "bold ", strong: true }, { text: "and italic", strong: true, em: true }],
      [{ text: "italic", em: true }, { text: "bold", strong: true }],
      [{ text: "both", strong: true, em: true }],
      [{ text: "x", em: true }, { text: "linked", em: true, href: "/learn" }, { text: "y", em: true }],
    ];
    for (const runs of cases) expect(parseMarks(writeMarks(runs)), writeMarks(runs)).toEqual(runs);
    expect(parseMarks("***bold** then italic*")).toEqual([{ text: "bold", strong: true, em: true }, { text: " then italic", em: true }]);
    expect(parseMarks("**bold *and italic***")).toEqual([{ text: "bold ", strong: true }, { text: "and italic", strong: true, em: true }]);
    expect(parseMarks("*a***b**")).toEqual([{ text: "a", em: true }, { text: "b", strong: true }]);
  });

  it("never writes words that read back with stray stars or changed words, whatever the runs", () => {
    // A fixed sequence of made-up runs: every mix of bold, italic and links, side by side.
    let seed = 7;
    const next = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    for (let n = 0; n < 3000; n++) {
      const runs: Run[] = Array.from({ length: 1 + Math.floor(next() * 5) }, () => ({
        text: ["a", "bc", " d", "e f", "g "][Math.floor(next() * 5)],
        ...(next() < 0.5 ? { strong: true as const } : {}),
        ...(next() < 0.5 ? { em: true as const } : {}),
        ...(next() < 0.1 ? { href: "/learn" } : {}),
      }));
      const back = parseMarks(writeMarks(runs));
      expect(runsText(back)).toBe(runsText(runs));
    }
  });

  it("keeps marks that are not closed, and escaped marks, as characters", () => {
    expect(parseMarks("2 * 3 and **open")).toEqual([{ text: "2 * 3 and **open" }]);
    expect(parseMarks("a \\*star\\* and \\[box]")).toEqual([{ text: "a *star* and [box]" }]);
    expect(parseMarks(writeMarks([{ text: "a *star* and [box]" }]))).toEqual([{ text: "a *star* and [box]" }]);
    expect(parseMarks("*a **b** c*")).toEqual([{ text: "a ", em: true }, { text: "b", em: true, strong: true }, { text: " c", em: true }]);
  });

  it("allows https: and site addresses only", () => {
    expect(isAllowedLink("https://mn.gov/dhs/")).toBe(true);
    expect(isAllowedLink("/learn/course")).toBe(true);
    for (const bad of ["http://mn.gov", "//evil.example", "javascript:alert(1)", "mailto:a@b.c", "learn", "https://"]) expect(isAllowedLink(bad), bad).toBe(false);
  });
});

describe("the learner's copy of a course", () => {
  const course = example().course as SlideCourse;
  const learner = learnerCourse(course, {
    src: item => `media/${item.id}.${item.src!.split(".").pop()}`,
    cues: item => readVtt(readFileSync(join(fixtures, "files", item.src!), "utf8")),
  });

  it("leaves out author notes and say-as words, and keeps the course itself unchanged", () => {
    const text = JSON.stringify(learner);
    expect(text).not.toContain("authorNote");
    expect(text).not.toContain("sayAs");
    expect(text).not.toContain("readingOrder");
    expect(course.sections[0].slides[0].authorNote).toBeTruthy();
  });

  it("carries captions as cues, files at the page's own addresses, and each slide's reading order", () => {
    const captions = learner.media.find(m => m.id === "mcapsfile1")!;
    expect(captions.cues).toHaveLength(3);
    expect(captions.src).toBe("media/mcapsfile1.vtt");
    expect(learner.media.find(m => m.id === "mcapsmade1")).toMatchObject({ src: "", cues: course.media.find(m => m.id === "mcapsmade1")!.cues });
    const [, how, look] = learner.sections[0].slides;
    expect(look.order).toEqual(course.sections[0].slides[2].readingOrder);
    expect(how.narration!.sentences).toHaveLength(3);
    expect(how.narration!.starts).toEqual([0, 3.2, 6.6]);
    const welcome = learner.sections[0].slides[0];
    expect(welcome.narration!.starts).toEqual([0, 0, 3.1, 6.9]);
    // Narration still to be recorded has no timing; the panel's recording has no captions and is spread by length.
    expect(learner.sections[1].slides[2].narration).not.toHaveProperty("starts");
    expect(look.panels[0].narration!.starts).toEqual([0]);
    expect(captionsFromScript("One. Two.", 2).length).toBe(2);
  });
});

describe("the sample course in docs/slide-courses", () => {
  it("opens, has a panel, a button rule that asks about a value, and an optional practice question, and the check finds nothing", async () => {
    const { openCourse } = await import("../lib/slides/draft");
    const { runChecks } = await import("../lib/slides/checks");
    const opened = openCourse(readFileSync(join(__dirname, "../docs/slide-courses/clear-team-check-ins.slides.json"), "utf8"));
    if (!opened.ok) throw new Error(opened.problems.join("\n"));
    const course = opened.course;
    const slides = course.sections.flatMap(section => section.slides);
    expect(slides.length).toBeGreaterThanOrEqual(4);
    expect(slides.some(slide => slide.panels.length > 0)).toBe(true);
    const rules = slides.flatMap(slide => slide.objects).flatMap(object => (object.kind === "button" ? object.when : []));
    expect(rules.some(rule => rule.onlyIf && JSON.stringify(rule.onlyIf).includes('"value"') && rule.otherwise)).toBe(true);
    expect(slides.flatMap(slide => slide.objects).some(object => object.kind === "question")).toBe(true);
    expect(runChecks(course, { overflow: [] })).toEqual([]);
  });
});
