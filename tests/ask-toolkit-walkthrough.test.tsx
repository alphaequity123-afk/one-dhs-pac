import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { AskForm } from "../components/ask-form";
import { WorkLensProvider } from "../components/work-lens";
import { wantsToolkitWalkthrough } from "../lib/ask/toolkit-walkthrough";

const prompt = "Show me how to use the Equity Analysis Toolkit.";
const href = "/learn/equity-toolkit/practice?guide=reminders#try-a-practice-decision";

describe("One DSD Ask walkthrough", () => {
  it.each([
    prompt,
    "I want you to show me in real time how to use the Equity Analysis Toolkit.",
    "Would you show me how I would use the equity toolkit?",
    "Could you please walk me through the DHS Equity Analysis Toolkit?",
    "Show me, step by step, how the equity toolkit works.",
    "How can I use the Equity Analysis Toolkit?",
    "Give me a guided walkthrough of the equity analysis tool kit.",
    "Equity Analysis Toolkit demo",
    "Please demonstrate the equity toolkit in real time!",
  ])("recognizes a direct demonstration request: %s", question => {
    expect(wantsToolkitWalkthrough(question, "dsd", false)).toBe(true);
  });

  it.each([
    "Show me how to use the Equity Analysis Toolkit for my budget.",
    "Walk me through the equity toolkit and compare it with CLAS.",
    "Where can I find the Equity Analysis Toolkit? Include a link.",
    "Which team should use the equity toolkit?",
    "I do not want an Equity Analysis Toolkit demo.",
    "Walk me through the leadership toolkit.",
    "Help me write a notice",
    "",
  ])("leaves regular Ask requests alone: %s", question => {
    expect(wantsToolkitWalkthrough(question, "dsd", false)).toBe(false);
  });

  it("preserves the file flow and other program", () => {
    expect(wantsToolkitWalkthrough(prompt, "dsd", true)).toBe(false);
    expect(wantsToolkitWalkthrough(prompt, "dhs", false)).toBe(false);
  });

  it("offers a native launch link on the full Ask page without opening the exercise", () => {
    for (const q of ["", prompt]) {
      const html = renderToStaticMarkup(<WorkLensProvider unit="dsd"><AskForm initialQuestion={q} /></WorkLensProvider>);
      expect(html).toContain(`<a href="${href}">Start the Equity Analysis Toolkit walkthrough</a>`);
      expect(html).toContain("fictional service reminder");
    }
  });

  it("keeps the suggestion off unrelated questions and compact forms", () => {
    expect(renderToStaticMarkup(<WorkLensProvider unit="dsd">
      <AskForm initialQuestion="How do I plan a meeting?" />
      <AskForm compact />
    </WorkLensProvider>)).not.toContain(href);
    expect(renderToStaticMarkup(<WorkLensProvider unit="dhs"><AskForm /></WorkLensProvider>)).not.toContain(href);
  });
});
