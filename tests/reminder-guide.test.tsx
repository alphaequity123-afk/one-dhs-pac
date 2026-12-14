import { readFileSync, statSync } from "node:fs";
import dialogue from "../lib/equity-toolkit/reminder-dialogue.json";
import kellyTiming from "../lib/equity-toolkit/kelly-timing.json";
import { expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { currentCue, guideReducer as act, initialGuide, type GuideState } from "../lib/equity-toolkit/reminder-guide";
import { DecisionSurface } from "../components/equity-toolkit/decision-surface";
import { GuideNarration } from "../components/equity-toolkit/guide-narration";
import { ToolkitPractice } from "../components/equity-toolkit/toolkit-practice";
import { PRACTICE_WORDING as words } from "../lib/equity-toolkit/practice";

const next = (s:GuideState) => act(s, {type:"advance"});
const click = (s:GuideState, choice:"a"|"b"|"c") => act(s, {type:"choose", choice});
const end = (s:GuideState) => act(s, {type:"ended", cue:currentCue(s)});
const play = (s:GuideState) => act(s, {type:"play"});
const learner = next(next(next(next(initialGuide))));

it("opens the walkthrough without making a decision or starting a timer", () => {
  const guide = renderToStaticMarkup(<ToolkitPractice startGuided />);
  expect(guide).toContain("Play demonstration");
  expect(guide).toContain("Exit guide");
  expect(guide).toContain(words.decisionScenario);
  expect(guide).not.toContain(words.peopleScenario);
  expect(guide).not.toContain("aria-pressed=\"true\"");
  expect(guide).toContain("Full transcript");
  expect(guide).toContain("Kelly");
  expect(guide).toContain("Gary Banks");
  expect(guide).not.toMatch(/autoplay|<video[^>]* src=/i);
  expect(end(initialGuide)).toEqual(initialGuide);
  expect(click(initialGuide,"b")).toEqual(initialGuide);
});

it("introduces Gary by name and role on screen and to screen readers", () => {
  const html = renderToStaticMarkup(<GuideNarration state={next(initialGuide)} send={() => {}} />);
  expect(html).toContain('aria-label="Gary Banks, Equity Consultant"');
  expect(html).toContain("<strong>Gary Banks</strong><span>Equity Consultant</span>");
});

it("pauses, resumes and hands control over only when the learner advances", () => {
  const point = end(play(initialGuide));
  expect(currentCue(point)).toBe("gary");
  const paused = act(point, {type:"pause"});
  expect(end(paused)).toBe(paused);
  const example = end(play(paused));
  expect(currentCue(example)).toBe("choice");
  expect(act(example, {type:"ended", cue:"gary"})).toBe(example);
  const result = end(example);
  expect(currentCue(result)).toBe("result");
  const wait = end(result);
  expect(wait.playback).toBe("ended");
  expect(end(wait)).toBe(wait);
  expect(next(wait)).toEqual(play(learner));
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


it("offers the complete example without sound, including recovery after failed playback", () => {
  const failed = act(end(play(initialGuide)), {type:"error", cue:"gary"});
  expect(failed.playback).toBe("error");
  expect(next(failed)).toEqual(next(next(initialGuide)));
  expect(act(play(learner), {type:"silent"})).toEqual(learner);
  expect(act(next(failed),{type:"back"})).toEqual(next(initialGuide));
});

it("voices only the relevant response and waits for the optional example", () => {
  const evidence = play(learner);
  const compare = next(end(click(evidence, "c")));
  for (const c of ["a","b","c"] as const) {
    const attempt = click(evidence,c);
    const option = click(compare,c);
    expect(currentCue(attempt)).toBe("evidence"+c.toUpperCase());
    expect(currentCue(option)).toBe("option"+c.toUpperCase());
    expect(end(attempt).step).toBe(1);
    expect(end(option).step).toBe(2);
  }
  const apply = next(click(click(compare, "a"), "b"));
  expect(currentCue(end(apply))).toBe("apply");
  expect(end(apply).playback).toBe("ended");
  const reveal = act(end(apply), {type:"reveal"});
  expect(currentCue(reveal)).toBe("reflection");
  expect(currentCue(end(reveal))).toBe("finish");
  expect(end(end(reveal)).playback).toBe("ended");
  const closed = act(reveal,{type:"close"});
  expect(end(closed)).toEqual(end(apply));
  expect(act(reveal,{type:"reset"})).toEqual(initialGuide);
});

it("ships all recordings, synchronized sentence cues, portrait, poster, captions and script", () => {
  const base = "public/learning-media/toolkit-reminders/v1/";
  const { gary, ...kelly } = dialogue;
  expect(Object.keys(kellyTiming).sort()).toEqual(Object.keys(kelly).sort());
  for (const key of Object.keys(kelly) as (keyof typeof kelly)[]) {
    expect(statSync(base+key+".mp3").size).toBeGreaterThan(5000);
    expect(kellyTiming[key]).toHaveLength(kelly[key].length);
    expect(kellyTiming[key][0]).toBe(0);
    expect(kellyTiming[key].every((time,i,arr) => i === 0 || time > arr[i-1])).toBe(true);
  }
  const captions = readFileSync(base+"gary.vtt","utf8").split(/\r?\n/).filter(line => !line.includes("-->") && line && line !== "WEBVTT");
  expect(captions.join(" ")).toBe(gary.join(" "));
  for (const file of ["gary.mp4","gary.jpg","One-DSD-Toolkit-Walkthrough-Script.pdf"])
    expect(statSync(base+file).size).toBeGreaterThan(10000);
  expect(statSync("public/images/learning-guides/C3.upscaled-4k.webp").size).toBeGreaterThan(10000);
});
