import { describe, expect, it } from "vitest";
import { unnumbered, unnumberedWords } from "@/lib/slides/unnumbered";

describe("learners see no slide numbers or counts", () => {
  it("takes the count off a run of slides and says continued after the first", () => {
    expect(unnumbered("Resources (1 of 2)")).toBe("Resources");
    expect(unnumbered("Resources (2 of 2)")).toBe("Resources, continued");
    expect(unnumbered("What you will practice (part 3 of 3)")).toBe("What you will practice, continued");
    expect(unnumbered("Your choice, part 1")).toBe("Your choice");
    expect(unnumbered("Key terms: cards, part 2")).toBe("Key terms: cards, continued");
    expect(unnumbered("Where it helps, page 2")).toBe("Where it helps, continued");
  });

  it("drops the place from an opening slide's label", () => {
    expect(unnumbered("Lesson 3 of 14")).toBe("Lesson");
    expect(unnumbered("Question 2 of 6")).toBe("Question");
    expect(unnumbered("Part 2 of 9 · CLAS standards 1, 2")).toBe("CLAS standards 1, 2");
  });

  it("leaves other words and numbers as they are", () => {
    expect(unnumbered("Standard 4: Regular workforce and leadership learning.")).toBe("Standard 4: Regular workforce and leadership learning.");
    expect(unnumbered("Two of the three teams met")).toBe("Two of the three teams met");
    expect(unnumbered("Step 6: Accountability")).toBe("Step 6: Accountability");
  });

  it("keeps the spaces at the ends of a run, which part it from the next run", () => {
    expect(unnumbered("A.\u00a0")).toBe("A.\u00a0");
    expect(unnumbered("You chose: ")).toBe("You chose: ");
    expect(unnumbered(" and the next words")).toBe(" and the next words");
    expect(unnumbered("Lesson 3 of 14 ")).toBe("Lesson ");
  });

  it("changes shown words in objects and panels, never the narration", () => {
    const slide = {
      title: "Job aid (2 of 2)",
      objects: [{ kind: "text", paragraphs: [{ style: "body", runs: [{ text: "Lesson 2 of 7" }] }] }, { kind: "button", label: "Resources (1 of 2)" }],
      narration: { script: "Lesson 2 of 7." },
    };
    expect(unnumberedWords(slide)).toEqual({
      title: "Job aid, continued",
      objects: [{ kind: "text", paragraphs: [{ style: "body", runs: [{ text: "Lesson" }] }] }, { kind: "button", label: "Resources" }],
      narration: { script: "Lesson 2 of 7." },
    });
  });
});

describe("the learner's copy of every slide course", () => {
  it("shows no slide numbers or counts in titles, section names or on-screen words", async () => {
    const { readdirSync, readFileSync } = await import("node:fs");
    const { learnerCourse } = await import("@/lib/slides/learner");
    const { openSlideFile } = await import("@/lib/slides/migrate");
    const counted = /\(\s*(?:part\s+)?\d+\s+of\s+\d+\)|,\s*(?:part|page)\s+\d+$|\b(?:Lesson|Part|Question|Step|Card|Slide|Recording)\s+\d+\s+of\s+\d+/i;
    const found: string[] = [];
    for (const name of readdirSync("docs/slide-courses").filter(file => file.endsWith(".slides.json"))) {
      const opened = openSlideFile(JSON.parse(readFileSync(`docs/slide-courses/${name}`, "utf8")));
      if (!opened.ok) continue;
      const copy = learnerCourse(opened.file.course, { src: item => item.src ?? "", cues: () => undefined });
      const shown = JSON.stringify(copy.sections.map(section => ({ title: section.title, slides: section.slides.map(({ narration: _n, panels, ...slide }) => ({ ...slide, panels: panels.map(({ narration: _p, ...panel }) => panel) })) })));
      for (const match of shown.matchAll(/"(?:title|label|text|prompt|heading)":"([^"]*)"/g)) if (counted.test(match[1])) found.push(`${name}: ${match[1]}`);
    }
    expect(found.slice(0, 10)).toEqual([]);
  });
});
