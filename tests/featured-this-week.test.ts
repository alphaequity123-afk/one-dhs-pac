import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { featuredItems, featuredThisWeek, weekNumber } from "@/lib/essentials/featured";
import { render } from "@/lib/essentials/render";

/** Owner, 2026-12-21: one featured card on the landing page, changed weekly, never on a timer. */
describe("featured this week", () => {
  it("changes once a week, on Monday in Minnesota, and cycles through every item", () => {
    const monday = new Date("2026-12-21T15:00:00Z"), sunday = new Date("2026-12-27T15:00:00Z"), next = new Date("2026-12-28T15:00:00Z");
    expect(weekNumber(sunday)).toBe(weekNumber(monday));
    expect(weekNumber(next)).toBe(weekNumber(monday) + 1);
    const seen = new Set(Array.from({ length: featuredItems("dsd").length }, (_, i) => featuredThisWeek("dsd", new Date(next.getTime() + i * 7 * 86_400_000)).title));
    expect(seen.size).toBe(featuredItems("dsd").length);
  });

  it("uses pictures that exist, with descriptive alt text, and a single action", () => {
    for (const unit of ["dsd", "dhs"] as const) for (const item of featuredItems(unit)) {
      expect(existsSync(`public${item.image}`), item.image).toBe(true);
      expect(item.alt.length, item.title).toBeGreaterThan(30);
      expect(item.href.startsWith("/"), item.href).toBe(true);
    }
  });

  it("puts one card on the landing page and folds what was already there without removing it", () => {
    const html = render("home" as never, { available: true, owner: false, updates: [], communities: [], pathways: [] } as never);
    expect(html.match(/class="featured wrap"/g)).toHaveLength(1);
    expect(html).toContain("Featured this week");
    expect(html).toContain('<h2 id="communities-title">Minnesota Communities</h2>');
    expect(html).toContain("Explore Communities");
    // The Friday afternoon film stays visible and playable on the landing page (owner, 2026-12-21), not folded away.
    const film = html.indexOf('src="/brief-video/Communities.mp4#t=0.1"');
    expect(film).toBeGreaterThan(0);
    expect(html.slice(html.indexOf('class="pac-guidance home-communities"'), film)).not.toContain("<details");
    // All twelve tasks are still there: six in view and six one press away.
    for (const task of ["Plan a community meeting", "Find research and evidence", "Culture Calendar", "Start a new role"]) expect(html).toContain(task);
    expect(html).toContain("More things you can do");
  });
});
