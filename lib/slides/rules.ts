/**
 * What a button does, in the editor's terms (docs/SLIDE-BUILDER.md, "Actions and values"): the actions and tests the
 * Properties tab can offer on a slide, a sensible first choice for each kind, every rule in plain words, the values a
 * course can show, and where each value is used.
 *
 * The changes themselves go through lib/slides/draft.ts ("rules", "add-value" and the rest), which keeps the course
 * valid. The player runs the same rules in browser/slide-player/engine.ts.
 *
 * Imports here are relative, so scripts can load this file with Node as it is.
 */
import { WORDS, withKind } from "./builder-words.ts";
import { BUILT_IN_VALUES, isBuiltInValue } from "./ids.ts";
import type { Action, ActionRule, Slide, SlideCourse, SlideObject, Test, Value } from "./schema.ts";

export type ActionKind = Action["do"];
export type TestKind = "value" | "object" | "panel" | "slide";
export type Branch = "then" | "otherwise";
export type Match = "always" | "all" | "any";
export type Scalar = boolean | number | string;

export const ACTION_KINDS: ActionKind[] = ["show-panel", "close-panel", "go-to", "show", "change-look", "set-value", "add-to-value", "switch-value", "play-narration", "download"];
export const TEST_KINDS: TestKind[] = ["value", "object", "panel", "slide"];

const slidesOf = (course: SlideCourse) => course.sections.flatMap(section => section.slides);
const objectsOf = (slide: Slide): SlideObject[] => [...slide.objects, ...slide.panels.flatMap(panel => panel.objects)];

/** The objects an action can show or a test can ask about: every object on the slide but the title, in its panel order. */
export const actionObjects = (slide: Slide) => objectsOf(slide).filter(object => object.kind !== "title");
/** The objects with looks of their own. */
export const lookedObjects = (slide: Slide) => objectsOf(slide).filter(object => object.looks?.length);
/** Whether "Play narration" has something to play for this button: its panel's narration, or else the slide's. */
const hasNarration = (slide: Slide, self?: string) => {
  const home = self ? slide.panels.find(panel => panel.objects.some(object => object.id === self)) : undefined;
  return Boolean(home?.narration ?? slide.narration);
};

/** A value's start, by kind. */
export const startOf = (type: Value["type"]): Scalar => (type === "yes-no" ? false : type === "number" ? 0 : WORDS.starter.valueText);

/** A download as an author knows it: "Planning sheet (Word)". */
export function downloadName(course: SlideCourse, id: string): string | undefined {
  const file = course.downloads.find(entry => entry.id === id);
  return file && withKind(file.title, course.media.find(item => item.id === file.media)?.type ?? "");
}

/** The first action of a kind on this slide, or null when the slide has nothing it could point at. */
export function defaultAction(kind: ActionKind, course: SlideCourse, slide: Slide, self?: string): Action | null {
  const values = (type?: Value["type"]) => course.values.filter(value => !type || value.type === type);
  switch (kind) {
    case "show-panel": return slide.panels[0] ? { do: "show-panel", panel: slide.panels[0].id } : null;
    case "close-panel": return slide.panels.length ? { do: "close-panel" } : null;
    case "go-to": return { do: "go-to", slide: "next" };
    case "show": {
      const objects = actionObjects(slide).filter(object => object.id !== self);
      const target = objects.find(object => object.startHidden) ?? objects[0];
      return target ? { do: "show", object: target.id } : null;
    }
    case "change-look": {
      const target = lookedObjects(slide)[0];
      return target ? { do: "change-look", object: target.id, look: target.looks![0].id } : null;
    }
    case "set-value": { const value = values()[0]; return value ? { do: "set-value", value: value.id, to: value.start } : null; }
    case "add-to-value": { const value = values("number")[0]; return value ? { do: "add-to-value", value: value.id, amount: 1 } : null; }
    case "switch-value": { const value = values("yes-no")[0]; return value ? { do: "switch-value", value: value.id } : null; }
    case "play-narration": return hasNarration(slide, self) ? { do: "play-narration" } : null;
    case "download": return course.downloads[0] ? { do: "download", file: course.downloads[0].id } : null;
  }
}

/** The kinds of action this slide can use now. */
export const actionKinds = (course: SlideCourse, slide: Slide, self?: string) => ACTION_KINDS.filter(kind => defaultAction(kind, course, slide, self));

/** The first test of a kind on this slide, or null. */
export function defaultTest(kind: TestKind, course: SlideCourse, slide: Slide, self?: string): Test | null {
  switch (kind) {
    case "value": { const value = course.values[0]; return value ? { value: value.id, is: "equal", to: value.start } : null; }
    case "object": {
      const target = actionObjects(slide).find(object => object.kind === "button" && object.id !== self) ?? actionObjects(slide).find(object => object.kind === "button");
      return target ? { object: target.id, was: "selected" } : null;
    }
    case "panel": return slide.panels[0] ? { panel: slide.panels[0].id, was: "opened" } : null;
    case "slide": {
      const other = slidesOf(course).find(entry => entry.id !== slide.id) ?? slide;
      return { slide: other.id, was: "viewed" };
    }
  }
}

export const testKinds = (course: SlideCourse, slide: Slide, self?: string) => TEST_KINDS.filter(kind => defaultTest(kind, course, slide, self));
export const testKindOf = (test: Test): TestKind => ("value" in test ? "value" : "object" in test ? "object" : "panel" in test ? "panel" : "slide");

/** A value, or a value the player keeps, by id. */
export function findValue(course: SlideCourse, id: string): { name: string; type: Value["type"] } | undefined {
  if (isBuiltInValue(id)) return { name: BUILT_IN_VALUES[id], type: "number" };
  return course.values.find(value => value.id === id);
}

/** A value's id from the name an author typed, among the course's values and those the player keeps. */
export function valueByName(course: SlideCourse, name: string): string | undefined {
  const wanted = name.trim().toLowerCase();
  const own = course.values.find(value => value.name.trim().toLowerCase() === wanted);
  if (own) return own.id;
  return (Object.keys(BUILT_IN_VALUES) as (keyof typeof BUILT_IN_VALUES)[]).find(id => BUILT_IN_VALUES[id].toLowerCase() === wanted);
}

/** A value's current name for {{Name}} marks, or undefined when it is gone. */
export const valueName = (course: SlideCourse, id: string) => findValue(course, id)?.name;

/** A start value or a "to" in words: yes and no for yes-or-no values. */
export function scalarWords(value: Scalar): string {
  if (typeof value === "boolean") return value ? WORDS.actions.yes.toLowerCase() : WORDS.actions.no.toLowerCase();
  if (typeof value === "string") return `“${value}”`;
  return String(value);
}

/** Reads typed words as a value of a kind, or null when they do not fit it. */
export function readScalar(type: Value["type"], text: string): Scalar | null {
  if (type === "text") return text;
  if (type === "yes-no") return text === "true" || text === "yes" ? true : text === "false" || text === "no" ? false : null;
  const trimmed = text.trim();
  if (!/^-?\d+(?:\.\d+)?$/.test(trimmed)) return null;
  const number = Number(trimmed);
  return Number.isFinite(number) ? number : null;
}

const slideTitle = (course: SlideCourse, id: string) => {
  const all = slidesOf(course);
  const at = all.findIndex(entry => entry.id === id);
  return at >= 0 ? { n: at + 1, title: all[at].title } : undefined;
};
const objectName = (slide: Slide, id: string) => objectsOf(slide).find(object => object.id === id)?.name;
const panelName = (slide: Slide, id: string) => slide.panels.find(panel => panel.id === id)?.name;

/** One action as words that follow “When the learner selects this:”. */
export function describeAction(action: Action, course: SlideCourse, slide: Slide): string {
  const says = WORDS.actions.says;
  const valueNamed = (id: string) => findValue(course, id)?.name ?? says.missing;
  switch (action.do) {
    case "show-panel": return says.showPanel(panelName(slide, action.panel) ?? says.missing);
    case "close-panel": return says.closePanel;
    case "go-to": {
      if (action.slide === "next") return says.next;
      if (action.slide === "previous") return says.previous;
      const target = slideTitle(course, action.slide);
      return target ? says.goTo(target.n, target.title) : says.missing;
    }
    case "show": return says.show(objectName(slide, action.object) ?? says.missing);
    case "change-look": {
      const object = objectsOf(slide).find(entry => entry.id === action.object);
      if (!object) return says.missing;
      if (action.look === "normal") return says.normal(object.name);
      return says.look(object.name, object.looks?.find(look => look.id === action.look)?.name ?? says.missing);
    }
    case "set-value": return says.set(valueNamed(action.value), scalarWords(action.to));
    case "add-to-value": return says.addTo(valueNamed(action.value), action.amount);
    case "switch-value": return says.switch(valueNamed(action.value));
    case "play-narration": return says.play;
    case "download": return says.download(downloadName(course, action.file) ?? says.missing);
  }
}

/** One test as words. */
export function describeTest(test: Test, course: SlideCourse, slide: Slide): string {
  const says = WORDS.actions.says;
  if ("value" in test) return says.valueIs(findValue(course, test.value)?.name ?? says.missing, WORDS.actions.comparisons[test.is], scalarWords(test.to));
  if ("object" in test) return says.selected(objectName(slide, test.object) ?? says.missing);
  if ("panel" in test) return says.opened(panelName(slide, test.panel) ?? says.missing);
  const target = slideTitle(course, test.slide);
  return target ? says.viewed(target.n, target.title) : says.missing;
}

/** A whole rule as one sentence: “When the learner selects this, only if …: show panel “Notes”, then go to the next slide.” */
export function describeRule(rule: ActionRule, course: SlideCourse, slide: Slide): string {
  const says = WORDS.actions.says;
  const list = (actions: Action[]) => actions.map(action => describeAction(action, course, slide)).join(`, ${says.then} `);
  let sentence = says.when;
  if (rule.onlyIf) {
    const all = "all" in rule.onlyIf;
    const tests = all ? (rule.onlyIf as { all: Test[] }).all : (rule.onlyIf as { any: Test[] }).any;
    sentence += `, ${all ? says.onlyIfAll : says.onlyIfAny} (${tests.map(test => describeTest(test, course, slide)).join("; ")})`;
  }
  sentence += `: ${list(rule.then)}.`;
  if (rule.otherwise?.length) sentence += ` ${says.otherwise}: ${list(rule.otherwise)}.`;
  return sentence;
}

export const matchOf = (rule: ActionRule): Match => (!rule.onlyIf ? "always" : "all" in rule.onlyIf ? "all" : "any");
export const testsOf = (rule: ActionRule): Test[] => (!rule.onlyIf ? [] : "all" in rule.onlyIf ? rule.onlyIf.all : rule.onlyIf.any);

/** The slides a slide's buttons go to by name (not next or previous), in order, once each. */
export function goesTo(slide: Slide): string[] {
  const found: string[] = [];
  for (const object of objectsOf(slide)) {
    if (object.kind !== "button") continue;
    for (const rule of object.when) for (const action of [...rule.then, ...(rule.otherwise ?? [])]) {
      if (action.do === "go-to" && action.slide !== "next" && action.slide !== "previous" && !found.includes(action.slide)) found.push(action.slide);
    }
  }
  return found;
}

export type ValueUse = { slide: string; object: string; where: "words" | "action" | "test"; words: string };

/** Every place a value is used: words that show it, actions that change it and tests that ask about it. */
export function valueUses(course: SlideCourse, valueId: string): ValueUse[] {
  const uses: ValueUse[] = [];
  slidesOf(course).forEach((slide, s) => {
    for (const object of objectsOf(slide)) {
      const text = JSON.stringify({ paragraphs: (object as { paragraphs?: unknown }).paragraphs, looks: object.looks });
      const add = (where: ValueUse["where"]) => uses.push({ slide: slide.id, object: object.id, where, words: WORDS.values.use[where](s + 1, slide.title, object.name) });
      if (text.includes(`"value":"${valueId}"`)) add("words");
      if (object.kind !== "button") continue;
      const actions = object.when.flatMap(rule => [...rule.then, ...(rule.otherwise ?? [])]);
      if (actions.some(action => "value" in action && action.value === valueId)) add("action");
      if (object.when.some(rule => testsOf(rule).some(test => "value" in test && test.value === valueId))) add("test");
    }
  });
  return uses;
}
