import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { lookalikeCommunityFilter } from "@/lib/ask/canonical-evidence";

/**
 * Measured 2026-12-20 on both applications: "What should I know before working with American Indian communities in
 * Minnesota?" cited a history of Minnesota's Indian American community and suggested the Asian Indian brief.
 */
const rows = [
  { slug: "community-native-american", title: "Native American Minnesotans" },
  { slug: "community-tribal-nations", title: "Tribal Nations" },
  { slug: "from-seven-rivers-to-ten-thousand-lakes-minnesota-s-indian-american-community", title: "From Seven Rivers to Ten Thousand Lakes: Minnesota's Indian American Community" },
  { slug: "cultural-intelligence-indian", title: "Indian (Asian Indian) Minnesota" },
  { slug: "community-indian--family", title: "Family" },
  { slug: "cq-southern-asia", title: "When a yes, a date or a quiet concern needs a closer look" },
  { slug: "indian-child-welfare-act-overview", title: "Indian Child Welfare Act overview" },
  { slug: "gc-using-community-briefs", title: "Using Community Briefs Well: Questions, Not Descriptions" },
];
const kept = (question: string) => { const keep = lookalikeCommunityFilter(question); return keep ? rows.filter(keep).map(row => row.slug) : null; };

describe("American Indian and Indian American are different communities", () => {
  it("leaves readings about people from India out of a question about American Indian communities", () => {
    for (const question of [
      "What should I know before working with American Indian communities in Minnesota?",
      "How do I engage Native American elders respectfully?",
      "What does consultation with Tribal Nations require?",
    ]) {
      expect(kept(question), question).toEqual(["community-native-american", "community-tribal-nations", "indian-child-welfare-act-overview", "gc-using-community-briefs"]);
    }
  });

  it("leaves readings about Native people out of a question about Indian American families", () => {
    expect(kept("How can I prepare for a first conversation with an Indian American family about services?")).toEqual([
      "from-seven-rivers-to-ten-thousand-lakes-minnesota-s-indian-american-community", "cultural-intelligence-indian", "community-indian--family",
      "cq-southern-asia", "indian-child-welfare-act-overview", "gc-using-community-briefs",
    ]);
  });

  it("filters nothing when the question names both communities or neither", () => {
    expect(kept("Compare outreach to American Indian communities and Indian American communities.")).toBeNull();
    expect(kept("How do I write a plain-language notice?")).toBeNull();
  });
});
