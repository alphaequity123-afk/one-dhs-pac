/**
 * Slide numbers that stay with their slides, and button rules that stay sound when what they name goes away
 * (docs/SLIDE-BUILDER.md, "Slide numbers" and "Actions and values").
 *
 * - A learner's saved place is kept by slide number, so a number published once belongs to that slide from then on:
 *   publishing gives each slide the number earlier versions gave it, and a slide new since then a number never used.
 * - In one visit to the editor a number given out is not given again, even after Undo took the slide away.
 * - Deleting a slide, an object or a panel removes the actions that used it, and changes the rules that asked about
 *   it: an "all" condition that can no longer hold leaves its Otherwise, an "any" condition keeps its other tests.
 * - Playing narration needs narration: the slide's for a button on the slide, the panel's or the slide's in a panel.
 */
import { describe, expect, it } from "vitest";
import { allSlides, apply, findSlide, locate, type Applied, type Change } from "../lib/slides/draft";
import { keepPublishedNumbers } from "../lib/slides/ids";
import { checkSlideCourse, type ActionRule, type SlideCourse } from "../lib/slides/schema";
import { exampleCourse } from "./slides-player-scripts";

function seeded(seed = 3) {
  let s = seed;
  return (limit: number) => { s = (s * 1103515245 + 12345) % 2147483648; return s % limit; };
}
const options = (extra: { nextNumber?: number } = {}, seed = 3) => ({ random: seeded(seed), used: new Set<string>(), ...extra });
function ok(result: Applied) {
  if (!result.ok) throw new Error(`Refused: ${result.problem}`);
  expect(checkSlideCourse(result.course).ok).toBe(true);
  return result;
}
const numbers = (course: SlideCourse) => Object.fromEntries(allSlides(course).map(slide => [slide.id, slide.number]));
const rulesOf = (course: SlideCourse, slide: string, object: string): ActionRule[] => {
  const found = locate(findSlide(course, slide)!.slide, object)!.object;
  return found.kind === "button" ? found.when : [];
};

describe("slide numbers kept from version to version", () => {
  it("leaves a course whose numbers already agree unchanged", () => {
    const course = exampleCourse();
    expect(keepPublishedNumbers(course, [course])).toBe(course);
  });

  it("gives a new slide a number never used when its draft number belonged to a published slide", () => {
    // Version 1 had one slide more. The draft was then undone to before that slide and opened again, so the next new
    // slide in the draft took its number too.
    const next = exampleCourse().nextNumber;
    const published = ok(apply(exampleCourse(), { do: "add-slide", design: "title-and-text" }, options())).course;
    const draft = ok(apply(exampleCourse(), { do: "add-slide", design: "title-and-text" }, options({}, 9))).course;
    const added = allSlides(draft).find(slide => !(slide.id in numbers(exampleCourse())))!;
    expect(added.number).toBe(next);
    expect(added.id in numbers(published)).toBe(false);

    const kept = keepPublishedNumbers(draft, [published]);
    expect(kept).not.toBe(draft);
    expect(checkSlideCourse(kept).ok).toBe(true);
    expect(numbers(kept)[added.id]).toBe(next + 1);
    for (const slide of allSlides(exampleCourse())) expect(numbers(kept)[slide.id]).toBe(slide.number);
    expect(kept.nextNumber).toBe(next + 2);
  });

  it("gives a published slide its earlier number back, wherever it moved, and keeps every number different", () => {
    const first = exampleCourse();
    const second = keepPublishedNumbers({ ...first, sections: first.sections.map(section => ({ ...section, slides: section.slides.map(slide => (slide.id === "slidesumm1" ? { ...slide, number: 3 } : slide.id === "slidelook1" ? { ...slide, number: 10 } : slide)) })) }, [first]);
    expect(numbers(second)).toEqual(numbers(first));
    // Every number a version ever used is still taken by its slide in a later version.
    const third = keepPublishedNumbers({ ...second, sections: second.sections.map(section => ({ ...section, slides: section.slides.map(slide => ({ ...slide, number: 1 + allSlides(second).indexOf(slide) })) })) }, [first, second]);
    expect(numbers(third)).toEqual(numbers(first));
  });
});

describe("slide numbers in one visit to the editor", () => {
  it("does not give the number of a slide Undo took away to the next new slide", () => {
    const course = exampleCourse(), next = course.nextNumber;
    const added = ok(apply(course, { do: "add-slide", design: "title-and-text" }, options()));
    expect(allSlides(added.course).find(slide => slide.id === added.created)!.number).toBe(next);
    // Undo goes back to `course`, and to its next number. The editor keeps its floor one higher.
    const again = ok(apply(course, { do: "add-slide", design: "title-and-text" }, options({ nextNumber: next + 1 })));
    expect(allSlides(again.course).find(slide => slide.id === again.created)!.number).toBe(next + 1);
    expect(again.course.nextNumber).toBe(next + 2);
  });
});

describe("rules that name something deleted", () => {
  it("removes the action that went to a deleted slide, and keeps an any-condition's other test", () => {
    const course = exampleCourse();
    const result = ok(apply(course, { do: "delete-slides", slides: ["slidedeep1"] }, options()));
    expect(rulesOf(result.course, "slidecard1", "c4deepbtn1")).toEqual([]);
    expect(rulesOf(result.course, "slideclip1", "v9triedbt1")[0].onlyIf).toEqual({ any: [{ value: "vopened001", is: "at-least", to: 1 }] });
    expect(result.label).toMatch(/1 action that went to it, and changed 1 button rule that asked about it/);
  });

  it("turns a rule whose all-condition can no longer hold into its Otherwise", () => {
    const course = exampleCourse();
    const result = ok(apply(course, { do: "delete-objects", slide: "slidecard1", objects: ["c4showbtn1"] }, options()));
    expect(rulesOf(result.course, "slidecard1", "c4pathbtn1")).toEqual([{ then: [{ do: "change-look", object: "c4pathtxt1", look: "c4looknot1" }] }]);
    expect(result.label).toMatch(/changed 1 button rule/);
  });

  it("drops a rule that did nothing but open a deleted panel", () => {
    const course = exampleCourse();
    const result = ok(apply(course, { do: "delete-panel", slide: "slidelook1", panel: "l3dialog01" } as Change, options()));
    expect(rulesOf(result.course, "slidelook1", "l3opendlg1")).toEqual([]);
  });
});

describe("playing narration", () => {
  const setPlay = (object: string): Change => ({ do: "rules", slide: "slidelook1", object, edit: { op: "set-action", rule: 0, branch: "then", index: 0, action: { do: "play-narration" } } });
  it("lets a button in a panel with narration play it, on a slide that has none", () => {
    const course = exampleCourse();
    expect(findSlide(course, "slidelook1")!.slide.narration).toBeUndefined();
    const result = ok(apply(course, setPlay("l3pmore001"), options()));
    expect(rulesOf(result.course, "slidelook1", "l3pmore001")[0].then).toEqual([{ do: "play-narration" }]);
  });
  it("refuses it for a button on the slide, or in a panel, with no narration to play", () => {
    const course = exampleCourse();
    const onSlide = apply(course, setPlay("l3opendlg1"), options());
    expect(onSlide.ok).toBe(false);
    expect((onSlide as { problem: string }).problem).toMatch(/this slide has none/);
    const inDialog = apply(course, setPlay("l3ddone001"), options());
    expect(inDialog.ok).toBe(false);
    expect((inDialog as { problem: string }).problem).toMatch(/neither this panel nor its slide has any/);
  });
  it("removes the play actions when the narration they play is removed", () => {
    const course = exampleCourse();
    const result = ok(apply(course, { do: "remove-narration", slide: "slideclip1" }, options()));
    expect(rulesOf(result.course, "slideclip1", "v9hearbtn1")).toEqual([]);
  });
});

describe("captions a served page cannot read", () => {
  it("leaves them out of the page the application serves, and stops a package", async () => {
    const { learnerCopy } = await import("../scripts/courses/package/slides");
    const course = exampleCourse();
    const kept = course.media.find(item => item.kind === "captions" && item.src && !item.cues);
    expect(kept).toBeDefined();
    const page = learnerCopy(course, () => undefined, item => item.src ?? "", "leave-out");
    expect(page.media.find(item => item.id === kept!.id)?.cues).toBeUndefined();
    const unreadable = learnerCopy(course, () => new TextEncoder().encode("not captions"), item => item.src ?? "", "leave-out");
    expect(unreadable.media.find(item => item.id === kept!.id)?.cues).toBeUndefined();
    expect(() => learnerCopy(course, () => undefined)).toThrow(/is not there/);
  });
});
