import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
vi.mock("@/lib/db", () => ({ databaseConfigured: () => true }));
vi.mock("@/lib/kb/resources", () => ({ outcomeAreas: async () => [{ id: "language-access", title: "Language access", description: "Communication" }] }));
vi.mock("@/lib/learning/catalog", () => ({
  COURSE_PAGE_SIZE: 24,
  learningCounts: async () => [{ outcome_area_id: "language-access", count: 44 }],
  pathwayCourses: async () => [{ slug: "dc-s93-equity-in-data-analysis", title: "Equity in data analysis", tier: "advanced" }, { slug: "dc-i95-intercultural-skills-for-data-and-research", title: "Intercultural skills for data and research", tier: "advanced" }],
  learningCatalog: async ({ q, page }: { q?: string; page?: number }) => ({ total: q === "missing" ? 0 : 44, pages: 2, page: page || 1, courses: q === "missing" ? [] : [{ slug: "example", title: "A useful course", tier: "foundational", summary: "Practice a skill." }] }),
}));
import LearnPage from "../app/learn/page";
const render = async (query: Record<string, string | string[]> = {}) => renderToStaticMarkup(await LearnPage({ searchParams: Promise.resolve(query) }));
describe("Learn journeys (dsd)", () => {
  // Each application keeps its own approved Learn landing.
  beforeEach(() => { vi.stubEnv("PAC_UNIT", "dsd"); });
  it("gives people direct starting points without the old matrix", async () => {
    const html = await render();
    expect(html).toContain('href="/culture-navigator#resistance-to-equity-work"');
    expect(html).toContain("Learning that supports choice and belonging");
    expect(html).toContain('href="/learn?view=role"');
    expect(html).toContain('href="/learn?view=task"');
    expect(html).not.toContain('id="tasks"');
    expect(html).toContain('id="find-courses"');
    expect(html).toContain('class="learn-practice-row"');
    expect(html).not.toContain('id="roles"');
    expect(html).not.toContain('id="topics-title"');
    expect(html).not.toContain("<table");
  });
  it("opens only the requested exploration view and keeps unknown views on the calm landing", async () => {
    expect(await render({ view: "task" })).toContain('id="tasks"');
    const role = await render({ view: "role" });
    expect(role).toContain('id="roles"');
    expect(role).not.toContain('id="tasks"');
    const topic = await render({ view: "topic" });
    expect(topic).toContain('id="topics-title"');
    expect(topic).not.toContain('id="roles"');
    expect(topic).not.toContain('id="tasks"');
    expect(await render({ view: "unknown" })).not.toContain('id="tasks"');
  });
  it("opens the selected task immediately with course and practice links", async () => {
    const html = await render({ family: "data-research", task: "interpret-evidence" });
    expect(html).toContain("Interpret data and explain findings");
    expect(html).toContain("path=interpret-evidence&amp;family=data-research");
    expect(html).toContain("Prepare an evaluation plan");
    expect(html).not.toContain('id="roles"');
  });
  it("keeps filters and family when paging, and returns useful empty results", async () => {
    const html = await render({ family: "data-research", tier: "foundational", browse: "all" });
    expect(html).toContain("44 courses");
    expect(html).toContain("tier=foundational");
    expect(html).toContain("page=2");
    expect(await render({ q: "missing" })).toContain("No courses match these filters");
  });
  it("handles unknown and repeated URL parameters without losing navigation", async () => {
    expect(await render({ family: "unknown" })).toContain("selection is no longer available");
    expect(await render({ family: ["data-research", "managers"] })).toContain("Learning that supports choice and belonging");
  });
});
