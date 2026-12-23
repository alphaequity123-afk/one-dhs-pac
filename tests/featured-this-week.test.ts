import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { picksThisWeek, sections, weekNumber } from "@/lib/essentials/featured";
import { render } from "@/lib/essentials/render";

/** Owner, 2026-12-21: one landing card per section, each with a weekly pick and who it helps, leadership included. */
describe("landing cards, one per section", () => {
  it("changes once a week, on Monday in Minnesota, and cycles through every pick", () => {
    const monday = new Date("2026-12-21T15:00:00Z"), sunday = new Date("2026-12-27T15:00:00Z"), next = new Date("2026-12-28T15:00:00Z");
    expect(weekNumber(sunday)).toBe(weekNumber(monday));
    expect(weekNumber(next)).toBe(weekNumber(monday) + 1);
    for (const [i, section] of sections("dsd").entries()) {
      const seen = new Set(Array.from({ length: section.picks.length }, (_, w) => picksThisWeek("dsd", new Date(monday.getTime() + w * 7 * 86_400_000))[i].pick.title));
      expect(seen.size, section.name).toBe(section.picks.length);
    }
    // The week the owner asked for this, every section shows its first pick: Leadership leads with the sixteen styles.
    const leadership = picksThisWeek("dsd", monday).find((s) => s.name === "Leadership")!;
    expect(leadership.pick.title).toBe("Find your leadership style");
    expect(leadership.pick.short).toContain("Sixteen");
  });

  it("covers every section in the main menu, with pages that exist and pictures that are described", () => {
    for (const unit of ["dsd", "dhs"] as const) {
      const names = sections(unit).map((s) => s.name);
      for (const name of ["Learn", "Practice", "Your work", "Leadership", "Workplace", "Communities"]) expect(names).toContain(name);
      // Not only tasks (owner, 2026-12-21): a card that celebrates sits in the top row.
      expect(names.slice(0, 4)).toContain(unit === "dsd" ? "Amplify Equity" : "Celebrate");
      expect(names.slice(0, 4)).toContain("Leadership");
      for (const section of sections(unit)) {
        expect(section.who.startsWith("For "), section.name).toBe(true);
        expect(existsSync(`public/essentials/${section.image}-small.avif`), section.image).toBe(true);
        for (const pick of section.picks) {
          expect(pick.href.startsWith("/"), pick.href).toBe(true);
          if (pick.image) {
            expect(existsSync(`public${pick.image}`), pick.image).toBe(true);
            expect((pick.alt ?? "").length, pick.title).toBeGreaterThan(30);
          }
        }
      }
      // No two cards share a picture, in any week.
      const pictures = sections(unit).map((s) => s.image);
      expect(new Set(pictures).size).toBe(pictures.length);
    }
  });

  it("opens Minnesota Communities at its welcome film, without the lead-in film", () => {
    const html = render("communities" as never, { available: true, owner: false, updates: [], communities: [], pathways: [] } as never);
    expect(html).toContain('id="welcome"');
    expect(html).toContain("Welcome to Minnesota Communities");
    const welcome = html.slice(html.indexOf('id="welcome"'));
    expect(welcome.indexOf("/brief-video/What-Happens-Next.mp4")).toBeLessThan(welcome.indexOf("<details"));
    // Owner, 2026-12-21: the 1:13 lead-in film is gone everywhere; the narrated 7:19 film stays.
    expect(html).not.toContain("/brief-video/Communities.mp4");
    expect(html).not.toContain("What happens next?");
  });

  it("shows eight section cards on the landing page, and no round button", () => {
    const html = render("home" as never, { available: true, owner: false, updates: [], communities: [], pathways: [] } as never);
    expect(html.match(/class="tile section-tile"/g)).toHaveLength(8);
    expect(html).toContain('<p class="tile-section">Leadership</p>');
    expect(html).toContain("For anyone who leads a team, a meeting or a project");
    expect(html).toMatch(/href="[^"]*#welcome"/);
    expect(html).toContain('href="/program-introduction">New here? <strong>Start with the introduction</strong></a>');
    expect(html).not.toContain("briefs-circle");
    expect(html).not.toContain("home-communities");
    // All twelve tasks are still there: six in view and six one press away.
    for (const task of ["Plan a community meeting", "Find research and evidence", "Culture Calendar", "Start a new role"]) expect(html).toContain(task);
    expect(html).toContain("More things you can do");
  });
});

// Owner, 2026-12-21: the landing page talks about the program, not about sign-in or tracking.
describe("the landing page's welcome", () => {
  it("does not lead with a sign-in or tracking reassurance", async () => {
    const { readFileSync } = await import("node:fs");
    expect(readFileSync("lib/essentials/render.ts", "utf8")).not.toMatch(/trust-line|nothing here tracks who you are or reports to your supervisor/);
  });
});
