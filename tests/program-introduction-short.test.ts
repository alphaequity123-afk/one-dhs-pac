import { existsSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import short from "@/data/program-introduction-short.json";

/** Owner, 2026-12-21: the landing page's "Start with the introduction" opens a two-minute short version, read aloud.
 * The page does not name the reader. It talks about the program, not about privacy, and calls the briefs examples to learn from. */
describe("the short version of the introduction", () => {
  it("has its recording, about two minutes, and the words that were recorded", () => {
    expect(existsSync(`public${short.audio}`)).toBe(true);
    expect(statSync(`public${short.audio}`).size).toBeGreaterThan(400_000);
    expect(short.seconds).toBeGreaterThan(60);
    expect(short.seconds).toBeLessThan(150);
    const words = short.paragraphs.join(" ");
    expect(words).toContain("Welcome to People, Access and Culture.");
    expect(words).toContain("Meet the briefs");
    expect(words).toContain("Find help by task");
    expect(words).not.toMatch(/digital twin|Gary|Banks/i);
    expect(words).not.toMatch(/own voices|sign-in|keep private|stays on your own device/i);
    expect(readFileSync("app/program-introduction/page.tsx", "utf8")).not.toMatch(/Read aloud by/);
  });

  it("sits at the top of the introduction page", () => {
    const page = readFileSync("app/program-introduction/page.tsx", "utf8");
    expect(page.indexOf('id="short-version"')).toBeGreaterThan(0);
    expect(page.indexOf('id="short-version"')).toBeLessThan(page.indexOf("<ProgramIntroduction />"));
  });
});
