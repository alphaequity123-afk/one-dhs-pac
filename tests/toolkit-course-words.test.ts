import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { toolkitCourse } from "../lib/courses/schema.ts";
import { avoidedWords } from "../lib/slides/wording.ts";

/** Every piece of writing in a course file, with the place it has there. */
function writing(value: unknown, at = ""): [string, string][] {
  if (typeof value === "string") return [[at, value]];
  if (Array.isArray(value)) return value.flatMap((entry, n) => writing(entry, `${at}[${n}]`));
  if (value && typeof value === "object") return Object.entries(value).flatMap(([key, entry]) => writing(entry, at ? `${at}.${key}` : key));
  return [];
}

describe("the Toolkit course each builder brings", () => {
  // The owner: neither application names an equity director or a division director. The first is an equity professional,
  // the second a manager.
  it.each(["data/courses/equity-analysis-toolkit.json", "docs/slide-courses/equity-analysis-toolkit.slides.json"])("%s names no job title that was ruled out", path => {
    const found = writing(JSON.parse(readFileSync(path, "utf8"))).filter(([, words]) => /\b(?:equity|division) directors?\b|\bequity and inclusion operations consultants?\b/i.test(words));
    expect(found).toEqual([]);
  });

  it("calls a worked example by its name in the program when a course file has one with no answer that works best", () => {
    const course = JSON.parse(readFileSync("data/courses/equity-analysis-toolkit.json", "utf8")) as { lessons: { blocks: { kind: string; options?: { best?: boolean }[] }[] }[] };
    for (const lesson of course.lessons) for (const block of lesson.blocks) if (block.kind === "scenario") for (const option of block.options!) delete option.best;
    const said = toolkitCourse.safeParse(course).error?.issues.map(issue => issue.message) ?? [];
    expect([...new Set(said)]).toEqual(["A worked example needs an answer that works best."]);
  });

  it("has the builder say what to write instead", () => {
    expect(avoidedWords("Ask the Division Director first.")).toEqual([{ word: "Division Director", instead: "Say “manager”." }]);
    expect(avoidedWords("Ask your equity director first.")).toEqual([{ word: "equity director", instead: "Say “equity professional”." }]);
  });
});
