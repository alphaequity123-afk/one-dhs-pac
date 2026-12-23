import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fileNameOf } from "../lib/slides/learner";
import { effectiveOrder } from "../lib/slides/reading-order";
import type { Slide, SlideCourseFile } from "../lib/slides/schema";
import { typeset } from "../scripts/slides/toolkit/kit.mjs";

/**
 * The slide course of the Equity Analysis Toolkit is drawn by scripts/slides/toolkit/ from its storyboard. However a
 * slide is drawn, the storyboard's words stay on it, and its photographs are not worn out.
 */
interface StoryboardSlide {
  id: string; title: string; on_screen: string[]; narration: string;
  practice?: { type: string; prompt: string; items: string[]; feedback: string[]; categories?: string[] };
}
const read = (path: string) => JSON.parse(readFileSync(join(process.cwd(), path), "utf8"));
const storyboard = (read("docs/slide-courses/toolkit-storyboard/storyboard.json") as { lessons: { slides: StoryboardSlide[] }[] }).lessons;
const course = (read("docs/slide-courses/equity-analysis-toolkit.slides.json") as SlideCourseFile).course;
const pairs = storyboard.flatMap((lesson, l) => lesson.slides.map((board, i) => ({ board, slide: course.sections[l].slides[i] })));

/** Where the format keeps words a learner reads. */
const READ = new Set(["text", "label", "prompt", "front", "back", "name", "feedback", "title"]);
/** An object's own name is the author's, not the learner's; a group's name in a sort is read. */
function wordsOn(value: unknown, inGroups = false): string[] {
  if (Array.isArray(value)) return value.flatMap(entry => wordsOn(entry, inGroups));
  if (!value || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([key, entry]) => {
    if (typeof entry === "string") return READ.has(key) && (key !== "name" || inGroups) ? [entry] : [];
    return wordsOn(entry, key === "groups");
  });
}
const shown = (slide: Slide) => [slide.title, ...wordsOn(slide.objects), ...wordsOn(slide.panels)];
/** Words alone: no case, no marks. A drawing may put the parts of one line in several places, so their order is free. */
const tokens = (texts: string[]) => texts.join(" ").replace(/['’‘]/g, "").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
function missing(wanted: string[], there: string[]) {
  const left = new Map<string, number>();
  for (const word of tokens(there)) left.set(word, (left.get(word) ?? 0) + 1);
  return tokens(wanted).filter(word => { const n = left.get(word) ?? 0; left.set(word, n - 1); return n < 1; });
}

describe("the Equity Analysis Toolkit slide course", () => {
  it("has the storyboard's slides, in order", () => {
    expect(course.sections.map(section => section.slides.length)).toEqual(storyboard.map(lesson => lesson.slides.length));
    expect(pairs.map(({ slide }) => slide.title)).toEqual(pairs.map(({ board }) => typeset(board.title)));
    expect(pairs.map(({ slide }) => slide.narration?.script)).toEqual(pairs.map(({ board }) => board.narration));
  });

  it("keeps every word the storyboard puts on a slide", () => {
    // A numbered line is a line of a numbered list, which counts for itself.
    const lines = (board: StoryboardSlide) => board.on_screen.map(line => line.replace(/^\d+\.\s/, ""));
    const lost = pairs.filter(({ board }) => !board.practice).map(({ board, slide }) => ({ id: board.id, words: missing(lines(board), shown(slide)) }));
    expect(lost.filter(slide => slide.words.length)).toEqual([]);
  });

  it("keeps every word of the practice", () => {
    const lost = pairs.flatMap(({ board, slide }) => {
      if (!board.practice) return [];
      const { type, items, feedback, categories = [] } = board.practice;
      // In a sort the storyboard's feedback only names the group each item goes to.
      return [{ id: board.id, words: missing([...items, ...(type === "sorting" ? categories : feedback)], shown(slide)) }];
    });
    expect(lost.filter(slide => slide.words.length)).toEqual([]);
  });

  it("sets quotation marks and apostrophes as print does", () => {
    const straight = pairs.flatMap(({ board, slide }) => shown(slide).filter(text => /['"]/.test(text)).map(text => `${board.id}: ${text}`));
    expect(straight).toEqual([]);
  });

  it("says where a slide stands in its set right after its title", () => {
    const late = pairs.flatMap(({ board, slide }) => {
      const title = slide.objects.findIndex(object => object.kind === "title"), place = slide.objects.findIndex(object => object.name === "Place");
      if (place < 0) return [];
      const order = effectiveOrder(slide);
      return order.indexOf(slide.objects[place].id) === order.indexOf(slide.objects[title].id) + 1 ? [] : [board.id];
    });
    expect(late).toEqual([]);
  });

  it("never shows one photograph on two slides in a row, nor more than twice in a lesson", () => {
    const pages = new Set(course.media.flatMap(item => (item.kind === "picture" && item.src?.includes("planning-sheet") ? [item.id] : [])));
    for (const section of course.sections) {
      const times = new Map<string, number>();
      let before: string[] = [];
      for (const slide of section.slides) {
        const now = slide.objects.flatMap(object => (object.kind === "picture" && !pages.has(object.media) ? [object.media] : []));
        for (const id of now) {
          expect(before, `${section.title}, slide ${slide.number}`).not.toContain(id);
          times.set(id, (times.get(id) ?? 0) + 1);
          expect(times.get(id), `${section.title}, slide ${slide.number}`).toBeLessThanOrEqual(2);
        }
        before = now;
      }
    }
  });

  it("hands over the planning sheet with a button on each of its two slides, under the name the slide shows", () => {
    const given = pairs.filter(({ board }) => ["L14-S14", "L14-S15"].includes(board.id)).map(({ board, slide }) => {
      const button = slide.objects.find(object => object.kind === "button"), action = button?.kind === "button" ? button.when[0].then[0] : undefined;
      const file = course.downloads.find(entry => action?.do === "download" && entry.id === action.file), item = course.media.find(entry => entry.id === file?.media);
      const name = file && fileNameOf(file.title, item?.src);
      return [board.id, button?.kind === "button" && button.label, button?.kind === "button" && button.style, name, shown(slide).includes(name!), item?.src?.endsWith(`/${name}`)];
    });
    expect(given).toEqual([
      ["L14-S14", "Download the Word document", "primary", "Equity-Analysis-Planning-Sheet.docx", true, true],
      ["L14-S15", "Download the PDF", "primary", "Equity-Analysis-Planning-Sheet.pdf", true, true],
    ]);
  });

  it("puts no guess about the people in a photograph into its file name", () => {
    // A package names each picture file by its id, so the id says no more than which picture it is.
    const pictures = course.media.filter(item => item.kind === "picture").map(item => item.id);
    expect(pictures.filter(id => !/^pic(?:cover|photo|people|sheet)\d\d[a-z]?$/.test(id))).toEqual([]);
  });
});

describe("setting the storyboard's quotation marks", () => {
  it("turns each one the way it opens or closes", () => {
    expect(typeset(`"We don't have that data, so we'll skip it."`)).toBe("“We don’t have that data, so we’ll skip it.”");
    expect(typeset(`Program manager: "access for all Minnesotans" and "monitored after launch"`)).toBe("Program manager: “access for all Minnesotans” and “monitored after launch”");
    expect(typeset(`Slogan, blended number, 'monitor later': empty but looks complete`)).toBe("Slogan, blended number, ‘monitor later’: empty but looks complete");
    expect(typeset(`'We'll monitor impacts after launch' is…`)).toBe("‘We’ll monitor impacts after launch’ is…");
    expect(typeset("Smooth Lovin' by Kevin MacLeod")).toBe("Smooth Lovin’ by Kevin MacLeod");
    expect(typeset("Already “set” and it’s fine")).toBe("Already “set” and it’s fine");
  });
});
