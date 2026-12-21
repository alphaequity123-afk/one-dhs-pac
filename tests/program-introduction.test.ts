import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import introductionData from "../data/program-introduction.json" with { type: "json" };
import { isPlayable, narrationWords, type ProgramIntroduction } from "../lib/program-introduction/types.ts";

const introduction = introductionData as ProgramIntroduction;
const segments = introduction.segments;

describe("the program introduction", () => {
  it("is eleven segments, numbered in order", () => {
    expect(segments.map(s => s.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });

  it("names a page that exists for every link", () => {
    for (const s of segments) {
      expect(s.links.length, `segment ${s.number} has no links`).toBeGreaterThan(0);
      for (const link of s.links) {
        expect(link.href.startsWith("/"), `${link.href} is not a site path`).toBe(true);
        // A page, or a route handler that serves a complete document at that address, as the
        // Equity Analysis Toolkit has done since December 18, 2026 (app/learn/equity-toolkit/route.ts).
        expect(["page.tsx", "route.ts"].some(file => existsSync(`app${link.href}/${file}`)), `${link.href} has no page`).toBe(true);
      }
    }
  });

  it("carries recording direction for every segment", () => {
    for (const s of segments) {
      expect(s.delivery, `segment ${s.number} has no delivery note`).toBeTruthy();
      expect(s.onScreen, `segment ${s.number} has nothing on screen`).toBeTruthy();
    }
  });

  it("runs close to the stated length", () => {
    const minutes = narrationWords(introduction) / 135;
    expect(Math.abs(minutes - introduction.approxMinutes)).toBeLessThan(1.5);
  });

  // The old site tour read as a menu: every chapter was "this section does X, try opening Y".
  it("is a program overview, not a feature tour", () => {
    const spoken = segments.map(s => s.narration).join(" ");
    const tries = (spoken.match(/\bTry\b/g) ?? []).length;
    expect(tries, "the introduction should not be a list of things to try").toBeLessThan(3);
    expect(spoken).toMatch(/will this help someone serve the next person better/);
  });

  // Mission, the people served and a real ask all have to be in it (owner, 2026-12-21: the introduction talks
  // about the program, not about what it keeps private).
  it("states the mission, names the people served, and asks for something", () => {
    const spoken = segments.map(s => s.narration).join(" ");
    expect(spoken).toMatch(/that is the mission/i);
    expect(spoken).toMatch(/Minnesotans with disabilities and their families/);
    expect(spoken).not.toMatch(/Nothing about a question or an answer is stored|What this protects|own voices/);
    expect(segments.at(-1)?.narration).toMatch(/what I am actually asking of you/);
    expect(segments.at(-1)?.narration).toMatch(/use it once this week/i);
  });

  it("stays speakable: no em dash pileups and no unvoiceable punctuation", () => {
    for (const s of segments) {
      const emDashes = (s.narration.match(/—/g) ?? []).length;
      const sentences = s.narration.split(/[.?!]\s/).length;
      expect(emDashes, `segment ${s.number} leans on em dashes`).toBeLessThanOrEqual(sentences);
      expect(s.narration, `segment ${s.number} has a parenthetical`).not.toMatch(/[()[\]]/);
      expect(s.narration, `segment ${s.number} has a bullet or slash`).not.toMatch(/[•|]/);
    }
  });

  it("has no recording yet, so the page shows the written version", () => {
    expect(introduction.media).toBeNull();
    expect(isPlayable(introduction)).toBe(false);
  });

  // Owner, 2026-12-20: no avatar video. The page is the written introduction and promises no recording.
  it("is a page to read, with no video player", () => {
    expect(existsSync("components/program-introduction-player.tsx")).toBe(false);
    const component = readFileSync("components/program-introduction.tsx", "utf8");
    expect(component).not.toMatch(/<video|ProgramIntroductionPlayer|narrated version/);
    expect(component).toContain("This is the written introduction, and it is complete.");
    expect(readFileSync("app/program-introduction/page.tsx", "utf8")).not.toMatch(/Join Gary Banks|<video/);
  });
});
