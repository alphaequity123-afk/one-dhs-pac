import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { guideDownloads, leadershipStyles, styleForScenario, styleGroups, styleScenarioId, stylesInGroup } from "@/lib/leadership/styles";
import { getLeadershipPage } from "@/lib/leadership/program";

describe("leadership styles guide", () => {
  it("has sixteen styles, four in each of the four groups", () => {
    expect(leadershipStyles).toHaveLength(16);
    expect(styleGroups).toHaveLength(4);
    for (const group of styleGroups) expect(stylesInGroup(group.id)).toHaveLength(4);
  });

  it("gives every style each part of the page", () => {
    for (const style of leadershipStyles) {
      expect(style.look.paragraphs.length, style.slug).toBeGreaterThan(0);
      expect(Object.values(style.swot).every(part => part.length > 0), style.slug).toBe(true);
      expect(style.impact.points, style.slug).toHaveLength(5);
      expect(style.impact.what_to_do.length, style.slug).toBeGreaterThan(0);
      for (const slug of style.related) expect(leadershipStyles.some(s => s.slug === slug), `${style.slug} -> ${slug}`).toBe(true);
    }
  });

  it("links every style to its practice scenario and back", () => {
    for (const style of leadershipStyles) {
      expect(getLeadershipPage(styleScenarioId(style.slug)), style.slug).toBeDefined();
      expect(styleForScenario(styleScenarioId(style.slug))?.slug).toBe(style.slug);
    }
  });

  it("follows the program's wording rules", () => {
    const text = JSON.stringify(leadershipStyles);
    for (const banned of ["DEIA", "DEI ", "DEAI", "unconscious bias", "Leading Self", "Leading Others", "Leading the Organization", "Getting Work Done", " tutor", " AI "]) {
      expect(text, banned).not.toContain(banned);
    }
  });

  it("ships the full guide as Word and PDF for both applications", () => {
    for (const unit of ["dsd", "dhs"] as const) {
      for (const file of Object.values(guideDownloads(unit))) expect(existsSync(join(process.cwd(), "public", file)), file).toBe(true);
    }
  });
});
