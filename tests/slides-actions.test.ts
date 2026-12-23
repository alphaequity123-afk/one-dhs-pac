/**
 * Actions, conditions and values (docs/SLIDE-BUILDER.md, "Actions and values"): the actions editor's changes write
 * the rules the format expects, and the player's engine runs each action and each kind of test the same way. Also the
 * Values tab (add, rename, start, Used in, Insert a value), extra slides and their "Goes to" words, and the practice
 * question changes.
 */
import { describe, expect, it } from "vitest";
import { addKindName, ADD_KINDS, apply, findSlide, locate, type Applied, type Change, type RuleEdit } from "../lib/slides/draft";
import { parseMarks, writeMarks } from "../lib/slides/inline";
import { learnerCourse, type LearnerCourse } from "../lib/slides/learner";
import {
  ACTION_KINDS, actionKinds, defaultAction, defaultTest, describeAction, describeRule, describeTest, goesTo, readScalar, TEST_KINDS,
  testKinds, valueByName, valueName, valueUses,
} from "../lib/slides/rules";
import { checkSlideCourse, type Action, type ActionRule, type Condition, type SlideCourse, type SlideObject } from "../lib/slides/schema";
import { exampleCourse, loadPlayer } from "./slides-player-scripts";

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
  courseOrder(course: LearnerCourse): { slides: string[]; main: string[] };
};
type Saving = {
  emptyProgress(): { at: string; viewed: Set<string>; marks: Set<string>; places: Map<string, number> };
  courseIndex(course: LearnerCourse): unknown;
  packProgress(progress: unknown, index: unknown): string;
  browserStore(key: string, storage: unknown): { write(at: string, data: string, complete: boolean): boolean };
};
const engine = loadPlayer<Engine>(["newVisit", "valueOf", "valueWords", "conditionHolds", "selectButton", "isShown", "currentLook", "courseOrder"]);
const saving = loadPlayer<Saving>(["emptyProgress", "courseIndex", "packProgress", "browserStore"]);

function seeded(seed = 11) {
  let s = seed;
  return (limit: number) => { s = (s * 1103515245 + 12345) % 2147483648; return s % limit; };
}
const options = () => ({ random: seeded(), used: new Set<string>() });
function ok(result: Applied) {
  if (!result.ok) throw new Error(`Refused: ${result.problem}`);
  expect(checkSlideCourse(result.course).ok).toBe(true);
  return result;
}
function refused(course: SlideCourse, change: Change): string {
  const before = JSON.stringify(course);
  const result = apply(course, change, options());
  expect(result.ok).toBe(false);
  expect(JSON.stringify(course)).toBe(before);
  return (result as { problem: string }).problem;
}

const SLIDE = "slidecard1";
const button = (course: SlideCourse, id: string) => locate(findSlide(course, SLIDE)!.slide, id)!.object as Extract<SlideObject, { kind: "button" }>;
const learner = (course: SlideCourse) => learnerCourse(course, { src: item => `media/${item.id}`, cues: () => [] });
const placeIn = (course: LearnerCourse, slide: string, cameFrom: string | null = null): Place => {
  const order = engine.courseOrder(course);
  return { slides: order.slides, index: order.slides.indexOf(slide), cameFrom };
};
const learnerButton = (course: LearnerCourse, id: string) => {
  for (const section of course.sections) for (const slide of section.slides) {
    const found = [...slide.objects, ...slide.panels.flatMap(panel => panel.objects)].find(object => object.id === id);
    if (found) return found as Extract<SlideObject, { kind: "button" }>;
  }
  throw new Error(`No object ${id}`);
};

/** The example course with a panel and a fresh button on the "Reveal and remember" slide: the button the tests edit. */
function setUp() {
  let course = exampleCourse();
  const panel = ok(apply(course, { do: "add-panel", slide: SLIDE, kind: "panel" }, options()));
  course = panel.course;
  const added = ok(apply(course, { do: "add-object", slide: SLIDE, kind: "button", box: { x: 664, y: 0, w: 320, h: 72 } }, options()));
  return { course: added.course, panel: panel.created!, button: added.created! };
}
const edit = (course: SlideCourse, buttonId: string, rule: RuleEdit) => ok(apply(course, { do: "rules", slide: SLIDE, object: buttonId, edit: rule }, options()));

describe("the actions editor", () => {
  it("offers every kind of action and test the slide can use, with a first choice for each", () => {
    const { course, button: id } = setUp();
    const slide = findSlide(course, SLIDE)!.slide;
    expect(actionKinds(course, slide, id)).toEqual(ACTION_KINDS.filter(kind => kind !== "play-narration"));
    expect(testKinds(course, slide, id)).toEqual(TEST_KINDS);
    expect(defaultAction("show-panel", course, slide)).toEqual({ do: "show-panel", panel: slide.panels[0].id });
    expect(defaultAction("show", course, slide, id)).toEqual({ do: "show", object: "c4hidden01" });
    expect(defaultAction("change-look", course, slide)).toEqual({ do: "change-look", object: "c4pathtxt1", look: "c4lookrdy1" });
    expect(defaultAction("set-value", course, slide)).toEqual({ do: "set-value", value: "vreadyyes1", to: false });
    expect(defaultAction("add-to-value", course, slide)).toEqual({ do: "add-to-value", value: "vopened001", amount: 1 });
    expect(defaultAction("switch-value", course, slide)).toEqual({ do: "switch-value", value: "vreadyyes1" });
    expect(defaultAction("play-narration", course, slide)).toBeNull();
    expect(defaultTest("object", course, slide, id)).toEqual({ object: "c4showbtn1", was: "selected" });
    expect(defaultTest("slide", course, slide)).toEqual({ slide: "slidewelc1", was: "viewed" });
  });

  it("writes each action as the format expects, in order, and moves and removes them", () => {
    const { course: start, panel, button: id } = setUp();
    let course = edit(start, id, { op: "add-rule", action: { do: "show-panel", panel } }).course;
    const actions: Action[] = [
      { do: "close-panel" },
      { do: "go-to", slide: "slidedeep1" },
      { do: "show", object: "c4hidden01" },
      { do: "change-look", object: "c4pathtxt1", look: "c4looknot1" },
      { do: "set-value", value: "vchoice001", to: "a new path" },
      { do: "add-to-value", value: "vopened001", amount: 2 },
      { do: "switch-value", value: "vreadyyes1" },
    ];
    for (const action of actions) course = edit(course, id, { op: "add-action", rule: 0, branch: "then", action }).course;
    expect(button(course, id).when).toEqual([{ then: [{ do: "show-panel", panel }, ...actions] }]);

    const moved = edit(course, id, { op: "move-action", rule: 0, branch: "then", index: 2, by: -1 });
    expect(moved.label).toBe("Button 4: action moved up");
    expect(button(moved.course, id).when[0].then.slice(0, 3).map(action => action.do)).toEqual(["show-panel", "go-to", "close-panel"]);
    const changed = edit(moved.course, id, { op: "set-action", rule: 0, branch: "then", index: 1, action: { do: "go-to", slide: "next" } });
    expect(button(changed.course, id).when[0].then[1]).toEqual({ do: "go-to", slide: "next" });
    let removed = changed.course;
    for (let n = 0; n < actions.length; n++) removed = edit(removed, id, { op: "remove-action", rule: 0, branch: "then", index: 1 }).course;
    expect(button(removed, id).when).toEqual([{ then: [{ do: "show-panel", panel }] }]);
    expect(refused(removed, { do: "rules", slide: SLIDE, object: id, edit: { op: "remove-action", rule: 0, branch: "then", index: 0 } })).toMatch(/keeps at least one action/);
    expect(refused(removed, { do: "rules", slide: SLIDE, object: id, edit: { op: "move-action", rule: 0, branch: "then", index: 0, by: -1 } })).toMatch(/Nothing was changed/);
  });

  it("writes conditions with all or any of the four kinds of test, and Otherwise", () => {
    const { course: start, panel, button: id } = setUp();
    let course = edit(start, id, { op: "add-rule", action: { do: "set-value", value: "vreadyyes1", to: true } }).course;
    course = edit(course, id, { op: "match", rule: 0, match: "all", test: { value: "vopened001", is: "at-least", to: 2 } }).course;
    course = edit(course, id, { op: "add-test", rule: 0, test: { object: "c4showbtn1", was: "selected" } }).course;
    course = edit(course, id, { op: "add-test", rule: 0, test: { panel, was: "opened" } }).course;
    course = edit(course, id, { op: "add-test", rule: 0, test: { slide: "slidehow01", was: "viewed" } }).course;
    course = edit(course, id, { op: "add-action", rule: 0, branch: "otherwise", action: { do: "show", object: "c4hidden01" } }).course;
    expect(button(course, id).when).toEqual([{
      onlyIf: { all: [{ value: "vopened001", is: "at-least", to: 2 }, { object: "c4showbtn1", was: "selected" }, { panel, was: "opened" }, { slide: "slidehow01", was: "viewed" }] },
      then: [{ do: "set-value", value: "vreadyyes1", to: true }],
      otherwise: [{ do: "show", object: "c4hidden01" }],
    }]);
    const any = edit(course, id, { op: "match", rule: 0, match: "any" }).course;
    expect(Object.keys(button(any, id).when[0].onlyIf!)).toEqual(["any"]);
    const changedTest = edit(any, id, { op: "set-test", rule: 0, index: 0, test: { value: "vopened001", is: "at-most", to: 1 } }).course;
    expect((button(changedTest, id).when[0].onlyIf as { any: unknown[] }).any[0]).toEqual({ value: "vopened001", is: "at-most", to: 1 });
    let fewer = changedTest;
    for (let n = 0; n < 3; n++) fewer = edit(fewer, id, { op: "remove-test", rule: 0, index: 1 }).course;
    expect(refused(fewer, { do: "rules", slide: SLIDE, object: id, edit: { op: "remove-test", rule: 0, index: 0 } })).toMatch(/Choose “Always”/);
    const always = edit(fewer, id, { op: "match", rule: 0, match: "always" }).course;
    expect(button(always, id).when).toEqual([{ then: [{ do: "set-value", value: "vreadyyes1", to: true }] }]);
    // Type checks come from the format: a text value cannot be "at least", and a number value cannot be set to words.
    expect(refused(course, { do: "rules", slide: SLIDE, object: id, edit: { op: "set-test", rule: 0, index: 0, test: { value: "vchoice001", is: "at-least", to: 2 } } })).toMatch(/number value/);
    expect(refused(course, { do: "rules", slide: SLIDE, object: id, edit: { op: "set-action", rule: 0, branch: "then", index: 0, action: { do: "set-value", value: "vopened001", to: "many" } } })).toMatch(/is not/);
    expect(refused(course, { do: "rules", slide: SLIDE, object: id, edit: { op: "set-action", rule: 0, branch: "then", index: 0, action: { do: "play-narration" } } })).toMatch(/plays the slide's narration, and this slide has none/);
  });

  it("says every rule in plain words", () => {
    const course = exampleCourse();
    const slide = findSlide(course, SLIDE)!.slide;
    const path = button(course, "c4pathbtn1");
    expect(describeRule(path.when[0], course, slide)).toBe(
      "When the learner selects this, only if all of these are true (“Ready to try” is equal to yes; “Show a hidden note” was selected): change “Path words” to look “Ready”. Otherwise: change “Path words” to look “Not yet”.");
    expect(describeAction({ do: "go-to", slide: "slidedeep1" }, course, slide)).toBe("go to slide 5, “A closer look at timing”");
    expect(describeAction({ do: "add-to-value", value: "vopened001", amount: 1 }, course, slide)).toBe("add 1 to “Notes opened”");
    expect(describeAction({ do: "switch-value", value: "vreadyyes1" }, course, slide)).toBe("switch “Ready to try” between yes and no");
    expect(describeAction({ do: "change-look", object: "c4pathtxt1", look: "normal" }, course, slide)).toBe("change “Path words” back to its normal look");
    expect(describeTest({ slide: "slidehow01", was: "viewed" }, course, slide)).toBe("slide 2, “How this course works”, was viewed");
    expect(describeTest({ value: "vchoice001", is: "not-equal", to: "none yet" }, course, slide)).toBe("“Last choice” is not equal to “none yet”");
  });
});

describe("the engine runs what the editor wrote", () => {
  /** Writes one rule with the editor, then selects the button in the player's engine. */
  function run(rule: (ids: { panel: string }) => { action: Action; tests?: RuleEdit[] }, prepare?: (visit: Visit) => void) {
    const { course: start, panel, button: id } = setUp();
    const wanted = rule({ panel });
    let course = edit(start, id, { op: "add-rule", action: wanted.action }).course;
    for (const step of wanted.tests ?? []) course = edit(course, id, step).course;
    const played = learner(course);
    const visit = engine.newVisit(played);
    prepare?.(visit);
    const effects = engine.selectButton(learnerButton(played, id), visit, placeIn(played, SLIDE, "slidehow01"));
    return { effects, visit, panel };
  }

  it("runs each kind of action", () => {
    let result = run(({ panel }) => ({ action: { do: "show-panel", panel } }));
    expect(result.effects).toEqual([{ kind: "open-panel", panel: result.panel }]);
    expect(result.visit.opened.has(result.panel)).toBe(true);
    expect(run(() => ({ action: { do: "close-panel" } })).effects).toEqual([{ kind: "close-panel" }]);
    expect(run(() => ({ action: { do: "go-to", slide: "next" } })).effects).toEqual([{ kind: "go-to", slide: "slidedeep1" }]);
    expect(run(() => ({ action: { do: "go-to", slide: "previous" } })).effects).toEqual([{ kind: "go-to", slide: "slidehow01" }]);
    expect(run(() => ({ action: { do: "go-to", slide: "slidesumm1" } })).effects).toEqual([{ kind: "go-to", slide: "slidesumm1" }]);
    result = run(() => ({ action: { do: "show", object: "c4hidden01" } }));
    expect(result.visit.shown.has("c4hidden01")).toBe(true);
    result = run(() => ({ action: { do: "change-look", object: "c4pathtxt1", look: "c4lookrdy1" } }));
    expect(result.visit.looks.get("c4pathtxt1")).toBe("c4lookrdy1");
    result = run(() => ({ action: { do: "set-value", value: "vchoice001", to: "the long way" } }));
    expect(result.visit.values.get("vchoice001")).toBe("the long way");
    result = run(() => ({ action: { do: "add-to-value", value: "vopened001", amount: 2 } }));
    expect(result.visit.values.get("vopened001")).toBe(2);
    result = run(() => ({ action: { do: "switch-value", value: "vreadyyes1" } }));
    expect(result.visit.values.get("vreadyyes1")).toBe(true);
    expect(result.effects.map(effect => effect.kind)).toEqual(["value"]);
  });

  it("plays narration when the slide has some", () => {
    let course = exampleCourse();
    course = ok(apply(course, { do: "narration", slide: SLIDE, script: "One sentence. Then another." }, options())).course;
    const added = ok(apply(course, { do: "add-object", slide: SLIDE, kind: "button", box: { x: 664, y: 0, w: 320, h: 72 } }, options()));
    const slide = findSlide(added.course, SLIDE)!.slide;
    expect(defaultAction("play-narration", added.course, slide)).toEqual({ do: "play-narration" });
    course = edit(added.course, added.created!, { op: "add-rule", action: { do: "play-narration" } }).course;
    const played = learner(course);
    expect(engine.selectButton(learnerButton(played, added.created!), engine.newVisit(played), placeIn(played, SLIDE)).map(effect => effect.kind)).toEqual(["play-narration"]);
  });

  it("checks each kind of test, with all, any and otherwise", () => {
    const cases: { test: RuleEdit; prepare: (visit: Visit) => void }[] = [
      { test: { op: "match", rule: 0, match: "all", test: { value: "vopened001", is: "equal", to: 2 } }, prepare: visit => { visit.values.set("vopened001", 2); } },
      { test: { op: "match", rule: 0, match: "all", test: { value: "vopened001", is: "not-equal", to: 0 } }, prepare: visit => { visit.values.set("vopened001", 1); } },
      { test: { op: "match", rule: 0, match: "all", test: { value: "vopened001", is: "at-least", to: 3 } }, prepare: visit => { visit.values.set("vopened001", 3); } },
      { test: { op: "match", rule: 0, match: "all", test: { value: "vopened001", is: "at-most", to: -1 } }, prepare: visit => { visit.values.set("vopened001", -1); } },
      { test: { op: "match", rule: 0, match: "all", test: { object: "c4showbtn1", was: "selected" } }, prepare: visit => { visit.selected.add("c4showbtn1"); } },
      { test: { op: "match", rule: 0, match: "all", test: { slide: "slidehow01", was: "viewed" } }, prepare: visit => { visit.viewed.add("slidehow01"); } },
    ];
    for (const entry of cases) {
      const action: Action = { do: "set-value", value: "vchoice001", to: "passed" };
      const otherwise: RuleEdit = { op: "add-action", rule: 0, branch: "otherwise", action: { do: "set-value", value: "vchoice001", to: "failed" } };
      expect(run(() => ({ action, tests: [entry.test, otherwise] })).visit.values.get("vchoice001")).toBe("failed");
      expect(run(() => ({ action, tests: [entry.test, otherwise] }), visit => entry.prepare(visit)).visit.values.get("vchoice001")).toBe("passed");
    }
    // A panel that was opened, through the editor's own panel id.
    const opened = (prepare: boolean) => run(({ panel }) => ({
      action: { do: "set-value", value: "vchoice001", to: "passed" },
      tests: [{ op: "match", rule: 0, match: "all", test: { panel, was: "opened" } }, { op: "add-action", rule: 0, branch: "otherwise", action: { do: "set-value", value: "vchoice001", to: "failed" } }],
    }), visit => { if (prepare) for (const id of [...findSlide(setUp().course, SLIDE)!.slide.panels.map(panel => panel.id)]) visit.opened.add(id); });
    expect(opened(false).visit.values.get("vchoice001")).toBe("failed");
    expect(opened(true).visit.values.get("vchoice001")).toBe("passed");
    // All needs every test; any needs one.
    const both: RuleEdit[] = [
      { op: "match", rule: 0, match: "all", test: { object: "c4showbtn1", was: "selected" } },
      { op: "add-test", rule: 0, test: { slide: "slidehow01", was: "viewed" } },
    ];
    const action: Action = { do: "switch-value", value: "vreadyyes1" };
    expect(run(() => ({ action, tests: both }), visit => { visit.selected.add("c4showbtn1"); }).visit.values.get("vreadyyes1")).toBe(false);
    expect(run(() => ({ action, tests: [...both, { op: "match", rule: 0, match: "any" }] }), visit => { visit.selected.add("c4showbtn1"); }).visit.values.get("vreadyyes1")).toBe(true);
  });

  it("shows the right words after the learner's choices", () => {
    let course = exampleCourse();
    const value = ok(apply(course, { do: "add-value", type: "yes-no", name: "Planned ahead" }, options()));
    course = value.course;
    course = ok(apply(course, { do: "set-paragraph", slide: SLIDE, object: "c4pathtxt1", index: 0, text: "Planned ahead: {{Planned ahead}}. Slide {{Slide number}} of {{Slides in the course}}." }, options())).course;
    const yes = ok(apply(course, { do: "add-object", slide: SLIDE, kind: "button", box: { x: 664, y: 0, w: 320, h: 72 } }, options()));
    course = edit(yes.course, yes.created!, { op: "add-rule", action: { do: "set-value", value: value.created!, to: true } }).course;
    const check = ok(apply(course, { do: "add-object", slide: SLIDE, kind: "button", box: { x: 1000, y: 0, w: 200, h: 72 } }, options()));
    course = edit(check.course, check.created!, { op: "add-rule", action: { do: "change-look", object: "c4pathtxt1", look: "c4lookrdy1" } }).course;
    course = edit(course, check.created!, { op: "match", rule: 0, match: "all", test: { value: value.created!, is: "equal", to: true } }).course;
    course = edit(course, check.created!, { op: "add-action", rule: 0, branch: "otherwise", action: { do: "change-look", object: "c4pathtxt1", look: "c4looknot1" } }).course;

    const played = learner(course);
    const place = placeIn(played, SLIDE);
    const text = learnerButton(played, "c4pathtxt1") as unknown as Extract<SlideObject, { kind: "text" }>;
    const shown = (visit: Visit) => text.paragraphs[0].runs.map(run => run.value ? engine.valueWords(engine.valueOf(visit, run.value, place)) : run.text).join("");
    const visit = engine.newVisit(played);
    expect(shown(visit)).toBe("Planned ahead: No. Slide 4 of 19.");
    engine.selectButton(learnerButton(played, check.created!), visit, place);
    expect(engine.currentLook(text, visit)?.id).toBe("c4looknot1");
    engine.selectButton(learnerButton(played, yes.created!), visit, place);
    expect(shown(visit)).toBe("Planned ahead: Yes. Slide 4 of 19.");
    engine.selectButton(learnerButton(played, check.created!), visit, place);
    expect(engine.currentLook(text, visit)?.id).toBe("c4lookrdy1");

    // A new visit starts again, and saved progress holds no values at all.
    expect(shown(engine.newVisit(played))).toBe("Planned ahead: No. Slide 4 of 19.");
    const index = saving.courseIndex(played);
    const progress = saving.emptyProgress();
    progress.at = SLIDE;
    progress.viewed.add(SLIDE);
    const packed = saving.packProgress(progress, index);
    const kept = new Map<string, string>();
    saving.browserStore("course", { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, data: string) => void kept.set(key, data) }).write(SLIDE, packed, false);
    const stored = [...kept.values()].join(" ");
    for (const word of ["Planned ahead", value.created!, "true", "vreadyyes1", "Yes"]) {
      expect(packed).not.toContain(word);
      expect(stored).not.toContain(word);
    }
  });
});

describe("values", () => {
  it("are added with a name and a start, renamed, given new starts, and removed when unused", () => {
    let course = exampleCourse();
    const added = ok(apply(course, { do: "add-value", type: "number" }, options()));
    expect(added.course.values.at(-1)).toEqual({ id: added.created, name: "Value 4", type: "number", start: 0 });
    course = ok(apply(added.course, { do: "edit-value", value: added.created!, name: "Notes read", start: 2.5 }, options())).course;
    expect(course.values.at(-1)).toMatchObject({ name: "Notes read", start: 2.5 });
    expect(refused(course, { do: "edit-value", value: added.created!, name: "ready to TRY" })).toMatch(/already a value named/);
    expect(refused(course, { do: "edit-value", value: added.created!, name: "Slides viewed" })).toMatch(/already a value named/);
    expect(refused(course, { do: "edit-value", value: added.created!, start: "two" })).toMatch(/kind Number/);
    expect(readScalar("number", "2.5")).toBe(2.5);
    expect(readScalar("number", "two")).toBeNull();
    expect(readScalar("yes-no", "true")).toBe(true);
    expect(ok(apply(course, { do: "add-value", type: "text" }, options())).course.values.at(-1)).toMatchObject({ type: "text", start: "Not chosen yet" });
    expect(ok(apply(course, { do: "remove-value", value: added.created! }, options())).course.values.map(value => value.id)).toEqual(["vreadyyes1", "vopened001", "vchoice001"]);
  });

  it("list where each is used, and are not removed while used", () => {
    const course = exampleCourse();
    expect(valueUses(course, "vreadyyes1").map(use => use.words)).toEqual([
      "Slide 4, “Reveal and remember”: the words of First column",
      "Slide 4, “Reveal and remember”: an action of Show a hidden note",
      "Slide 4, “Reveal and remember”: a condition of Choose a path",
      "Slide 5, “A closer look at timing”: the words of Words",
      "Slide 5, “A closer look at timing”: an action of Switch ready",
    ]);
    expect(refused(course, { do: "remove-value", value: "vreadyyes1" })).toBe("“Ready to try” is used in 5 places, listed under Used in. Remove it there first. Nothing was changed.");
  });

  it("go into words as {{Value name}} and come back out under their current names", () => {
    let course = exampleCourse();
    course = ok(apply(course, { do: "set-paragraph", slide: SLIDE, object: "c4hidden01", index: 0, text: "**Ready:** {{Ready to try}}, after {{slides viewed}} slides" }, options())).course;
    const runs = (locate(findSlide(course, SLIDE)!.slide, "c4hidden01")!.object as Extract<SlideObject, { kind: "text" }>).paragraphs[0].runs;
    expect(runs).toEqual([{ text: "Ready:", strong: true }, { text: " " }, { text: "Ready to try", value: "vreadyyes1" }, { text: ", after " }, { text: "Slides viewed", value: "slidesviewed" }, { text: " slides" }]);
    expect(refused(course, { do: "set-paragraph", slide: SLIDE, object: "c4hidden01", index: 0, text: "{{No such value}}" })).toMatch(/no value named “No such value”/);
    course = ok(apply(course, { do: "edit-value", value: "vreadyyes1", name: "Ready now" }, options())).course;
    expect(writeMarks(runs, id => valueName(course, id))).toBe("**Ready:** {{Ready now}}, after {{Slides viewed}} slides");
    expect(valueByName(course, "ready NOW")).toBe("vreadyyes1");
    expect(parseMarks("\\{{Ready now}}", name => valueByName(course, name))).toEqual([{ text: "{{Ready now}}" }]);
  });
});

describe("extra slides", () => {
  it("are marked, keep one slide on the main path, and their buttons say where they go", () => {
    let course = exampleCourse();
    course = ok(apply(course, { do: "set-extra", slide: "slidedeep1", extra: false }, options())).course;
    expect(findSlide(course, "slidedeep1")!.slide.extra).toBeUndefined();
    const marked = ok(apply(course, { do: "set-extra", slide: "slidesumm1", extra: true }, options()));
    expect(marked.label).toBe("Slide “Keep these in mind” is now an extra slide");
    expect(goesTo(findSlide(course, SLIDE)!.slide)).toEqual(["slidedeep1"]);
    let all = course;
    for (const slide of course.sections.flatMap(section => section.slides).slice(1)) all = ok(apply(all, { do: "set-extra", slide: slide.id, extra: true }, options())).course;
    expect(refused(all, { do: "set-extra", slide: "slidewelc1", extra: true })).toMatch(/At least one slide must be on the main path/);
  });
});

describe("practice questions", () => {
  it("are added in each kind, with starter words and no points, tries or pass marks", () => {
    expect(ADD_KINDS.slice(-4).map(addKindName)).toEqual(["Practice: choose one", "Practice: true or false", "Practice: choose all that apply", "Practice: sort into groups"]);
    let course = exampleCourse();
    const made: SlideObject[] = [];
    for (const kind of ["choose-one", "true-false", "choose-all", "sort"] as const) {
      const added = ok(apply(course, { do: "add-object", slide: "slidesumm1", kind }, options()));
      course = added.course;
      made.push(locate(findSlide(course, "slidesumm1")!.slide, added.created!)!.object);
    }
    const questions = made.map(object => (object as Extract<SlideObject, { kind: "question" }>).question);
    expect(questions.map(q => q.type)).toEqual(["choose-one", "choose-one", "choose-all", "sort"]);
    expect(questions[1].type !== "sort" && questions[1].choices.map(choice => [choice.text, Boolean(choice.fits)])).toEqual([["True", true], ["False", false]]);
    for (const q of questions) {
      expect(JSON.stringify(q)).not.toMatch(/point|score|attempt|pass|weight|mark/i);
      if (q.type !== "sort") expect(q.shuffle).toBeUndefined();
    }
  });

  it("fills a new practice slide's question placeholder", () => {
    const added = ok(apply(exampleCourse(), { do: "add-slide", design: "practice", after: "slidesumm1" }, options()));
    const slide = findSlide(added.course, added.created!)!.slide;
    expect(slide.objects.map(object => [object.kind, object.role])).toEqual([["title", "title"], ["question", "question"]]);
  });

  it("changes words, choices, groups and statements; choose one keeps one choice that fits", () => {
    let course = exampleCourse();
    const one = findSlide(course, "slidechoo1")!.slide.objects.find(object => object.kind === "question")!;
    const all = findSlide(course, "slidechal1")!.slide.objects.find(object => object.kind === "question")!;
    const sort = findSlide(course, "slidesort1")!.slide.objects.find(object => object.kind === "question")!;
    const change = (slide: string, object: string, editOp: Extract<Change, { do: "question" }>["edit"]) => { course = ok(apply(course, { do: "question", slide, object, edit: editOp }, options())).course; };
    const question = (slide: string, object: string) => (locate(findSlide(course, slide)!.slide, object)!.object as Extract<SlideObject, { kind: "question" }>).question;

    change("slidechoo1", one.id, { op: "prompt", text: "Which step comes first?" });
    const choices = () => { const found = question("slidechoo1", one.id); return found.type === "sort" ? [] : found.choices; };
    change("slidechoo1", one.id, { op: "choice", choice: choices()[2].id, fits: true });
    expect(choices().filter(choice => choice.fits).map(choice => choice.id)).toEqual([choices()[2].id]);
    change("slidechoo1", one.id, { op: "add-choice" });
    change("slidechoo1", one.id, { op: "choice", choice: choices().at(-1)!.id, text: "Ask who is missing", feedback: "Asking first shapes the rest." });
    change("slidechoo1", one.id, { op: "move-choice", choice: choices().at(-1)!.id, by: -1 });
    expect(choices().at(-2)!.text).toBe("Ask who is missing");
    change("slidechoo1", one.id, { op: "shuffle", on: true });
    expect(question("slidechoo1", one.id)).toMatchObject({ prompt: "Which step comes first?", shuffle: true });
    change("slidechoo1", one.id, { op: "type", type: "choose-all" });
    change("slidechoo1", one.id, { op: "say-how-many", on: true });
    expect(question("slidechoo1", one.id)).toMatchObject({ type: "choose-all", sayHowMany: true, shuffle: true });

    const allChoices = question("slidechal1", all.id);
    if (allChoices.type !== "choose-all") throw new Error("choose-all expected");
    expect(refused(course, { do: "question", slide: "slidechal1", object: all.id, edit: { op: "type", type: "choose-one" } })).toMatch(/one choice that fits at most/);

    const groups = () => { const found = question("slidesort1", sort.id); return found.type === "sort" ? found : null; };
    change("slidesort1", sort.id, { op: "add-group" });
    change("slidesort1", sort.id, { op: "group", group: groups()!.groups.at(-1)!.id, name: "Later" });
    change("slidesort1", sort.id, { op: "add-item" });
    change("slidesort1", sort.id, { op: "item", item: groups()!.items.at(-1)!.id, text: "Report back", group: groups()!.groups.at(-1)!.id, feedback: "This comes at the end." });
    expect(groups()!.items.at(-1)).toMatchObject({ text: "Report back", feedback: "This comes at the end." });
    expect(refused(course, { do: "question", slide: "slidesort1", object: sort.id, edit: { op: "remove-group", group: groups()!.groups.at(-1)!.id } })).toMatch(/Some statements belong in “Later”/);
    change("slidesort1", sort.id, { op: "remove-item", item: groups()!.items.at(-1)!.id });
    change("slidesort1", sort.id, { op: "remove-group", group: groups()!.groups.at(-1)!.id });
    expect(groups()!.groups.map(group => group.name)).not.toContain("Later");
  });
});
