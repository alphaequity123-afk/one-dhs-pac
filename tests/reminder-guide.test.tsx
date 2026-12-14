import { expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { guideReducer as act, initialGuide, type GuideState } from "../lib/equity-toolkit/reminder-guide";
import { DecisionSurface } from "../components/equity-toolkit/decision-surface";
import { ToolkitPractice } from "../components/equity-toolkit/toolkit-practice";
import { PRACTICE_WORDING as words } from "../lib/equity-toolkit/practice";

const next = (s:GuideState) => act(s, {type:"advance"});
const click = (s:GuideState, choice:"a"|"b"|"c") => act(s, {type:"choose", choice});
const tick = (s:GuideState) => act(s, {type:"tick"});
const play = (s:GuideState) => act(s, {type:"toggle"});
const learner = next(next(next(initialGuide)));

it("opens the walkthrough without making a decision or starting a timer", () => {
  const guide = renderToStaticMarkup(<ToolkitPractice startGuided />);
  expect(guide).toContain("Play demonstration");
  expect(guide).toContain("Exit guide");
  expect(guide).toContain(words.decisionScenario);
  expect(guide).not.toContain(words.peopleScenario);
  expect(guide).not.toContain("aria-pressed=\"true\"");
  expect(tick(initialGuide)).toEqual(initialGuide);
  expect(click(initialGuide,"b")).toEqual(initialGuide);
});

it("pauses, resumes and hands control over only when the learner advances", () => {
  const point = tick(play(initialGuide));
  expect(point.frame).toBe(1);
  const paused = play(point);
  expect(tick(paused)).toBe(paused);
  const example = tick(play(paused));
  expect(example.frame).toBe(2);
  expect(example.running).toBe(false);
  expect(tick(example)).toEqual(example);
  expect(next(example)).toEqual(learner);
  expect(learner.step).toBe(1);
  expect(learner.evidence).toBeUndefined();
  expect(learner.comparisons).toEqual([]);
});

it("renders the same response buttons and authentic consequence in either mode", () => {
  for (const props of [{cue:"result" as const}, {onChoose:()=>{}}]) {
    const html=renderToStaticMarkup(createElement(DecisionSurface, {index:0,selected:"b",...props}));
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(html).toContain(words.decisionConsequenceb);
    expect(html).not.toContain(words.decisionConsequencea);
    expect(html.includes("disabled")).toBe(!props.onChoose);
  }
});

it("offers another try when the evidence is partial and requires two distinct options", () => {
  expect(next(learner)).toBe(learner);
  for(const c of ["a","b"] as const) expect(next(click(learner,c)).step).toBe(1);
  const compare = next(click(learner,"c"));
  expect(compare.step).toBe(2);
  expect(next(click(click(compare,"b"),"b")).step).toBe(2);
  for(const c of ["a","b","c"] as const) {
    const done=next(click(click(compare,c),c==="b"?"a":"b"));
    expect(done.step).toBe(3);
    expect(act(done,{type:"back"}).comparisons).toEqual(done.comparisons);
    expect(act(done,{type:"reset"})).toEqual(initialGuide);
  }
});
