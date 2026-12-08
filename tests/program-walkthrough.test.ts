import { describe, expect, it } from "vitest";
import walkthrough from "../data/program-walkthrough-dsd.json";

describe("One DSD program walkthrough", () => {
  it("has ten chapters in order, each with three points, narration and in-app links", () => {
    expect(walkthrough.chapters.map(c => c.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    walkthrough.chapters.forEach((c, i) => {
      if (i) expect(c.start).toBeGreaterThan(walkthrough.chapters[i - 1].start);
      expect(c.points).toHaveLength(3);
      expect(c.narration.length).toBeGreaterThan(40);
      expect(c.links.length).toBeGreaterThan(0);
      for (const l of c.links) expect(l.href).toMatch(/^\/(?!\/)/);
    });
    expect(walkthrough.chapters.at(-1)!.start).toBeLessThan(walkthrough.durationSeconds);
  });
  it("uses no system wording and no promises the site cannot keep (owner, 2026-12-05 and 2026-12-07)", () => {
    const text = JSON.stringify(walkthrough);
    expect(text).not.toMatch(/\bAI\b|AI-generated|artificial intelligence/i);
    expect(text).not.toMatch(/zero tracking|no tracking|strictly voluntary|door is always open/i);
  });
});
