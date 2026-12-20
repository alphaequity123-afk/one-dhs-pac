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
