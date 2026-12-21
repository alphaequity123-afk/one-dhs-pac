import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import goalData from "@/data/equity-toolkit/equity-goals.json";
import { WhereThisFits } from "@/components/where-this-fits";
import { StartingPoint } from "@/components/equity-toolkit/starting-point";
import { render } from "@/lib/essentials/render";
import { carriesOwnerName } from "@/lib/owner-name";
import { FIT_PLACES, FIT_SENTENCES, fitForGoal, whereThisFits, type FitPlace } from "@/lib/program/where-this-fits";

vi.mock("next/image", () => ({ default: () => null }));

const html = (element: React.ReactElement) => renderToStaticMarkup(element);
const esc = (text: string) => text.replace(/&/g, "&amp;").replace(/'/g, "&#x27;").replace(/"/g, "&quot;");

/** The eight places the blueprint names, and the file that shows each one (plus the two new ways in). */
const WIRED: Array<[FitPlace, string, RegExp]> = [
  ["start-decision", "components/equity-toolkit/starting-point.tsx", /<WhereThisFits goal=/],
  ["toolkit-practice", "components/equity-toolkit/toolkit-practice.tsx", /stageIndex === PRACTICE_STAGES\.length - 1 \? <WhereThisFits place="toolkit-practice" \/>/],
  ["community-brief", "app/r/[slug]/page.tsx", /\{community \? <WhereThisFits place="community-brief" \/> : null\}/],
  ["team-kit", "app/learn/leadership/styles/[slug]/team-kit/page.tsx", /<WhereThisFits place="team-kit" \/>/],
  ["psychological-safety", "app/trainings/[id]/page.tsx", /t\.id === "psychological-safety" \? "psychological-safety" : "course-end"/],
  ["course-end", "components/rise/rise-course.tsx", /\{next \? null : <WhereThisFits place="course-end" \/>\}/],
  ["course-end", "components/added-course.tsx", /<WhereThisFits place="course-end" \/>/],
  ["plain-language", "components/plain-language-rewrite.tsx", /<WhereThisFits place="plain-language" \/>/],
  ["calendar", "app/calendar/page.tsx", /<WhereThisFits place="calendar" \/>/],
  ["shared-win", "components/inside-dsd-idea-form.tsx", /whereThisFits\("shared-win"\)/],
  ["shared-win", "lib/essentials/render.ts", /data-where-this-fits="\$\{esc\(fitText\(whereThisFits\("shared-win"\)\)\)\}"/],
];

describe("the where-this-fits table", () => {
  it("has one sentence for each of the six goals and for growth, with the goals' own titles", () => {
    expect(Object.keys(FIT_SENTENCES).sort()).toEqual([...goalData.goals.map(g => g.id), "growth"].sort());
    for (const goal of goalData.goals) {
      const fit = fitForGoal(goal.id as keyof typeof FIT_SENTENCES);
      expect(fit.title).toBe(goal.title);
      expect(fit.href).toBe(`/learn/equity-toolkit/goals#${goal.id}`);
    }
    expect(fitForGoal("growth").href).toBeUndefined();
  });

  it("speaks calmly: one sentence each, no finishing, scoring, requirement or praise words", () => {
    const sentences = [...Object.values(FIT_SENTENCES), ...Object.values(FIT_PLACES).flatMap(p => "sentence" in p ? [p.sentence] : [])];
    for (const sentence of sentences) {
      expect(sentence.split(/(?<=[.!?])\s+/), sentence).toHaveLength(1);
      expect(sentence, sentence).not.toMatch(/\b(you (?:have )?(?:completed|finished|done)|complet\w*|progress|score\w*|required|must|mandatory|compliance|congratulations|well done|great job|goal \d)\b/i);
      expect(sentence.length).toBeLessThan(160);
      expect(carriesOwnerName(sentence)).toBe(false);
    }
  });

  it("stores nothing: the component and table read no browser storage and send nothing", () => {
    for (const file of ["components/where-this-fits.tsx", "lib/program/where-this-fits.ts"]) {
      const source = readFileSync(file, "utf8");
      expect(source, file).not.toMatch(/localStorage|sessionStorage|document\.cookie|fetch\(|navigator\.sendBeacon|"use client"/);
    }
  });
});

describe("where this fits, on the page", () => {
  it("renders one quiet line with the goal's link", () => {
    const line = html(createElement(WhereThisFits, { place: "plain-language" }));
    expect(line).toContain("Where this fits");
    expect(line).toContain(esc(FIT_SENTENCES["equity-goal-6"]));
    expect(line).toContain('href="/learn/equity-toolkit/goals#equity-goal-6"');
    expect(line).toContain("How this connects to Communication and Accessibility");
    expect(line.match(/<p/g)).toHaveLength(1);
  });

  it("gives the calendar its own words and keeps the goal link", () => {
    const fit = whereThisFits("calendar");
    expect(fit.sentence).toMatch(/^Recognizing the days that matter/);
    expect(fit.href).toBe("/learn/equity-toolkit/goals#equity-goal-6");
  });

  it("follows a decision result with the decision kind's own goal", () => {
    const contracts = html(createElement(StartingPoint, { decision: "contracts-grants" }));
    expect(contracts).toContain(esc(FIT_SENTENCES["equity-goal-5"]));
    expect(contracts.indexOf("Where this fits")).toBeGreaterThan(contracts.indexOf("start-decision-result-title"));
    const hiring = html(createElement(StartingPoint, { decision: "workforce" }));
    expect(hiring).toContain(esc(FIT_SENTENCES["equity-goal-3"]));
    // No decision chosen yet: nothing to connect.
    expect(html(createElement(StartingPoint, {}))).not.toContain("Where this fits");
  });

  it("thanks someone for a shared idea with the growth line on the compact Inside DSD page", () => {
    const page = render("inside");
    expect(page).toContain(`data-where-this-fits="${esc(FIT_SENTENCES.growth)}"`);
    expect(readFileSync("public/essentials/app.js", "utf8")).toMatch(/form\.dataset\.whereThisFits/);
  });

  it("is wired into each of the eight places", () => {
    for (const [place, file, pattern] of WIRED) {
      expect(Object.hasOwn(FIT_PLACES, place), place).toBe(true);
      expect(readFileSync(file, "utf8"), `${place} in ${file}`).toMatch(pattern);
    }
  });
});
