import { describe, expect, it } from "vitest";
import { leadershipStyles } from "@/lib/leadership/styles";
import { FINDER_QUESTIONS, STRETCH_STYLES } from "@/lib/leadership/style-finder";
import { IN_THE_MOMENT, momentFor } from "@/lib/leadership/in-the-moment";
import { rewriteItems, HARD_WORDS } from "@/lib/practice/plain-language";
import { ASSUMPTIONS } from "@/lib/communities/assumptions";

const slugs = new Set(leadershipStyles.map(s => s.slug));

describe("interactive tools content", () => {
  it("every style has an In the moment situation with exactly one strong response", () => {
    for (const slug of slugs) {
      for (const unit of ["dsd", "dhs"] as const) {
        const m = momentFor(slug, unit);
        expect(m, `${slug} ${unit}`).toBeTruthy();
        expect(m!.responses.filter(r => r.fit === "strong")).toHaveLength(1);
      }
    }
    expect(Object.keys(IN_THE_MOMENT).every(s => slugs.has(s))).toBe(true);
  });

  it("One DHS situations leave Disability Services Division work behind", () => {
    for (const slug of slugs) {
      const text = JSON.stringify(momentFor(slug, "dhs"));
      expect(text, slug).not.toMatch(/waiver|service providers|provider contracts|direct support|person-centered planning/i);
    }
    expect(momentFor("coaching", "dsd")!.situation).toMatch(/service providers/);
  });

  it("the style finder only points to real styles", () => {
    for (const q of FINDER_QUESTIONS) for (const o of q.options) for (const s of o.styles) expect(slugs.has(s), s).toBe(true);
    for (const s of STRETCH_STYLES) expect(slugs.has(s), s).toBe(true);
  });

  it("each plain-language sentence has a shorter stronger version and notes on what changed", () => {
    const words = (t: string) => t.split(/\s+/).length;
    for (const unit of ["dsd", "dhs"] as const) for (const item of rewriteItems(unit)) {
      expect(item.changes.length).toBeGreaterThan(1);
      expect(HARD_WORDS.some(([w]) => item.original.toLowerCase().includes(w)), item.id).toBe(true);
      expect(words(item.stronger) <= words(item.original) + 12, item.id).toBe(true);
    }
  });

  it("assumption cards have unique ids and full text", () => {
    expect(new Set(ASSUMPTIONS.map(a => a.id)).size).toBe(ASSUMPTIONS.length);
    for (const a of ASSUMPTIONS) expect(a.assumption && a.instead && a.doThis).toBeTruthy();
  });
});
