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
