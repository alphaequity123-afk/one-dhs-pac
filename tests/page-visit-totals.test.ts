import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { countedTarget, tallyTarget, SMALLEST_SHOWN } from "@/lib/quality/tallies";
import { clearPendingVisits, pendingVisits, recordVisit } from "@/lib/quality/visit-buffer";

/** Owner decision, 2026-12-21: pages, not people, are counted, as monthly totals. */
describe("page visit totals", () => {
  afterEach(() => clearPendingVisits());

  it("counts published page addresses only, without query, fragment or personal pages", () => {
    expect(countedTarget("/learn")).toBe("/learn");
    expect(countedTarget("/r/community-somali?ref=email#top")).toBe("/r/community-somali");
    expect(countedTarget("/Learn/")).toBe("/learn");
    expect(countedTarget("/")).toBe("/");
    for (const personal of ["/journal", "/journal/entry", "/personal-settings", "/manage/quality", "/api/ask", "/login", "/owner"]) expect(countedTarget(personal), personal).toBeNull();
    // A search is counted as the page only: the words searched for are dropped.
    expect(countedTarget("/library?q=my name")).toBe("/library");
    for (const odd of ["/a//b", "/<script>", "", 42, null, "/" + "a".repeat(300)]) expect(countedTarget(odd as never)).toBeNull();
    expect(tallyTarget("/learn/leadership/development/listen-and-adapt")).toBe(true);
    expect(SMALLEST_SHOWN).toBe(10);
  });

  it("holds only page addresses and counts until they are written", () => {
    recordVisit("dsd", "/learn"); recordVisit("dsd", "/learn"); recordVisit("dhs", "/learn");
    expect([...pendingVisits()]).toEqual([["dsd /learn", 2], ["dhs /learn", 1]]);
  });

  it("is sent from every page with only the page address, and skips automated browsers", () => {
    const component = readFileSync("components/visit-count.tsx", "utf8");
    expect(component).toContain('JSON.stringify({ target: pathname })');
    expect(component).toContain("webdriver");
    expect(readFileSync("app/layout.tsx", "utf8")).toContain("<VisitCount />");
    const compact = readFileSync("public/essentials/app.js", "utf8");
    expect(compact).toContain('JSON.stringify({ target: location.pathname })');
    expect(compact).toContain("navigator.webdriver");
    const route = readFileSync("app/api/visits/route.ts", "utf8");
    expect(route).not.toMatch(/insert into|user-agent|cookie/i);
  });

  it("tells staff exactly this, and no longer promises that nothing is counted", () => {
    const intro = readFileSync("data/program-introduction.json", "utf8");
    expect(intro).not.toContain("not as an anonymous total");
    expect(intro).toContain("monthly totals for the page and never for a person");
    const short = readFileSync("data/program-introduction-short.json", "utf8");
    expect(short).toContain("we count visits to each page as totals, never who made them");
    expect(short).not.toContain("no record of what you read.");
  });
});
