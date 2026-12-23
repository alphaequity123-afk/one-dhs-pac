"use client";

/**
 * What a button does, written as sentences: "When the learner selects this: [action] [target]". Each rule is a group
 * named "Rule 1: When the learner selects this"; each action and test is a group whose name says it in words, so a
 * screen reader hears the sentence before its selects. Actions run in order and move with Move up and Move down.
 * "Only if" adds tests (all or any of them), and "Otherwise" what happens when they fail.
 *
 * No action can hide or stop Previous, Next or Contents: the format has no such action.
 */
import { WORDS } from "@/lib/slides/builder-words";
import { allSlides, type RuleEdit } from "@/lib/slides/draft";
import {
  ACTION_KINDS, actionKinds, actionObjects, defaultAction, defaultTest, describeAction, describeRule, describeTest, downloadName, lookedObjects, matchOf, readScalar, testKindOf,
  testKinds, testsOf, type ActionKind, type Branch, type Match, type TestKind,
} from "@/lib/slides/rules";
import { BUILT_IN_VALUES } from "@/lib/slides/ids";
import type { Action, ActionRule, SlideObject, Test, Value } from "@/lib/slides/schema";
import type { EditorApi } from "./context";
import { NumberField, SelectField, TextField, type Tried } from "./fields";

type Button = Extract<SlideObject, { kind: "button" }>;
const A = WORDS.actions;

export function ActionsEditor({ api, object }: { api: EditorApi; object: Button }) {
  const { course, slide, change } = api;
  const rule = (edit: RuleEdit) => change({ do: "rules", slide: slide.id, object: object.id, edit });
  const kinds = actionKinds(course, slide, object.id);
  const first = () => defaultAction(kinds.includes("show-panel") ? "show-panel" : "go-to", course, slide, object.id)!;
  return <fieldset className="sb-group sb-actions">
    <legend>{A.heading}</legend>
    <p className="sb-help">{A.lead}</p>
    {!object.when.length ? <p>{A.none}</p> : null}
    {object.when.map((entry, r) => <RuleFields key={r} api={api} object={object} entry={entry} r={r} rule={rule} />)}
    <button type="button" className="sb-button" onClick={() => rule({ op: "add-rule", action: first() })}>{object.when.length ? A.addRule : A.add}</button>
    {kinds.length < ACTION_KINDS.length ? <p className="sb-help">{A.more}</p> : null}
  </fieldset>;
}

function RuleFields({ api, object, entry, r, rule }: { api: EditorApi; object: Button; entry: ActionRule; r: number; rule: (edit: RuleEdit) => Tried }) {
  const { course, slide } = api;
  const match = matchOf(entry);
  const tests = testsOf(entry);
  const firstTest = () => { const kind = testKinds(course, slide, object.id)[0]; return kind ? defaultTest(kind, course, slide, object.id)! : undefined; };
  const kinds = actionKinds(course, slide, object.id);
  const addAction = (branch: Branch) => rule({ op: "add-action", rule: r, branch, action: defaultAction(kinds.includes("show") ? "show" : "go-to", course, slide, object.id)! });
  return <fieldset className="sb-group sb-rule">
    <legend>{`${A.rule(r + 1)}: ${A.heading}`}</legend>
    <p className="sb-in-words"><strong>{A.inWords}:</strong> {describeRule(entry, course, slide)}</p>
    <SelectField<Match> label={A.onlyIf} value={match}
      options={[{ value: "always", label: A.always }, { value: "all", label: A.all }, { value: "any", label: A.any }]}
      onChoose={next => rule({ op: "match", rule: r, match: next, test: firstTest() })} />
    {tests.map((test, t) => <TestFields key={t} api={api} object={object} test={test} r={r} t={t} rule={rule} />)}
    {match !== "always" ? <button type="button" className="sb-button" onClick={() => { const test = firstTest(); return test ? rule({ op: "add-test", rule: r, test }) : null; }}>{A.addTest}</button> : null}
    <fieldset className="sb-group sb-branch">
      <legend>{A.doThese}</legend>
      {entry.then.map((action, a) => <ActionFields key={a} api={api} object={object} action={action} r={r} a={a} branch="then" count={entry.then.length} rule={rule} />)}
      <button type="button" className="sb-button" onClick={() => addAction("then")}>{A.add}</button>
    </fieldset>
    {match !== "always" ? <fieldset className="sb-group sb-branch">
      <legend>{A.otherwise}</legend>
      {(entry.otherwise ?? []).map((action, a) => <ActionFields key={a} api={api} object={object} action={action} r={r} a={a} branch="otherwise" count={entry.otherwise!.length} rule={rule} />)}
      <button type="button" className="sb-button" onClick={() => addAction("otherwise")}>{A.addOtherwise}</button>
    </fieldset> : null}
    <button type="button" className="sb-button" onClick={() => rule({ op: "remove-rule", rule: r })}>{A.removeRule}</button>
  </fieldset>;
}

const slideOptions = (api: EditorApi) => allSlides(api.course).map((entry, n) => ({ value: entry.id, label: A.slideOption(n + 1, entry.title) }));
const valueOptions = (values: Value[]) => values.map(value => ({ value: value.id, label: value.name }));

function ActionFields({ api, object, action, r, a, branch, count, rule }: {
  api: EditorApi; object: Button; action: Action; r: number; a: number; branch: Branch; count: number; rule: (edit: RuleEdit) => Tried;
}) {
  const { course, slide, typed, done } = api;
  const set = (next: Action) => rule({ op: "set-action", rule: r, branch, index: a, action: next });
  const kinds = actionKinds(course, slide, object.id);
  const words = describeAction(action, course, slide);
  const name = (branch === "then" ? A.action : A.otherwiseAction)(a + 1, words);
  const short = `${A.rule(r + 1)}, ${(branch === "then" ? A.action : A.otherwiseAction)(a + 1, "").replace(/: $/, "").toLowerCase()}`;
  const value = "value" in action ? course.values.find(entry => entry.id === action.value) : undefined;
  return <fieldset className="sb-group sb-action">
    <legend>{name}</legend>
    <SelectField<ActionKind> label={A.what} value={action.do}
      options={(kinds.includes(action.do) ? kinds : [action.do, ...kinds]).map(kind => ({ value: kind, label: A.kinds[kind] }))}
      onChoose={kind => { const next = defaultAction(kind, course, slide, object.id); return next ? set(next) : null; }} />
    {action.do === "show-panel" ? <SelectField label={A.panel} value={action.panel} options={slide.panels.map(panel => ({ value: panel.id, label: panel.name }))}
      onChoose={panel => set({ do: "show-panel", panel })} /> : null}
    {action.do === "go-to" ? <SelectField label={A.slide} value={action.slide}
      options={[{ value: "next", label: A.nextSlide }, { value: "previous", label: A.previousSlide }, ...slideOptions(api)]}
      onChoose={target => set({ do: "go-to", slide: target })} /> : null}
    {action.do === "show" ? <SelectField label={A.object} value={action.object}
      options={actionObjects(slide).filter(entry => entry.id !== object.id).map(entry => ({ value: entry.id, label: entry.name }))}
      onChoose={target => set({ do: "show", object: target })} /> : null}
    {action.do === "change-look" ? <>
      <SelectField label={A.object} value={action.object} options={lookedObjects(slide).map(entry => ({ value: entry.id, label: entry.name }))}
        onChoose={target => set({ do: "change-look", object: target, look: lookedObjects(slide).find(entry => entry.id === target)?.looks?.[0]?.id ?? "normal" })} />
      <SelectField label={A.look} value={action.look}
        options={[{ value: "normal", label: A.normalLook }, ...(lookedObjects(slide).find(entry => entry.id === action.object)?.looks ?? []).map(look => ({ value: look.id, label: look.name }))]}
        onChoose={look => set({ ...action, look })} />
    </> : null}
    {action.do === "set-value" ? <>
      <SelectField label={A.value} value={action.value} options={valueOptions(course.values)}
        onChoose={id => { const chosen = course.values.find(entry => entry.id === id)!; return set({ do: "set-value", value: id, to: chosen.start }); }} />
      {value ? <ScalarField label={A.to} type={value.type} value={action.to} field={`rule-to:${object.id}:${r}:${branch}:${a}`}
        commit={to => set({ ...action, to })} type_={(to, field) => typed({ do: "rules", slide: slide.id, object: object.id, edit: { op: "set-action", rule: r, branch, index: a, action: { ...action, to } } }, field)} done={done} /> : null}
    </> : null}
    {action.do === "add-to-value" ? <>
      <SelectField label={A.value} value={action.value} options={valueOptions(course.values.filter(entry => entry.type === "number"))}
        onChoose={id => set({ ...action, value: id })} />
      <NumberField decimal label={A.amount} value={action.amount} onCommit={amount => set({ ...action, amount })} />
    </> : null}
    {action.do === "switch-value" ? <SelectField label={A.value} value={action.value} options={valueOptions(course.values.filter(entry => entry.type === "yes-no"))}
      onChoose={id => set({ do: "switch-value", value: id })} /> : null}
    {action.do === "download" ? <SelectField label={A.file} value={action.file} options={course.downloads.map(entry => ({ value: entry.id, label: downloadName(course, entry.id)! }))}
      onChoose={file => set({ do: "download", file })} /> : null}
    <div className="sb-row">
      <button type="button" className="sb-button sb-small" aria-disabled={a === 0 || undefined} aria-label={`${A.moveUp}: ${short}`} onClick={() => { if (a > 0) rule({ op: "move-action", rule: r, branch, index: a, by: -1 }); }}>{A.moveUp}</button>
      <button type="button" className="sb-button sb-small" aria-disabled={a === count - 1 || undefined} aria-label={`${A.moveDown}: ${short}`} onClick={() => { if (a < count - 1) rule({ op: "move-action", rule: r, branch, index: a, by: 1 }); }}>{A.moveDown}</button>
      <button type="button" className="sb-button sb-small" aria-label={`${A.remove}: ${short}`} onClick={() => rule({ op: "remove-action", rule: r, branch, index: a })}>{A.remove}</button>
    </div>
  </fieldset>;
}

function TestFields({ api, object, test, r, t, rule }: { api: EditorApi; object: Button; test: Test; r: number; t: number; rule: (edit: RuleEdit) => Tried }) {
  const { course, slide, typed, done } = api;
  const set = (next: Test) => rule({ op: "set-test", rule: r, index: t, test: next });
  const kind = testKindOf(test);
  const kinds = testKinds(course, slide, object.id);
  const value = "value" in test ? course.values.find(entry => entry.id === test.value) : undefined;
  const builtIn = "value" in test && test.value in BUILT_IN_VALUES;
  const comparisons = (value?.type === "number" || builtIn ? ["equal", "not-equal", "at-least", "at-most"] : ["equal", "not-equal"]) as ("equal" | "not-equal" | "at-least" | "at-most")[];
  return <fieldset className="sb-group sb-test">
    <legend>{A.test(t + 1, describeTest(test, course, slide))}</legend>
    <SelectField<TestKind> label={A.testKind} value={kind} options={(kinds.includes(kind) ? kinds : [kind, ...kinds]).map(entry => ({ value: entry, label: A.testKinds[entry] }))}
      onChoose={next => { const made = defaultTest(next, course, slide, object.id); return made ? set(made) : null; }} />
    {"value" in test ? <>
      <SelectField label={A.value} value={test.value} options={valueOptions(course.values)}
        onChoose={id => { const chosen = course.values.find(entry => entry.id === id)!; return set({ value: id, is: "equal", to: chosen.start }); }} />
      <SelectField label={A.is} value={test.is} options={comparisons.map(entry => ({ value: entry, label: A.comparisons[entry] }))} onChoose={is => set({ ...test, is })} />
      {value ? <ScalarField label={A.to} type={value.type} value={test.to} field={`test-to:${object.id}:${r}:${t}`}
        commit={to => set({ ...test, to })} type_={(to, field) => typed({ do: "rules", slide: slide.id, object: object.id, edit: { op: "set-test", rule: r, index: t, test: { ...test, to } } }, field)} done={done} /> : null}
    </> : null}
    {"object" in test ? <SelectField label={A.object} value={test.object} options={actionObjects(slide).filter(entry => entry.kind === "button").map(entry => ({ value: entry.id, label: entry.name }))}
      onChoose={target => set({ object: target, was: "selected" })} /> : null}
    {"panel" in test ? <SelectField label={A.panel} value={test.panel} options={slide.panels.map(panel => ({ value: panel.id, label: panel.name }))}
      onChoose={panel => set({ panel, was: "opened" })} /> : null}
    {"slide" in test ? <SelectField label={A.slide} value={test.slide} options={slideOptions(api)} onChoose={target => set({ slide: target, was: "viewed" })} /> : null}
    <div className="sb-row">
      <button type="button" className="sb-button sb-small" aria-label={`${A.remove}: ${A.rule(r + 1)}, ${A.test(t + 1, "").replace(/: $/, "").toLowerCase()}`} onClick={() => rule({ op: "remove-test", rule: r, index: t })}>{A.remove}</button>
    </div>
  </fieldset>;
}

/** A value's "to": Yes or No, a number, or short words, by the value's kind. */
export function ScalarField({ label, type, value, field, commit, type_, done }: {
  label: string; type: Value["type"]; value: boolean | number | string; field: string;
  commit: (value: boolean | number | string) => Tried; type_: (value: string, field: string) => Tried; done: () => void;
}) {
  if (type === "yes-no") {
    return <SelectField label={label} value={value === true ? "true" : "false"} options={[{ value: "true", label: A.yes }, { value: "false", label: A.no }]}
      onChoose={choice => commit(readScalar("yes-no", choice)!)} />;
  }
  if (type === "number") return <NumberField decimal label={label} value={typeof value === "number" ? value : 0} onCommit={number => commit(number)} />;
  return <TextField label={label} value={String(value)} onType={text => type_(text, field)} onDone={done} />;
}
