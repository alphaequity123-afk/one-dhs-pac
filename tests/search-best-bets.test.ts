import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { bestBets, exactBet, quickEntries } from "@/lib/search/best-bets";
import { HCBS_PAGES } from "@/lib/hcbs/pages";
import { coursesBeforeLessons, groupParts, libraryKeywordQuery, pinnedFirst } from "@/lib/kb/library-order";
import { calendarDate, SEARCH_CALENDAR_YEARS } from "@/lib/search/calendar-date";
import { communityTitle } from "@/lib/community-outreach/communities";
import { ORGANIZATIONS } from "@/lib/community-outreach/organizations";
import bestBetData from "@/data/search/best-bets.json";
import { keywordQuery } from "@/lib/kb/text";
import { leadershipCourseMatches } from "@/components/leadership-search-results";
import { absorbedBy } from "@/lib/leadership/deep";
import { render } from "@/lib/essentials/render";
import { paths } from "@/lib/essentials/content";
import { currentUnit } from "@/lib/unit";
import { SLIDE_COURSES, slideCoursePath } from "@/lib/slides/catalog";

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
    for (const query of ["meetings", "community", "psychological safety", "plain language", "feedback across cultures", "bilingual", "interview panel"]) expect(hrefs(query), query).toEqual([]);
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
    expect(list).toContain('data-exact="culture calendar|dhs culture calendar|cultural calendar|calendar"><a href="/calendar">' + currentUnit().calendar + "</a>");
    expect(list).toContain('<a href="/learn/leadership?full=1#find-a-style">Find your leadership style</a>');
    // Each page is listed once.
    expect(list.match(/href="\/calendar"/g)).toHaveLength(1);
    expect(list.split(`href="${paths.communities}"`)).toHaveLength(2);
    const script = readFileSync("public/essentials/app.js", "utf8");
    expect(script).toContain("li.dataset.exact");
    expect(script).toContain("location.assign(page ? page.href : byId(\"more-search\").href)");
  });

  it("points every best bet at a page this application serves", () => {
    for (const unit of ["dsd", "dhs"] as const) for (const entry of quickEntries(unit)) {
      const path = entry.href.split(/[?#]/)[0];
      const app = `app${path}/page.tsx`;
      const hub = ["/minnesota-communities", "/community-briefs", "/learn/leadership"].includes(path);
      const office = path.startsWith("/support/directory/") && existsSync(`data/reference-pages${path}.json`);
      const slides = SLIDE_COURSES.some(course => path === slideCoursePath(course.slug));
      expect(slides || existsSync(app) || existsSync(`app${path}/route.ts`) || hub || office, `${unit} ${entry.href}`).toBe(true);
    }
  });

  // The questions staff walked on 2026-12-22 whose tool or office search did not offer. Both applications read one list.
  it.each([
    ["get an interpreter", "/support/right-person"],
    ["20 minute team discussion", "/learn/leadership/team-kits"],
    ["equity analysis", "/learn/equity-toolkit"],
    ["plain language notice", "/practice/plain-language"],
    ["Somali organizations Hennepin County", "/community-outreach/organizations?community=somali"],
    ["Tribal Nation contact", "/support/directory/tribal-relations"],
    ["request an accommodation", "/support/directory/employee-accommodation"],
    ["March 9 observance", "/minnesota-communities/calendar?year=2027&month=3&day=9"],
  ])("offers the page for “%s” first in both applications", (query, href) => {
    for (const unit of ["dsd", "dhs"] as const) expect(bestBets(query, unit, 3, "2026-12-23")[0]?.href, unit).toBe(href);
  });

  it("names offices and support pages by their own headings", () => {
    for (const entry of bestBetData.bets.filter(b => b.href.startsWith("/support/directory/"))) {
      expect(JSON.parse(readFileSync(`data/reference-pages${entry.href}.json`, "utf8")).title).toBe(entry.title);
    }
  });

  it("opens the organization directory on a community only when the directory lists that community", () => {
    for (const id of new Set(Object.values(bestBetData.communities))) {
      expect(communityTitle(id), id).toBeTruthy();
      expect(ORGANIZATIONS.some(org => org.communities.includes(id)), id).toBe(true);
    }
    expect(hrefs("community partners")[0]).toBe("/community-outreach/organizations");
  });
});

describe("a date in a search", () => {
  const at = (query: string, now = "2026-12-23") => calendarDate(query, now)?.href.split("?")[1] ?? null;
  it("opens that day, the next time it comes round or in the year typed", () => {
    expect(at("March 9 observance")).toBe("year=2027&month=3&day=9");
    expect(at("what is observed on March 9, 2028?")).toBe("year=2028&month=3&day=9");
    expect(at("9 March holiday")).toBe("year=2027&month=3&day=9");
    expect(at("Dec. 25th")).toBe("year=2026&month=12&day=25");
    expect(at("december 1")).toBe("year=2027&month=12&day=1");
    expect(at("Feb 29")).toBe("year=2028&month=2&day=29");
    expect(calendarDate("March 9", "2026-12-23")?.label).toBe("March 9, 2027");
  });
  it("opens a month when the search is about observances", () => {
    expect(at("observances in March")).toBe("year=2027&month=3");
    expect(at("holidays december")).toBe("year=2026&month=12");
    expect(at("march")).toBeNull();
  });
  it("leaves ordinary words, impossible dates and years without a calendar alone", () => {
    for (const query of ["step 1 may apply", "march on washington", "may 2 people attend", "decision making", "February 30", "March 9 2031", "September", "245D 12 august-like"]) expect(at(query), query).toBeNull();
  });
  it("uses the years the calendar page shows", () => {
    // Read as text: the calendar module is server-only.
    const years = readFileSync("lib/communities/cultural-calendar.ts", "utf8").match(/export const CALENDAR_YEARS: readonly number\[\] = \[([^\]]+)\]/)![1];
    expect(SEARCH_CALENDAR_YEARS).toEqual(years.split(",").map(Number));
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

  it("lists a course once, at its best match, with its lessons under it", () => {
    const hit = (resourceId: string, parentId: string | null = null) => ({ resourceId, parentId });
    const groups = groupParts([hit("lesson-1", "course"), hit("other"), hit("lesson-2", "course"), hit("course"), hit("lesson-x", "unlisted"), hit("lesson-y", "unlisted")]);
    expect(groups.map(g => [g.lead.resourceId, ...g.parts.map(p => p.resourceId)])).toEqual([["course", "lesson-1", "lesson-2"], ["other"], ["lesson-x", "lesson-y"]]);
    expect(groupParts(Array.from({ length: 45 }, (_, i) => hit(String(i))))).toHaveLength(20);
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
