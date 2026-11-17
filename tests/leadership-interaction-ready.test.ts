import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { PracticeWorkspace } from "../app/learn/leadership/practice/[competency]/workspace";
import { practiceCases } from "../lib/leadership/practice";

it("prevents a native form submission before the simulation is interactive", () => {
  const html = renderToStaticMarkup(createElement(PracticeWorkspace, { scenario: practiceCases[0] }));
  expect(html).toMatch(/<fieldset disabled=""/);
  expect(html).toMatch(/<button[^>]*type="submit"[^>]*disabled=""/);
  expect(html).toContain("Go to reflection and planning");
  expect(html).toContain(practiceCases[0].smart);
});
