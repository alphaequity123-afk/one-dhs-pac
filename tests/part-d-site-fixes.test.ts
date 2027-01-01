import { afterEach, describe, expect, it, vi } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { unitRedirects, equityToolkitHref, DHS_EQUITY_TOOLKIT } from "@/lib/unit-redirects";
import { legacyPracticeHref, practiceRoutes } from "@/lib/dsd-practice/legacy-routes";
import { guides } from "@/lib/dsd-practice/guides";
import { TOOLS } from "@/lib/analysis-toolkit/tools";
import { LEARNING_PATHS } from "@/lib/learning/paths";
import { PRACTICE_ASK_QUESTIONS } from "@/lib/learning/practice-ask";
import { finderTasks } from "@/lib/task-finder";
import { currentUnit } from "@/lib/unit";
import { insideDsdSections, INSIDE_DSD_CARDS } from "@/lib/inside-dsd";

afterEach(() => vi.unstubAllEnvs());

const target = (unit: "dhs" | "dsd", path: string) => unitRedirects(unit).find(r => r.source === path)?.destination;

describe("site addresses that would fall through to the One DSD program", () => {
  it("sends One DHS readers to One DHS pages", () => {
    expect(target("dhs", "/equity-review")).toBe("/learn/equity-toolkit");
    expect(target("dhs", "/equity-policy")).toBe("/r/department-of-human-services-equity-policy-policy-summary");
    expect(target("dhs", "/minnesota-communities")).toBe("/library?collection=minnesota-communities");
    expect(target("dhs", "/program-foundation")).toBe("/user-guide");
  });
  it("no longer redirects pages moved into this application for both sites (zone retirement phase 1)", () => {
    for (const path of ["/learn/equity-toolkit", "/learn/equity-toolkit/:path*", "/learn/equity-toolkit/goals", "/minnesota-communities/calendar", "/about", "/site-map"]) {
      expect(target("dhs", path)).toBeUndefined();
    }
  });
  it("leaves One DSD on the program's pages: /trainings, and the One DHS address of the briefs index", () => {
    expect(unitRedirects("dsd")).toEqual([
      { source: "/trainings", destination: "/learn", permanent: false },
      { source: "/community-briefs", destination: "/minnesota-communities", permanent: false },
    ]);
    expect(target("dhs", "/community-briefs")).toBeUndefined();
    expect(target("dhs", "/trainings")).toBe("/learn");
  });
  it("never redirects an address that is a page of this application, or into another redirect", () => {
    for (const unit of ["dhs", "dsd"] as const) {
      const list = unitRedirects(unit);
      const sources = new Set(list.map(r => r.source));
      for (const r of list) expect(sources.has(r.destination.split("?")[0])).toBe(false);
      expect(sources.has("/minnesota-communities/prepare")).toBe(false);
      expect(sources.has("/minnesota-communities/assumptions")).toBe(false);
    }
    expect(existsSync("app/minnesota-communities/prepare/page.tsx")).toBe(true);
    expect(existsSync("app/minnesota-communities/assumptions/page.tsx")).toBe(true);
  });
  it("follows the unit set for the build in next.config.ts", async () => {
    const config = (await import("../next.config")).default;
    vi.stubEnv("PAC_UNIT", "dhs");
    expect((await config.redirects!()).some(r => r.source === "/equity-policy")).toBe(true);
    vi.stubEnv("PAC_UNIT", "dsd");
    const dsd = await config.redirects!();
    expect(dsd.some(r => r.source === "/equity-policy" || r.source === "/minnesota-communities" || r.source === "/about")).toBe(false);
    expect(dsd.some(r => r.source === "/trainings" && r.destination === "/learn")).toBe(true);
  });
  it("points the fairness task and toolkit links at each unit's toolkit", () => {
    expect(equityToolkitHref("dhs")).toBe("/learn/equity-toolkit/resources");
    expect(equityToolkitHref("dsd")).toBe("/learn/equity-toolkit/resources");
    const pick = (id: "dhs" | "dsd") => finderTasks(currentUnit(id)).find(t => t.id === "decision")!.picks[0].href;
    expect(pick("dhs")).toBe("/learn/equity-toolkit/resources");
    expect(pick("dsd")).toBe("/learn/equity-toolkit/resources");
  });
  it("links both calendars to the full calendar, which is now a page of this application", () => {
    const page = readFileSync("app/calendar/page.tsx", "utf8");
    expect(page).toMatch(/fullCalendar \? <p><Link href="\/minnesota-communities\/calendar">/);
    expect(page).toContain("const fullCalendar = true");
    expect(existsSync("app/minnesota-communities/calendar/page.tsx")).toBe(true);
  });
});

describe("former practice addresses", () => {
  it("opens the equity tools for gp-7 and gp-12", () => {
    expect(legacyPracticeHref("gp-7")).toBe("/practice/analysis-toolkit?tool=equityia");
    expect(legacyPracticeHref("gp-12")).toBe("/r/equity-impact-questions-for-policy-budget-technology-and-procurement");
    expect(TOOLS.find(t => t.id === "equityia")?.name).toBe("Equity impact assessment");
  });
  it("keeps the other guides under /practice/disability", () => {
    expect(legacyPracticeHref("gp-10")).toBe("/practice/disability/funding");
    expect(legacyPracticeHref("measurement")).toBe("/practice/disability/data");
    expect(legacyPracticeHref("unknown")).toBeUndefined();
    for (const value of Object.values(practiceRoutes)) if (!value.startsWith("/")) expect(guides.some(g => g.id === value)).toBe(true);
  });
  it("links the funding path to the funding guide and the decision path to the new gp-7 target", () => {
    const practice = (title: string) => LEARNING_PATHS.find(p => p.practice.title === title)!.practice.href;
    expect(practice("Analyze a funding proposal")).toBe("/practice/disability/funding");
    expect(practice("Analyze a proposed decision")).toBe("/practice/gp-7");
    for (const id of Object.keys(PRACTICE_ASK_QUESTIONS)) if (id.startsWith("gp-")) expect(legacyPracticeHref(id)).toBeDefined();
  });
});

describe("Across DHS resource counts", () => {
  it("count what the area page lists, not every mapping row", async () => {
    vi.resetModules();
    const queries: string[] = [];
    const db = Object.assign((strings: TemplateStringsArray) => {
      queries.push(strings.join("?"));
      return Promise.resolve(queries.length === 1 ? [{ area_id: "equity-inclusion", n: 1 }, { area_id: "big", n: 75 }] : []);
    }, { unsafe: (text: string) => text });
    vi.doMock("server-only", () => ({}));
    vi.doMock("@/lib/db", () => ({ sql: () => db }));
    const { areaCounts, AREA_RESOURCE_LIMIT } = await import("@/lib/workforce/resources");
    const counts = await areaCounts();
    expect(counts.get("equity-inclusion")).toBe(1);
    expect(counts.get("big")).toBe(AREA_RESOURCE_LIMIT);
    const sql = queries[0];
    expect(sql).toContain("r.status = 'published'");
    expect(sql).toContain("r.parent_id is null");
    expect(sql).toContain("count(distinct r.id)");
    expect(sql).toContain("c.parent_id = a.id");
    vi.doUnmock("@/lib/db");
  });
  it("map the retired toolkit templates to no area, and their live replacements to the same areas", () => {
    const areas = JSON.parse(readFileSync("data/workforce/areas.json", "utf8")).items;
    expect(areas["procurement-and-grant-equity-worksheet-template"]).toEqual([]);
    expect(areas["tribal-consultation-screening-checklist-template"]).toEqual([]);
    expect(areas["equity-in-contracts-grants-and-procurement-where-the-questions-belong"]).toContain("finance");
    expect(areas["community-tribal-nations"]).toBeUndefined();
    expect(existsSync("app/learn/tribal-referral/page.tsx")).toBe(true);
  });
});

describe("Inside DSD", () => {
  it("shows only sections with content", () => {
    expect(insideDsdSections([])).toEqual({ happening: [], showHappening: false, showHeard: false });
    expect(insideDsdSections([{ id: 1, title: "You asked for quieter meetings", summary: "We moved the meeting." }]).showHeard).toBe(true);
    const cards = INSIDE_DSD_CARDS.map(c => c.id === "gatherings" ? { ...c, items: [{ title: "Monthly gathering", text: "First Tuesday." }] } : c);
    const shown = insideDsdSections([], cards);
    expect(shown.showHappening).toBe(true);
    expect(shown.happening.map(c => c.id)).toEqual(["gatherings"]);
  });
});
