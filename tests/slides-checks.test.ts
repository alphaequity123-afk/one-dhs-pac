/**
 * The checks before publishing (lib/slides/checks.ts): a course with one of each problem lists each exactly once, with
 * a field to open; a clean course lists nothing; only pictures, transcripts and captions stop publishing. The links
 * that move the focus are checked in a browser by scripts/slides/check-publishing.mjs.
 */
import { describe, expect, it } from "vitest";
import { WORDS } from "../lib/slides/builder-words";
import { CHECK_KINDS, checkCounts, PACKAGE_WARNING_BYTES, runChecks, STOPS, type CheckItem } from "../lib/slides/checks";
import { checkSlideCourse } from "../lib/slides/schema";
import { AVOIDED_WORDS, avoidedWords } from "../lib/slides/wording";
import { cleanCourse, PROBLEM_OVERFLOW, problemCourse } from "./fixtures/slides/check-courses";
import { readSlideFile } from "../scripts/slides/page";

const kinds = (items: CheckItem[]) => items.map(item => item.kind).sort();

describe("the check fixtures", () => {
  it.each([["clean", cleanCourse()], ["problem", problemCourse()]])("the %s course fits the format", (_name, course) => {
    const checked = checkSlideCourse(course);
    expect(checked.ok ? [] : checked.problems).toEqual([]);
  });
});

describe("checks before publishing", () => {
  it("list nothing for a clean course", () => {
    expect(runChecks(cleanCourse(), { overflow: [] })).toEqual([]);
  });

  it("list each kind of problem exactly once, each with a field to open", () => {
    const items = runChecks(problemCourse(), { overflow: [PROBLEM_OVERFLOW] });
    expect(kinds(items)).toEqual([...CHECK_KINDS].sort());
    for (const item of items) {
      expect(item.target.field, item.key).toMatch(/\S/);
      expect(item.words, item.key).toMatch(/\S/);
      expect(new Set(items.map(entry => entry.key)).size).toBe(items.length);
    }
  });

  it("point each item at the slide, object and field it is about", () => {
    const items = runChecks(problemCourse(), { overflow: [PROBLEM_OVERFLOW] });
    const by = (kind: string) => items.find(item => item.kind === kind)!.target;
    expect(by("picture-description")).toEqual({ tab: "properties", field: "alt", slide: "slidepics01", object: "picnoalt01" });
    expect(by("contrast")).toEqual({ tab: "properties", field: "x", slide: "slidepics01", object: "wordsnavy1" });
    expect(by("contrast-by-eye")).toEqual({ tab: "properties", field: "x", slide: "slidepics01", object: "wordsover1" });
    expect(by("transcript")).toEqual({ tab: "media", field: "media-transcript:mvideo0001" });
    expect(by("captions")).toEqual({ tab: "media", field: "media-captions:mvideo0001" });
    expect(by("captions-unchecked")).toEqual({ tab: "narration", field: "captions-checked", slide: "slidevideo1", narration: "" });
    expect(by("slide-title")).toEqual({ tab: "properties", field: "slide-title", slide: "slidetitle1" });
    expect(by("panel-unopened")).toEqual({ tab: "panels", field: "opened-by:panelalone", slide: "slidetitle1" });
    expect(by("never-shown")).toEqual({ tab: "objects", field: "start-hidden", slide: "slidetitle1", object: "wordshide1" });
    expect(by("link")).toEqual({ tab: "properties", field: "paragraph-0", slide: "slidetitle1", object: "wordshttp1" });
    expect(by("wording")).toEqual({ tab: "properties", field: "paragraph-0", slide: "slidetitle1", object: "wordsavoid" });
    expect(by("button-labels")).toEqual({ tab: "properties", field: "label", slide: "slidetitle1", object: "buttonmore2" });
    expect(by("starter")).toEqual({ tab: "properties", field: "paragraph-0", slide: "slidestart1", object: "wordsstart" });
    expect(by("reading-order")).toEqual({ tab: "reading", field: "reading-automatic", slide: "slidestart1" });
    expect(by("to-add")).toEqual({ tab: "narration", field: "recording", slide: "slidetoadd1", narration: "" });
    expect(by("timed")).toEqual({ tab: "properties", field: "cue", slide: "slidetoadd1", object: "wordstimed" });
    expect(by("overflow")).toEqual({ tab: "properties", field: "h", slide: "slidetoadd1", object: "wordslong1" });
    expect(by("size")).toEqual({ tab: "media", field: "media-list" });
  });

  it("stop publishing only for pictures, transcripts and captions", () => {
    const items = runChecks(problemCourse(), { overflow: [PROBLEM_OVERFLOW] });
    expect([...STOPS].sort()).toEqual(["captions", "picture-description", "transcript"]);
    expect(items.filter(item => item.stops).map(item => item.kind).sort()).toEqual(["captions", "picture-description", "transcript"]);
    expect(checkCounts(items)).toEqual({ stops: 3, advice: CHECK_KINDS.length - 3 });
  });

  it("say where each item is and what to do, in plain words", () => {
    const items = runChecks(problemCourse(), { overflow: [PROBLEM_OVERFLOW] });
    const words = items.map(item => `${item.where}: ${item.words}`).join("\n");
    expect(words).toContain("Slide 3, “Pictures and colors”");
    expect(words).toContain("the contrast of the words is 1.0 to 1. It needs to be at least 4.5 to 1");
    expect(words).toContain("“scenario” in the words of “Avoided word”. Say “example”.");
    expect(words).not.toMatch(/\b(error|invalid|failed|violation)\b/i);
  });

  it("measure contrast from the look: large words need 3 to 1", () => {
    const course = problemCourse();
    const slide = course.sections[0].slides.find(entry => entry.id === "slidepics01")!;
    const navyWords = slide.objects.find(object => object.id === "wordsnavy1")!;
    if (navyWords.kind !== "text") throw new Error("text expected");
    // Ink (#243f52) on navy (#003865) is about 1 to 1: too low even for large words.
    navyWords.paragraphs = [{ style: "heading", runs: [{ text: "A heading on navy" }] }];
    expect(runChecks(course).filter(item => item.kind === "contrast")).toHaveLength(1);
    // On a light blue shape the same words are 9.3 to 1.
    const shape = slide.objects.find(object => object.id === "navyshape1")!;
    if (shape.kind !== "shape") throw new Error("shape expected");
    shape.fill = "light";
    expect(runChecks(course).filter(item => item.kind === "contrast")).toHaveLength(0);
  });

  it("know a picture described in Course media, or marked decorative there, as described", () => {
    const course = problemCourse();
    course.media.find(item => item.id === "mnoalt0001")!.decorative = true;
    expect(runChecks(course).some(item => item.kind === "picture-description")).toBe(false);
  });

  it("warn about packages over 100 MB, and not under", () => {
    const course = cleanCourse();
    course.media[0].bytes = PACKAGE_WARNING_BYTES + 1;
    expect(runChecks(course).map(item => item.kind)).toEqual(["size"]);
  });

  it("stop the example course only for the panel recording it keeps without captions", () => {
    // The example shows every form the format allows, including a recording with no captions yet.
    const stops = runChecks(readSlideFile("tests/fixtures/slides/example.slides.json").course).filter(item => item.stops);
    expect(stops.map(item => item.key)).toEqual(["captions:slidelook1:l3panel001"]);
  });
});

describe("words the program avoids", () => {
  it("are found as whole words, whatever their capitals, with what to say instead", () => {
    expect(avoidedWords("A Scenario for the pilot.").map(found => found.word)).toEqual(["Scenario", "pilot"]);
    expect(avoidedWords("Autopilot and scenarios-free")).toEqual([{ word: "scenarios", instead: "Say “example”." }]);
    const term = ["digital", "twin"];
    expect(avoidedWords(`A ${term.join(" ")}.`).map(found => found.word)).toEqual([term.join(" ")]);
    expect(avoidedWords(`Two ${term.join("-")}s.`).map(found => found.word)).toEqual([`${term.join("-")}s`]);
    expect(avoidedWords("A plain example.")).toEqual([]);
    for (const entry of AVOIDED_WORDS) expect(entry.instead).toMatch(/\.$/);
  });

  it("do not appear in the Slide builder's own words", () => {
    const all: string[] = [];
    const walk = (value: unknown) => {
      if (typeof value === "string") all.push(value);
      else if (typeof value === "function") { try { all.push(String((value as (...args: unknown[]) => unknown)("x", "x", "x", 1, 1))); } catch { /* words with numbers */ } }
      else if (value && typeof value === "object") Object.values(value).forEach(walk);
    };
    walk({ ...WORDS, check: { ...WORDS.check, wording: undefined, places: undefined } });
    expect(all.flatMap(text => avoidedWords(text).map(found => `${found.word}: ${text}`))).toEqual([]);
  });
});
