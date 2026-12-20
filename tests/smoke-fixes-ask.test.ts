import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../components/ask-chat.css", import.meta.url), "utf8");

describe("Ask question box: keyboard focus", () => {
  it("shows a solid ring around the whole box while the question box has focus", () => {
    const rule = css.split("\n").find(line => line.includes(".ask-composer:has(textarea:focus-visible)"));
    expect(rule).toBeDefined();
    expect(rule).toMatch(/outline:\s*3px solid var\(--r-navy, #003865\) !important/);
    expect(rule).toMatch(/outline-offset:\s*2px/);
  });
  it("does not change the box when it is not focused", () => {
    const rest = css.split("\n").find(line => line.includes("html body:not(#ask-x) .ask-composer {"));
    expect(rest).toBeDefined();
    expect(rest).not.toMatch(/outline/);
  });
});

const form = readFileSync(new URL("../components/ask-form.tsx", import.meta.url), "utf8");
const body = (name: string) => { const at = form.indexOf(`function ${name}(`); expect(at).toBeGreaterThan(-1); return form.slice(at, form.indexOf("\n  }\n", at)); };

describe("Ask: focus after sending", () => {
  it("returns focus to the question box when a question is sent or a suggested question is chosen", () => {
    expect(body("submit")).toMatch(/keepFocusInAsk\(\);\s*setBusy\(true\)/);
    expect(body("askNext")).toContain("keepFocusInAsk();");
    expect(body("keepFocusInAsk")).toContain('querySelector<HTMLTextAreaElement>("textarea")?.focus()');
  });
  it("does not take focus from another part of the page", () => {
    expect(body("keepFocusInAsk")).toMatch(/closest\("\[data-ask-panel\]"\)\?\.contains\(active\)\) return;/);
  });
  it("still announces the finished answer in a status region", () => {
    expect(form).toContain('setStatus("Answer ready.")');
    expect(form).toMatch(/role="status" aria-live="polite" aria-atomic="true">\{status\}/);
  });
});

describe("Ask: long questions and corrected errors", () => {
  it("does not let the browser cut a long question off without a message", () => {
    const box = form.slice(form.indexOf('<textarea id="ask-question"'), form.indexOf("/>", form.indexOf('<textarea id="ask-question"')));
    expect(box).not.toContain("maxLength");
    expect(box).toContain("onChange={e => takeQuestion(e.target.value)}");
  });
  it("says so, on the page and to a screen reader, when a question is shortened to 2,000 characters", () => {
    const take = body("takeQuestion");
    expect(take).toContain("setQuestion(text.slice(0, MAX_QUESTION)); tell(SHORTENED);");
    expect(form).toContain("const MAX_QUESTION = 2000;");
    expect(form).toMatch(/const SHORTENED = "Your question was shortened to 2,000 characters/);
    expect(form).toContain("const tell = (text: string) => { setNote(text); setStatus(text); };");
    expect(form).toContain('{note ? <p id="ask-note"');
    expect(form).toContain('note ? "ask-note" : ""');
  });
  it("applies the same rule to dictated words", () => {
    expect(body("toggleDictation")).toContain("takeQuestion(join(text))");
    expect(body("toggleDictation")).not.toContain(".slice(0, 2000)");
  });
  it("shows a character count as the question nears the limit", () => {
    expect(form).toContain("const nearLimit = question.length >= MAX_QUESTION - 200;");
    expect(form).toContain('{question.length.toLocaleString("en-US")} of 2,000 characters');
  });
  it("clears an earlier error as soon as the person edits the question", () => {
    expect(body("takeQuestion")).toMatch(/^[^\n]*\n\s*setError\(""\);/);
  });
});
