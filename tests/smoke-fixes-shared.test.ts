import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

describe("Sources and further reading on a narrow screen", () => {
  it("wraps a long web address inside the panel", () => {
    const css = read("app/globals.css");
    expect(css).toMatch(/\.source-list :is\(li, a, p\) \{ overflow-wrap: anywhere; \}/);
    expect(css).toMatch(/\.source-list, \.source-list li \{ min-width: 0; \}/);
  });
});
