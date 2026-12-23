import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as core from "../lib/slides/import-script";
import { checkSlideFile, type Slide, type SlideObject } from "../lib/slides/schema";
import { folderRecordings, importChecked, importScript, KIND_DESIGNS, namedChoice, readScript, reportText, type ScriptSlide } from "../scripts/slides/import-script";
import { playerEntries } from "../scripts/slides/page";

const folder = join(process.cwd(), "tests/fixtures/slides/toolkit-script");
const files = readdirSync(folder).filter(name => name.endsWith(".json")).sort().map(name => join(folder, name));
const lessons = readScript(files);
const scriptSlides = lessons.flatMap(lesson => lesson.slides);
const { file, report } = importChecked(lessons, { title: "Example script course" });
const slides = file.course.sections.flatMap(section => section.slides);
const byScript = new Map(scriptSlides.map((script, n) => [script.id, slides[n]]));
const objectOf = <K extends SlideObject["kind"]>(slide: Slide, kind: K) => slide.objects.find(object => object.kind === kind) as Extract<SlideObject, { kind: K }> | undefined;
const PLACED = ["id", "kind", "title", "on_screen", "narration", "say_as", "reuse_audio", "practice"];

describe("importing a slide-by-slide script", () => {
  it("makes a course that passes every check", () => {
    const checked = checkSlideFile(file);
    expect(checked.ok ? [] : checked.problems).toEqual([]);
  });

  it("makes one section for each lesson and one slide for each script slide, in order", () => {
    expect(file.course.sections.map(section => section.title)).toEqual(lessons.map(lesson => lesson.title));
    expect(slides.map(slide => slide.title)).toEqual(scriptSlides.map(script => script.title));
    expect(slides.map(slide => slide.number)).toEqual(slides.map((_, n) => n + 1));
    expect(file.course.nextNumber).toBe(slides.length + 1);
    expect(report).toMatchObject({ sections: lessons.length, slides: scriptSlides.length });
  });

  it("keeps the narration word for word, and how to say it", () => {
    for (const [n, script] of scriptSlides.entries()) {
      expect(slides[n].narration?.script).toBe(script.narration);
      expect(slides[n].narration?.sayAs).toBe(script.say_as);
    }
  });

  it("gives each kind its design, and practice the practice design", () => {
    for (const script of scriptSlides) {
      const slide = byScript.get(script.id)!;
      if (script.id === "L2-S03") expect(slide.design).toBe("title-and-text");
      else if (script.practice) expect(slide.design).toBe("practice");
      else expect(slide.design).toBe(KIND_DESIGNS[script.kind] ?? "title-and-text");
      expect(objectOf(slide, "title")?.box).toBeTruthy();
    }
    expect(report.designs).toMatchObject({ title: { design: "title", slides: 2 }, content: { design: "title-and-text" }, photo: { design: "text-and-picture" }, summary: { design: "summary" } });
  });

  it("shows the short lines without the title or the practice label", () => {
    const words = (slide: Slide) => objectOf(slide, "text")?.paragraphs.map(p => [p.style, p.runs.map(r => r.text).join("")]);
    expect(words(byScript.get("L1-S01")!)).toEqual([["body", "Lesson 1"], ["body", "Bring equity into the work while it can still change"]]);
    expect(words(byScript.get("L1-S02")!)).toEqual([["list", "Decisions reach people and communities"], ["list", "Earlier is better"]]);
    expect(words(byScript.get("L1-S03")!)).toEqual([["numbered", "See when an analysis helps most"], ["numbered", "Name the people a change affects"], ["numbered", "Plan the next step"]]);
    expect(words(byScript.get("L2-S07")!)).toEqual([["body", "Music by an example composer. Licensed for use in this course."]]);
    for (const slide of slides) expect(JSON.stringify(slide.objects)).not.toMatch(/Optional practice/);
  });

  it("starts the lines the way their design does, and smaller when a slide has many", () => {
    const made = (kind: string, count: number, line = "A line of a few words for this slide") => {
      const slide = { id: "L1-S01", kind, title: "One", on_screen: Array.from({ length: count }, () => line), narration: "Hello." };
      return objectOf(importScript([{ lesson: 1, title: "A lesson", slides: [slide] }]).file.course.sections[0].slides[0], "text")!;
    };
    expect(made("content", 3)).toMatchObject({ size: 40, ruled: true });
    expect(made("summary", 5)).toMatchObject({ size: 40, ruled: true });
    expect(made("photo", 3)).toMatchObject({ size: 36, ruled: true });
    expect(made("title", 1)).toMatchObject({ size: "large" });
    expect(made("content", 8)).toMatchObject({ size: 36, ruled: true });
    expect(made("content", 9)).toMatchObject({ size: "large", ruled: true });
    // More than even small rows hold: plain paragraphs of body text, as before.
    expect(made("content", 16)).not.toHaveProperty("size");
    expect(made("content", 16)).not.toHaveProperty("ruled");
    expect(made("content", 3, "A line of many words. ".repeat(8).trim())).toMatchObject({ size: 36, ruled: true });
  });

  it("turns multiple choice into a question, with the answer that fits", () => {
    const first = objectOf(byScript.get("L1-S04")!, "question")!.question;
    expect(first.type).toBe("choose-one");
    if (first.type !== "choose-one") return;
    expect(first.prompt).toBe("When does an analysis help most?");
    expect(first.choices.map(c => [c.text, c.fits ?? false])).toEqual([["After the decision is announced.", false], ["While the design can still change.", true], ["Only when someone raises a concern.", false]]);
    expect(first.choices[0].feedback).toBe("By then, the analysis can describe a choice but not change it.");
    // "multiple_choice", with the answer named only in the note.
    const second = objectOf(byScript.get("L1-S05")!, "question")!.question;
    expect(second.type === "choose-one" && second.choices.map(c => c.fits ?? false)).toEqual([false, true]);
    expect(report.notes).toContainEqual(expect.objectContaining({ slide: "L1-S05", note: expect.stringContaining("read from the script's note") }));
  });

  it("reads the answer a note names", () => {
    expect(namedChoice("The strongest answer is the second choice.")).toBe(1);
    expect(namedChoice("Best answer: choice 3 (its feedback begins 'Yes.')")).toBe(2);
    expect(namedChoice("The first choice is the best answer.")).toBe(0);
    expect(namedChoice("Optional practice: no score.")).toBeNull();
  });

  it("turns sorting into a sort question, with the groups in order", () => {
    const sort = objectOf(byScript.get("L1-S06")!, "question")!.question;
    expect(sort.type).toBe("sort");
    if (sort.type !== "sort") return;
    expect(sort.groups.map(g => g.name)).toEqual(["Real change", "Promise to monitor"]);
    expect(sort.items.map(item => [item.text, sort.groups.find(g => g.id === item.group)!.name])).toEqual([
      ["Keep the phone line open from launch.", "Real change"], ["Review problems after launch.", "Promise to monitor"], ["Add an interpreter at every session.", "Real change"],
    ]);
  });

  it("turns flip cards into reveal cards, from items and feedback or from Front and Back", () => {
    expect(objectOf(byScript.get("L1-S07")!, "cards")!.cards.map(c => [c.front, c.back])).toEqual([
      ["A short timeline", "A short timeline alone does not make a scan enough."],
      ["Leadership approval", "Leadership matters, and so do the people who carry the change."],
    ]);
    const cards = objectOf(byScript.get("L2-S02")!, "cards")!;
    expect(cards.prompt).toBe("Review each card.");
    expect(cards.cards.map(c => c.front)).toEqual(["Results and outcomes", "Naming groups"]);
    expect(report.practice).toEqual({ questions: 2, sorts: 1, cards: 2, notPlaced: 1 });
  });

  it("keeps practice it cannot place in the author note, and says so", () => {
    const slide = byScript.get("L2-S03")!;
    expect(slide.objects.some(o => o.kind === "question" || o.kind === "cards")).toBe(false);
    expect(objectOf(slide, "text")!.paragraphs[0].runs[0].text).toBe("Decide which pile each statement belongs in.");
    expect(slide.authorNote).toContain(`practice: ${JSON.stringify(scriptSlides.find(s => s.id === "L2-S03")!.practice)}`);
    expect(report.notes).toContainEqual(expect.objectContaining({ slide: "L2-S03", note: expect.stringContaining("Practice not placed") }));
  });

  it("uses a recording the script names when the file is there, with captions made from the script", () => {
    const slide = byScript.get("L1-S01")!;
    const audio = file.course.media.find(m => m.id === slide.narration?.media)!;
    expect(audio).toMatchObject({ kind: "audio", src: "/audio/organizational-culture/c1.mp3", type: "audio/mpeg" });
    expect(audio.seconds).toBeCloseTo(10.416, 1);
    const captions = file.course.media.find(m => m.id === slide.narration?.captions)!;
    expect(captions.kind).toBe("captions");
    expect(captions.cues!.map(c => c.text.replace(/\n/g, " ")).join(" ")).toBe(scriptSlides[0].narration);
    expect(slide.narration?.captionsChecked).toBeUndefined();
    // Named but not there: noted, never guessed.
    const missing = byScript.get("L2-S01")!;
    expect(missing.narration?.media).toBeUndefined();
    expect(missing.authorNote).toContain("reuse_audio: intros/lesson-02-intro.mp3 (not found)");
    expect(report.recordings).toEqual({ found: 1, toAdd: 1, none: scriptSlides.length - 2 });
  });

  it("keeps every field with no place on a slide in the author note and the report", () => {
    for (const script of scriptSlides as ScriptSlide[]) {
      const slide = byScript.get(script.id)!;
      expect(slide.authorNote).toMatch(new RegExp(`^From script slide ${script.id} \\(${script.kind}\\)\\.`));
      for (const [field, value] of Object.entries(script)) {
        if (PLACED.includes(field)) continue;
        expect(slide.authorNote).toContain(`${field}: ${typeof value === "string" ? value : JSON.stringify(value)}`);
        expect(report.kept[field]).toContain(script.id);
      }
    }
    expect(report.kept.timing).toEqual(["L2-S06"]);
    const text = reportText(report, file.course.title);
    for (const field of Object.keys(report.kept)) expect(text).toContain(`- ${field}: `);
    for (const entry of report.notes) expect(text).toContain(`- ${entry.slide}, ${entry.title}: ${entry.note}`);
  });

  it("makes the same course from the same script, with readable ids", () => {
    expect(JSON.stringify(importScript(lessons, { title: "Example script course" }).file)).toBe(JSON.stringify(importScript(lessons, { title: "Example script course" }).file));
    expect(byScript.get("L1-S03")!.id).toBe("slidel1s03");
    expect(file.course.sections.map(section => section.id)).toEqual(["lesson01", "lesson02"]);
  });

  it("makes a course the player can package", () => {
    const names = playerEntries(file, { scorm: true }).map(entry => entry.name);
    expect(names).toEqual(expect.arrayContaining(["index.html", "imsmanifest.xml", "slide-player/course-data.js", `media/${byScript.get("L1-S01")!.narration!.media}.mp3`]));
  });

  it("writes the course and the report from the command line", () => {
    const out = mkdtempSync(join(tmpdir(), "slide-import-"));
    try {
      const run = spawnSync(process.execPath, ["scripts/slides/import-script.ts", ...files, "--out", join(out, "course.slides.json"), "--report", join(out, "report.md"), "--title", "Example script course"], { encoding: "utf8" });
      expect(run.status, run.stderr).toBe(0);
      expect(JSON.parse(readFileSync(join(out, "course.slides.json"), "utf8"))).toEqual(file);
      expect(readFileSync(join(out, "report.md"), "utf8")).toBe(reportText(report, "Example script course"));
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  });

  describe("the importer itself, which reads no file", () => {
    it("lists the recordings a script names, once each", () => {
      expect(core.recordingsNamed(lessons)).toEqual(["audio/organizational-culture/c1.mp3", "intros/lesson-02-intro.mp3"]);
      expect(core.recordingsNamed([])).toEqual([]);
    });

    it("asks the caller's lookup for each recording, and uses what it answers", () => {
      const asked: string[] = [];
      const made = core.importChecked(lessons, {
        title: "Example script course",
        recording: name => {
          asked.push(name);
          return name === "intros/lesson-02-intro.mp3" ? { src: "bucket:0f5d7c1e9a3b24680f5d7c1e9a3b24680f5d7c1e9a3b24680f5d7c1e9a3b2468.m4a", type: "audio/mp4", bytes: 4321, seconds: 6.5 } : null;
        },
      });
      expect(asked).toEqual(["audio/organizational-culture/c1.mp3", "intros/lesson-02-intro.mp3"]);
      const made2 = made.file.course.sections.flatMap(section => section.slides);
      const found = made2[scriptSlides.findIndex(script => script.id === "L2-S01")], missing = made2[0];
      expect(made.file.course.media.find(m => m.id === found.narration?.media)).toEqual({ id: found.narration!.media, kind: "audio", src: "bucket:0f5d7c1e9a3b24680f5d7c1e9a3b24680f5d7c1e9a3b24680f5d7c1e9a3b2468.m4a", type: "audio/mp4", bytes: 4321, seconds: 6.5 });
      expect(made.file.course.media.find(m => m.id === found.narration?.captions)!.cues!.at(-1)!.end).toBeCloseTo(6.5, 3);
      expect(missing.narration?.media).toBeUndefined();
      expect(missing.authorNote).toContain("reuse_audio: audio/organizational-culture/c1.mp3 (not found)");
      expect(made.report.recordings).toEqual({ found: 1, toAdd: 1, none: scriptSlides.length - 2 });
    });

    it("with no lookup, notes every named recording as one to add", () => {
      const made = core.importChecked(lessons, { title: "Example script course" });
      expect(made.file.course.media).toEqual([]);
      expect(made.report.recordings).toEqual({ found: 0, toAdd: 2, none: scriptSlides.length - 2 });
      expect(made.report.notes.filter(entry => entry.note.startsWith("Recording to add:")).map(entry => entry.slide)).toEqual(["L1-S01", "L2-S01"]);
    });

    it("makes the course the command line makes, given the lookup the command line uses", () => {
      const lookup = folderRecordings(join(process.cwd(), "public"));
      expect(core.importChecked(lessons, { title: "Example script course", recording: lookup })).toEqual({ file, report });
      expect(lookup("audio/organizational-culture/c1.mp3")).toMatchObject({ src: "/audio/organizational-culture/c1.mp3", type: "audio/mpeg" });
      // Never outside the folder, and only a recording.
      expect(lookup("../package.json")).toBeNull();
      expect(lookup("images/dhs-logo.png")).toBeNull();
      expect(lookup("audio/organizational-culture/not-there.mp3")).toBeNull();
    });

    it("tells a script lesson from anything else", () => {
      expect(lessons.every(core.isScriptLesson)).toBe(true);
      for (const not of [null, "lesson", {}, { title: "A lesson" }, { title: "A lesson", slides: [{ id: "a", title: "A slide" }] }]) expect(core.isScriptLesson(not)).toBe(false);
    });
  });
});
