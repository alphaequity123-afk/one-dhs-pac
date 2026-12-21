import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { bestBets, exactBet, quickEntries } from "@/lib/search/best-bets";
import { HCBS_PAGES } from "@/lib/hcbs/pages";
import { coursesBeforeLessons, libraryKeywordQuery, pinnedFirst } from "@/lib/kb/library-order";
import { keywordQuery } from "@/lib/kb/text";
import { leadershipCourseMatches } from "@/components/leadership-search-results";
import { absorbedBy } from "@/lib/leadership/deep";
import { render } from "@/lib/essentials/render";

/** Usability re-measure, 2026-12-21, issues 1 and 5: the site's own pages answer common searches. */
describe("best bets for common searches", () => {
  const hrefs = (query: string, unit: "dsd" | "dhs" = "dsd") => bestBets(query, unit).map(bet => bet.href);

  it("offers the HCBS front door and its two pages for HCBS words and program acronyms", () => {
    for (const query of ["HCBS", "home and community-based services", "Home and community based services", "waiver", "Waiver Reimagine", "CADI", "CADI waiver eligibility", "cdcs"]) {
      for (const unit of ["dsd", "dhs"] as const) expect(hrefs(query, unit).sort(), `${query} (${unit})`).toEqual(["/hcbs", "/hcbs/equity-questions", "/hcbs/waiver-reimagine"]);
    }
    expect(hrefs("Waiver Reimagine")[0]).toBe("/hcbs/waiver-reimagine");
    expect(hrefs("CADI")[0]).toBe("/hcbs");
  });

  it("names each HCBS page by its own heading, so a result opens the page it names", () => {
    for (const page of HCBS_PAGES) {
      const bet = bestBets("HCBS", "dsd").find(b => b.href === page.path);
      expect(bet?.title, page.path).toBe(page.title);
    }
  });

  it("offers Minnesota Communities for community briefs, the style finder for leadership styles, and the calendar", () => {
    expect(hrefs("community briefs")[0]).toBe("/minnesota-communities");
    expect(hrefs("community briefs", "dhs")[0]).toBe("/community-briefs");
    expect(hrefs("leadership styles")[0]).toBe("/learn/leadership?full=1#find-a-style");
    expect(hrefs("leadership style")[0]).toBe("/learn/leadership?full=1#find-a-style");
    expect(hrefs("Culture Calendar")[0]).toBe("/calendar");
    expect(bestBets("Culture Calendar", "dhs")[0].title).toBe("DHS Culture Calendar");
  });

  it("stays out of the way for other searches", () => {
    for (const query of ["meetings", "community", "psychological safety", "plain language", "feedback across cultures", "bilingual"]) expect(hrefs(query), query).toEqual([]);
    // "BI" counts only as an acronym in capitals or before "waiver" (data/search/acronyms.json).
    expect(hrefs("bi weekly report")).toEqual([]);
    expect(hrefs("BI waiver")).toContain("/hcbs");
  });

  it("lets Enter open a page whose exact name was typed", () => {
    expect(exactBet("Culture Calendar", "dsd")?.href).toBe("/calendar");
    expect(exactBet("  culture   calendar ", "dhs")?.title).toBe("DHS Culture Calendar");
    expect(exactBet("Culture Calendar events", "dsd")).toBeNull();
    expect(exactBet("waiver", "dsd")).toBeNull();
  });

  it("puts the best bets first in the header Search, with acronyms as match words and exact names for Enter", () => {
    const html = render("home" as never, { available: true, owner: false, updates: [], communities: [], pathways: [] } as never);
    const list = html.slice(html.indexOf('id="results"'), html.indexOf("</ul>", html.indexOf('id="results"')));
    const first = list.match(/<li data-key="([^"]*)" data-exact="([^"]*)"><a href="([^"]*)">/)!;
    expect(first[3]).toBe("/hcbs");
    expect(first[1]).toContain("CADI");
    expect(first[1]).toContain("home and community based services");
    expect(list).toContain('data-exact="culture calendar|dhs culture calendar|cultural calendar|calendar"><a href="/calendar">Culture Calendar</a>');
    expect(list).toContain('<a href="/learn/leadership?full=1#find-a-style">Find your leadership style</a>');
    // Each page is listed once.
    expect(list.match(/href="\/calendar"/g)).toHaveLength(1);
    expect(list.match(/href="\/minnesota-communities"/g)).toHaveLength(1);
    const script = readFileSync("public/essentials/app.js", "utf8");
    expect(script).toContain("li.dataset.exact");
    expect(script).toContain("location.assign(page ? page.href : byId(\"more-search\").href)");
  });

  it("points every best bet at a page this application serves", () => {
    for (const unit of ["dsd", "dhs"] as const) for (const entry of quickEntries(unit)) {
      const path = entry.href.split(/[?#]/)[0];
      const app = `app${path}/page.tsx`;
      const hub = ["/minnesota-communities", "/community-briefs", "/learn/leadership"].includes(path);
      expect(existsSync(app) || hub, `${unit} ${entry.href}`).toBe(true);
    }
  });
});

describe("the Library search", () => {
  it("searches a program acronym and its full name together, and leaves other searches as they were", () => {
    expect(libraryKeywordQuery("CADI")).toBe("(cadi | (community & access & disability & inclusion))");
    expect(libraryKeywordQuery("CADI eligibility")).toContain("(cadi | (community & access & disability & inclusion))");
    for (const query of ["plain language", "meetings with families", "feedback across cultures"]) expect(libraryKeywordQuery(query)).toBe(keywordQuery(query));
  });

  it("places the program record an acronym names first, once", () => {
    const hit = (resourceId: string, parentId: string | null = null) => ({ resourceId, parentId });
    expect(pinnedFirst([hit("cadi-summary")], [hit("cida-center"), hit("cadi-summary"), hit("adc")]).map(h => h.resourceId)).toEqual(["cadi-summary", "cida-center", "adc"]);
    expect(pinnedFirst([], Array.from({ length: 25 }, (_, i) => hit(String(i))))).toHaveLength(20);
  });

  it("lists a course before its own lessons, and keeps everything else in rank order", () => {
    const hit = (resourceId: string, parentId: string | null = null) => ({ resourceId, parentId });
    const ordered = coursesBeforeLessons([hit("other"), hit("lesson-1", "course"), hit("lesson-2", "course"), hit("course"), hit("lesson-x", "unlisted")]);
    expect(ordered.map(h => h.resourceId)).toEqual(["other", "course", "lesson-1", "lesson-2", "lesson-x"]);
  });
});

describe("leadership course results", () => {
  it("lists an earlier course under the title of the course page it opens", () => {
    expect(absorbedBy("ic-4-4")?.id).toBe("lo-c01");
    const [first, ...rest] = leadershipCourseMatches("Feedback across cultures");
    expect(first).toEqual({ id: "lo-c01", title: "Feedback that changes the next attempt", includes: ["Feedback across cultures"] });
    expect(rest.map(c => c.id)).not.toContain("ic-4-4");
    // A course that was not folded into another keeps its own title and address.
    expect(leadershipCourseMatches("psychological safety").map(c => c.id)).toContain("lo-c02");
    expect(new Set(leadershipCourseMatches("feedback").map(c => c.id)).size).toBe(leadershipCourseMatches("feedback").length);
  });
});
