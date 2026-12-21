import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LessonPlayer } from "../components/elearning/lesson-player";
import { EQUITY_IN_PRACTICE_COURSE } from "../lib/elearning/equity-in-practice";

const MODULES = EQUITY_IN_PRACTICE_COURSE.modules;

const source = readFileSync(new URL("../components/elearning/lesson-player.tsx", import.meta.url), "utf8");

/**
 * Smoke report 2026-12-20 (found in source): the knowledge check kept its selected answer and feedback when the
 * learner moved to the next question topic, because React reused the mounted question for the next topic.
 */
describe("Knowledge checks in the Equity in Practice lessons", () => {
  it("has question topics in a row, which is where the carried-over answer showed", () => {
    const question = (kind: string) => kind === "choice" || kind === "truefalse";
    const inARow = MODULES.some(m => m.topics.some((t, i) => i > 0 && question(t.kind) && question(m.topics[i - 1].kind)));
    expect(inARow).toBe(true);
  });
  it("mounts each topic afresh, so one question's choice and feedback never appear on the next", () => {
    expect(source).toContain("<TopicBody key={at} topic={topic} storeKey={`${storageKey}:answer:${at}`} />");
  });
  it("opens a question with nothing selected, no feedback and Check answer waiting for a choice", () => {
    const lesson = MODULES.find(m => m.topics.some(t => t.kind === "truefalse"))!;
    const topics = lesson.topics.filter(t => t.kind === "truefalse" || t.kind === "choice");
    const html = renderToStaticMarkup(createElement(LessonPlayer, { storageKey: "test", topics, finish: { text: "Done." } }));
    expect(html).toContain('<fieldset class="pi-check">');
    expect(html).not.toMatch(/<input[^>]*checked=""/);
    expect(html).not.toContain("pi-feedback");
    expect(html).toMatch(/<button type="button" class="pi-btn" disabled="">Check answer<\/button>/);
  });
});
