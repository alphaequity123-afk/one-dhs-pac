import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ databaseConfigured: () => true }));
vi.mock("@/lib/ask/retrieve", () => ({ retrieve: async () => ({ passages: [] }) }));
import { GET } from "@/app/api/search/route";
import { quickEntries } from "@/lib/search/best-bets";
import { quickWork } from "@/lib/search/connected";
import { searchKey, withStaffDestinations } from "@/lib/search/staff-destinations";
import { PROGRAMS } from "@/lib/workforce/programs";
import { decisions, decisionUrl } from "@/lib/program/action";
import sources from "@/data/program/equity-sources.json";
import courses from "@/data/program/disability-courses.json";

const cases = [
  ["equity analysis toolkit", "/learn/equity-toolkit"],
  ["language access", "/access-and-support#language"],
  ["reasonable accommodation", "/access-and-support#equal"],
  ["conflict resolution", "/access-and-support#conflict"],
  ["Olmstead Plan", "/olmstead"],
  ["16 leadership styles", "#find-a-style"],
  ["African American and Black Minnesotans", "/minnesota-communities/african-american"],
  ["Somali Minnesotans", "/minnesota-communities/somali"],
  ["direct support workforce survey 2025", "source=direct-support-workforce-survey-2025"],
  ["MnCHOICES assessment completion dashboard", "topic=completion#completion"],
  ["LTSS demographics by language", "source=ltss-demographic-dashboard"],
  ["Comprehensive Aging Survey", "source=comprehensive-aging-survey"],
  ["Employment First data dashboards", "source=employment-first-data-dashboards"],
  ["community first services and supports", "program=cfss#program"],
  ["BI waiver", "program=bi-waiver#program"],
  ["mental health grants", "accessible-mental-health-services-grants"],
  ["MinnesotaCare", "program=minnesotacare#program"],
  ["housing stabilization services", "moved=7#office"],
  ["program areas and work situations", "/work/programs"],
  ["State Demographic Center", "source=minnesota-population-estimates"],
  ["Hmong Minnesotans", "/minnesota-communities/hmong"],
  ["where to live Olmstead", "case=home-choice#decision"],
  ["CFSS", "program=cfss#program"],
  ["14(c) subminimum wage reporting policy", "/r/annual-reporting-by-providers-that-pay-subminimum-wages"],
  ["CADI waiver eligibility", "/r/community-access-for-disability-inclusion-waiver-policy-summary"],
  ["how to get an interpreter", "/access-and-support#language"],
  ["disability training when a meeting looks accessible", "course=mcd-270"],
  ["Rondo", "/african-american#community-life"],
  ["HEARD II", "topic=interviews#interviews"],
  ["waiver reimagine", "/hcbs/waiver-reimagine"],
  ["MinneostaCare", "program=minnesotacare#program"],
  ["Data and dashboards", "/work/equity-data"],
  ["Employment First", "source=employment-first-data-dashboards"],
  ["Office of Strategy and Solutions", "program=strategy-performance#program"],
  ["Medicaid providers accepting new patients", "work=managed#work"],
  ["LTSS", "source=ltss-demographic-dashboard"],
  ["MnCHOICES", "source=mnchoices-assessment-tracking-and-review"],
  ["equity work plan", "#equity-work-plan"],
  ["Minnesota Council on Disability", "view=council"],
  ["14(c) wage reports", "source=employment-first-data-dashboards"],
];
const menus = (["dhs", "dsd"] as const).map(unit => withStaffDestinations(quickEntries(unit)));
async function api(q: string) {
  const response = await GET(new Request("https://test.local/api/search?q=" + encodeURIComponent(q)));
  expect(response.status).toBe(200);
  return response.json();
}
describe("Staff Search across the compact header, global Search and Library", () => {
  it.each(cases)("routes %s to the specific destination", async (q, expected) => {
    const target = quickWork(q)[0].href;
    expect(target).toContain(expected);
    expect((await api(q)).pages[0]?.href).toBe(target);
    for (const menu of menus) {
      const item = menu.find(row => searchKey(row.title) === searchKey(q) || row.exact.includes(searchKey(q)));
      expect(item?.href).toBe(target);
    }
  });
  it("keeps policy lookups distinct from earnings, counts and county reports", () => {
    expect(quickWork("Where is the annual reporting policy for subminimum wages?")[0]?.href).toContain("/r/annual-reporting");
    expect(quickWork("subminimum wages")[0]?.href).toContain("employment-first-data-dashboards");
    expect(quickWork("14(c) county figures")[0]?.href).toContain("employment-first-data-dashboards");
  });
  it("avoids unrelated suggestions when there is no match", async () => {
    expect(quickWork("xylophonezzq4079")).toEqual([]);
    expect(await api("xylophonezzq4079")).toMatchObject({ pages: [], results: [] });
  });
  it("prioritizes the named program, work situation, data source or disability course without duplicate shortcuts", () => {
    const titles = [
      ...PROGRAMS.map(p => [p.name, "/dsd-operations?program=" + p.id + "#program"]),
      ...decisions.map(d => [d.title, decisionUrl(d.id)]),
      ...sources.map(s => [s.title, "/work/equity-data?source=" + s.id + "#agency-metric-" + s.id]),
      ...courses.map(c => [c.title, "/disability-courses/index.html?course=" + c.id]),
    ];
    for (const [name, href] of titles) {
      const list = quickWork(name);
      expect(list[0]?.href, name).toBe(href);
      expect(list.filter(hit => hit.href === href)).toHaveLength(1);
      for (const menu of menus) {
        const key = searchKey(name);
        expect(menu.find(row => row.exact.includes(key))?.href, name).toBe(href);
        expect(menu.filter(row => row.href === href)).toHaveLength(1);
      }
    }
  });
});

// Exercise the actual header callbacks with overlapping titles and previously scrolled results.
it("uses the same announced first link and Enter destination throughout a search session", () => {
  const source = readFileSync("browser/essentials/app.ts", "utf8");
  const script = source.slice(0, source.indexOf('  listen("filter",')) + "\n})();";
  const rows = [
    { title: "Waiver Reimagine", href: "/dsd-operations?program=waiver-reimagine#program", exact: [] },
    { title: "Equity Analysis Toolkit", href: "/learn/equity-toolkit", exact: [] },
    ...menus[0],
  ].map(({ title, href, exact }) => ({
    textContent: title, dataset: { exact: exact.join("|"), key: exact.join(" ") },
    querySelector: () => ({ href }), hidden: false,
  }));
  type Row = typeof rows[number];
  const children = rows.slice();
  const events: Record<string, (event: object) => void> = {};
  let location = "";
  const menu = {
    children, scrollTop: 0,
    insertBefore(row: Row, anchor: Row | null) {
      children.splice(children.indexOf(row), 1);
      children.splice(anchor ? children.indexOf(anchor) : children.length, 0, row);
    },
    prepend(row: Row) {
      children.splice(children.indexOf(row), 1);
      children.unshift(row);
    },
  };
  const find = { value: "", addEventListener(name: string, fn: (event: object) => void) { events[name] = fn; } };
  const elements: Record<string, unknown> = { results: menu, find, "result-count": {}, "more-search": { dataset: { library: "/library" } } };
  runInNewContext(stripTypeScriptTypes(script), {
    document: { getElementById: (id: string) => elements[id] },
    location: { assign: (href: string) => { location = href; } },
  });
  for (const [q] of cases) {
    find.value = q.slice(0, 4);
    events.input({});
    menu.scrollTop = 140;
    find.value = q;
    events.input({});
    const expected = quickWork(q)[0].href;
    expect(children.find(row => !row.hidden)?.querySelector().href, q).toBe(expected);
    expect(menu.scrollTop).toBe(0);
    events.keydown({ key: "Enter", preventDefault() {} });
    expect(location, q).toBe(expected);
  }
  find.value = "xylophonezzq4079";
  events.keydown({ key: "Enter", preventDefault() {} });
  expect(location).toBe("/library?q=xylophonezzq4079");
  expect(children).toEqual(rows);
});
