import { describe, expect, it } from "vitest";
import type { LearnerCourse, LearnerSlide } from "../lib/slides/learner";
import type { ActionRule, Condition, SlideObject } from "../lib/slides/schema";
import { exampleLearner, loadPlayer } from "./slides-player-scripts";

type Visit = { values: Map<string, unknown>; shown: Set<string>; looks: Map<string, string>; selected: Set<string>; opened: Set<string>; viewed: Set<string> };
type Place = { slides: string[]; index: number; cameFrom?: string | null };
type Effect = { kind: string; [key: string]: unknown };
type Engine = {
  newVisit(course: LearnerCourse): Visit;
  valueOf(visit: Visit, id: string, place?: Place): unknown;
  valueWords(value: unknown): string;
  conditionHolds(condition: Condition | undefined, visit: Visit, place?: Place): boolean;
  selectButton(button: { id: string; when: ActionRule[] }, visit: Visit, place: Place): Effect[];
  isShown(object: SlideObject, visit: Visit): boolean;
  currentLook(object: SlideObject, visit: Visit): { id: string } | undefined;
  marksViewed(button: { when: ActionRule[] }): boolean;
  markableIds(course: LearnerCourse): string[];
  courseOrder(course: LearnerCourse): { slides: string[]; main: string[]; numbers: Map<string, number> };
  allViewed(main: string[], viewed: Set<string>): boolean;
  sentenceAt(starts: number[] | undefined, seconds: number): number;
  cueAt(cues: { start: number; end: number; text: string }[], seconds: number): { text: string } | undefined;
  clock(seconds: number): string;
};

const engine = loadPlayer<Engine>(["newVisit", "valueOf", "valueWords", "conditionHolds", "selectButton", "isShown", "currentLook", "marksViewed", "markableIds", "courseOrder", "allViewed", "sentenceAt", "cueAt", "clock"]);
const course = exampleLearner();
const slides: LearnerSlide[] = course.sections.flatMap(section => section.slides);
const order = engine.courseOrder(course);
const slideNamed = (id: string) => slides.find(slide => slide.id === id)!;
const objectNamed = (slide: string, id: string) => {
  const found = [...slideNamed(slide).objects, ...slideNamed(slide).panels.flatMap(panel => panel.objects)].find(object => object.id === id)!;
  return found as Extract<SlideObject, { kind: "button" }>;
};
const placeOf = (slide: string, cameFrom: string | null = null): Place => ({ slides: order.slides, index: order.slides.indexOf(slide), cameFrom });
const kinds = (effects: Effect[]) => effects.map(effect => effect.kind);

describe("values", () => {
  it("start from the course and last only for this visit", () => {
    const visit = engine.newVisit(course);
    expect(engine.valueOf(visit, "vreadyyes1")).toBe(false);
    expect(engine.valueOf(visit, "vopened001")).toBe(0);
    engine.selectButton(objectNamed("slidecard1", "c4showbtn1"), visit, placeOf("slidecard1"));
    expect(engine.valueOf(visit, "vreadyyes1")).toBe(true);
    expect(engine.valueOf(visit, "vchoice001")).toBe("the hidden note");
    expect(engine.valueOf(engine.newVisit(course), "vreadyyes1")).toBe(false);
  });

  it("include the slide's number, the number of slides and the slides viewed", () => {
    const visit = engine.newVisit(course);
    visit.viewed.add("slidewelc1").add("slidehow01");
    const place = placeOf("slidehow01");
    expect([engine.valueOf(visit, "slidenumber", place), engine.valueOf(visit, "slidecount", place), engine.valueOf(visit, "slidesviewed", place)]).toEqual([2, 19, 2]);
  });

  it("read as words", () => {
    expect([engine.valueWords(true), engine.valueWords(false), engine.valueWords(3), engine.valueWords(2.456), engine.valueWords("text"), engine.valueWords(undefined)]).toEqual(["Yes", "No", "3", "2.46", "text", ""]);
  });

  it("add, set and switch", () => {
    const visit = engine.newVisit(course);
    const switcher = objectNamed("slidedeep1", "d5switch01");
    engine.selectButton(switcher, visit, placeOf("slidedeep1"));
    expect(visit.values.get("vreadyyes1")).toBe(true);
    engine.selectButton(switcher, visit, placeOf("slidedeep1"));
    expect(visit.values.get("vreadyyes1")).toBe(false);
    const show = objectNamed("slidecard1", "c4showbtn1");
    engine.selectButton(show, visit, placeOf("slidecard1"));
    engine.selectButton(show, visit, placeOf("slidecard1"));
    expect(visit.values.get("vopened001")).toBe(2);
  });
});

describe("conditions", () => {
  const visit = engine.newVisit(course);
  it("test values, selected buttons, opened panels and viewed slides", () => {
    expect(engine.conditionHolds(undefined, visit)).toBe(true);
    expect(engine.conditionHolds({ all: [{ value: "vopened001", is: "at-least", to: 0 }, { value: "vopened001", is: "at-most", to: 0 }] }, visit)).toBe(true);
    expect(engine.conditionHolds({ all: [{ value: "vopened001", is: "at-least", to: 1 }] }, visit)).toBe(false);
    expect(engine.conditionHolds({ any: [{ value: "vchoice001", is: "not-equal", to: "x" }, { slide: "slidedeep1", was: "viewed" }] }, visit)).toBe(true);
    expect(engine.conditionHolds({ any: [{ object: "c4showbtn1", was: "selected" }, { panel: "l3panel001", was: "opened" }] }, visit)).toBe(false);
    visit.opened.add("l3panel001");
    expect(engine.conditionHolds({ any: [{ object: "c4showbtn1", was: "selected" }, { panel: "l3panel001", was: "opened" }] }, visit)).toBe(true);
    expect(engine.conditionHolds({ all: [{ value: "vchoice001", is: "at-least", to: "a" }] }, visit)).toBe(true);
    expect(engine.conditionHolds({ all: [{ value: "vchoice001", is: "at-least", to: 3 }] }, visit)).toBe(false);
  });
});

describe("actions", () => {
  it("show an object that started hidden", () => {
    const visit = engine.newVisit(course);
    const hidden = objectNamed("slidecard1", "c4hidden01") as unknown as SlideObject;
    expect(engine.isShown(hidden, visit)).toBe(false);
    const effects = engine.selectButton(objectNamed("slidecard1", "c4showbtn1"), visit, placeOf("slidecard1"));
    expect(kinds(effects)).toEqual(["show", "value", "value", "value"]);
    expect(engine.isShown(hidden, visit)).toBe(true);
    expect(visit.selected.has("c4showbtn1")).toBe(true);
  });

  it("pick the words a value condition asks for, and the other words when it fails", () => {
    const visit = engine.newVisit(course);
    const path = objectNamed("slidecard1", "c4pathbtn1");
    const words = objectNamed("slidecard1", "c4pathtxt1") as unknown as SlideObject;
    expect(engine.selectButton(path, visit, placeOf("slidecard1"))).toEqual([{ kind: "look", object: "c4pathtxt1" }]);
    expect(engine.currentLook(words, visit)?.id).toBe("c4looknot1");
    engine.selectButton(objectNamed("slidecard1", "c4showbtn1"), visit, placeOf("slidecard1"));
    engine.selectButton(path, visit, placeOf("slidecard1"));
    expect(engine.currentLook(words, visit)?.id).toBe("c4lookrdy1");
  });

  it("read every condition before the button's own actions change anything", () => {
    const visit = engine.newVisit(course);
    const find = objectNamed("slidelook1", "l3findbtn1");
    engine.selectButton(find, visit, placeOf("slidelook1"));
    expect(visit.looks.get("l3found001")).toBe("l3looknot1");
    engine.selectButton(objectNamed("slidelook1", "l3openpnl1"), visit, placeOf("slidelook1"));
    expect(visit.opened.has("l3panel001")).toBe(true);
    expect(kinds(engine.selectButton(find, visit, placeOf("slidelook1")))).toEqual(["look", "look"]);
    expect([visit.looks.get("l3found001"), visit.looks.get("l3findbtn1")]).toEqual(["l3lookfnd1", "l3lookagn1"]);
  });

  it("change a look back to normal", () => {
    const visit = engine.newVisit(course);
    visit.looks.set("v9triedtx1", "v9looktry1");
    engine.selectButton(objectNamed("slideclip1", "v9triedbt1"), visit, placeOf("slideclip1"));
    expect(visit.looks.has("v9triedtx1")).toBe(false);
    visit.viewed.add("slidedeep1");
    engine.selectButton(objectNamed("slideclip1", "v9triedbt1"), visit, placeOf("slideclip1"));
    expect(visit.looks.get("v9triedtx1")).toBe("v9looktry1");
  });

  it("go to a slide, the next slide or the one the learner came from, and stop there", () => {
    const visit = engine.newVisit(course);
    const deeper = objectNamed("slidecard1", "c4deepbtn1");
    expect(engine.selectButton(deeper, visit, placeOf("slidecard1"))).toEqual([{ kind: "go-to", slide: "slidedeep1" }]);
    const back = objectNamed("slidedeep1", "d5backbtn1");
    expect(engine.selectButton(back, visit, placeOf("slidedeep1", "slidecard1"))).toEqual([{ kind: "go-to", slide: "slidecard1" }]);
    expect(engine.selectButton(back, visit, placeOf("slidedeep1"))).toEqual([{ kind: "go-to", slide: "slidecard1" }]);
    expect(engine.selectButton(objectNamed("slideclip1", "v9nextbtn1"), visit, placeOf("slideclip1"))).toEqual([{ kind: "go-to", slide: "slidesumm1" }]);
    expect(engine.selectButton({ id: "lastbutton", when: [{ then: [{ do: "go-to", slide: "next" }, { do: "show", object: "never" }] }] }, visit, placeOf("slidesumm1"))).toEqual([{ kind: "end" }]);
    expect(visit.shown.has("never")).toBe(false);
  });

  it("open and close panels, and play narration", () => {
    const visit = engine.newVisit(course);
    expect(engine.selectButton(objectNamed("slidelook1", "l3opendlg1"), visit, placeOf("slidelook1"))).toEqual([{ kind: "open-panel", panel: "l3dialog01" }]);
    expect(engine.selectButton(objectNamed("slidelook1", "l3ddone001"), visit, placeOf("slidelook1"))).toEqual([{ kind: "close-panel" }]);
    expect(engine.selectButton(objectNamed("slideclip1", "v9hearbtn1"), visit, placeOf("slideclip1"))).toEqual([{ kind: "play-narration" }]);
  });
});

describe("Viewed marks and completion", () => {
  it("mark buttons that open, show or go somewhere, and every reveal card", () => {
    const button = (id: string) => objectNamed(...(id.startsWith("l3") ? ["slidelook1", id] : id.startsWith("c4") ? ["slidecard1", id] : id.startsWith("d5") ? ["slidedeep1", id] : ["slideclip1", id]) as [string, string]);
    for (const id of ["l3openpnl1", "l3opendlg1", "c4showbtn1", "c4deepbtn1"]) expect(engine.marksViewed(button(id)), id).toBe(true);
    for (const id of ["l3findbtn1", "c4pathbtn1", "d5switch01", "d5backbtn1", "v9nextbtn1", "v9hearbtn1"]) expect(engine.marksViewed(button(id)), id).toBe(false);
    expect(engine.markableIds(course)).toEqual(["l3openpnl1", "l3opendlg1", "c4showbtn1", "c4deepbtn1", "c4cardone1", "c4cardtwo1", "c4cardthr1"]);
  });

  it("is complete once every slide on the main path is viewed; extra slides are not needed", () => {
    expect(order.main).not.toContain("slidedeep1");
    expect(order.main).toHaveLength(9);
    const viewed = new Set(order.main.slice(0, -1));
    expect(engine.allViewed(order.main, viewed)).toBe(false);
    viewed.add(order.main.at(-1)!);
    expect(engine.allViewed(order.main, viewed)).toBe(true);
  });
});

describe("narration timing", () => {
  it("finds the sentence and caption at a time", () => {
    expect([0, 3.1, 3.2, 6.6, 9].map(t => engine.sentenceAt([0, 3.2, 6.6], t))).toEqual([0, 0, 1, 2, 2]);
    expect(engine.sentenceAt(undefined, 4)).toBe(0);
    const cues = [{ start: 0, end: 2, text: "One." }, { start: 2.5, end: 4, text: "Two." }];
    expect([1, 2.2, 3].map(t => engine.cueAt(cues, t)?.text)).toEqual(["One.", undefined, "Two."]);
    expect([engine.clock(0), engine.clock(65.9), engine.clock(3725)]).toEqual(["0:00", "1:05", "1:02:05"]);
  });

  it("knows when each sentence of the example's narration starts", () => {
    expect(slideNamed("slidehow01").narration!.starts).toEqual([0, 3.2, 6.6]);
    expect(slideNamed("slidehow01").objects.filter(object => object.cue).map(object => [object.id, object.cue])).toEqual([["h2numbers1", 2], ["h2quote001", 3]]);
  });
});
