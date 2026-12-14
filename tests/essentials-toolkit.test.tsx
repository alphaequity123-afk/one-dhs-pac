import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { ToolkitPractice } from "../components/equity-toolkit/toolkit-practice";
import { PRACTICE_STAGES, PRACTICE_WORDING } from "../lib/equity-toolkit/practice";
test("practice opens on just the first decision and distinguishes the course", () => {
  const html = renderToStaticMarkup(createElement(ToolkitPractice));
  expect(html).toContain("six toolkit steps");
  expect(html).toContain("1 of " + PRACTICE_STAGES.length);
  expect(html).toContain(PRACTICE_WORDING.decisionScenario);
  expect(html).not.toContain(PRACTICE_WORDING.peopleScenario);
  expect(html.match(/aria-pressed="false"/g)?.length).toBeGreaterThanOrEqual(3);
});

test("every practice choice has an outcome to compare and a prompt for work", () => {
  for (const step of PRACTICE_STAGES) {
    expect(PRACTICE_WORDING[step + "Scenario"]).toBeTruthy();
    expect(PRACTICE_WORDING[step + "DraftHelp"]).toBeTruthy();
    const outcomes = new Set();
    for (const choice of ["a", "b", "c"]) {
      expect(PRACTICE_WORDING[step + "Choice" + choice]).toBeTruthy();
      const feedback = PRACTICE_WORDING[step + "Consequence" + choice];
      expect(feedback).toBeTruthy();
      outcomes.add(feedback);
    }
    expect(outcomes.size).toBe(3);
  }
});
