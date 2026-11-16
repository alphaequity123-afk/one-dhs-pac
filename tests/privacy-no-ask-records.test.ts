import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

describe("Ask keeps no record of questions (owner decision 2026-11-16)", () => {
  it("never writes a question or answer to the database", () => {
    expect(read("lib/ask/ask.ts")).not.toMatch(/insert\s+into\s+ask_log/i);
  });
  it("never puts a question in the web address", () => {
    expect(read("components/ask-form.tsx")).not.toMatch(/\/ask\?q=/);
  });
});
