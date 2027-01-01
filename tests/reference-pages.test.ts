/**
 * Steps 6 and 7 of retiring the original application (docs/ONE-CODEBASE-PLAN.md): the small reference pages and
 * the Learn hub pages now answer from this application. These checks keep them whole: every original item is still
 * listed, every link leads somewhere that answers, and the owner's wording rules hold.
 */
import { describe, expect, it, vi } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, sep } from "node:path";
// @ts-expect-error Next ships this matcher without types; it is the one Next applies to `source`.
import { pathToRegexp } from "next/dist/compiled/path-to-regexp";
import { carriesOwnerName } from "@/lib/owner-name";
import { pageLinks, plainText, type ReferenceDoc } from "@/lib/reference-pages/types";
import { referenceHref } from "@/lib/reference-pages/links";
import { referencePageRedirects } from "@/lib/reference-pages/redirects";
import { COLLABORATION_COURSES, collaborationCourses, collaborationHref, collaborationRedirects, collaborationViews, parseCollaborationView } from "@/lib/learning/collaboration";
import { RIGHT_PERSON, routeSupport, type Eligibility } from "@/lib/support/right-person";
import { legacyLinkMap, referencePageFiles, type CatalogRow } from "../scripts/reference-pages/legacy-links-lib";
import original from "./fixtures/right-person-original.json";

vi.mock("server-only", () => ({}));

const ROOT = join(__dirname, "..");
const DATA = join(ROOT, "data/reference-pages");
const docs = new Map<string, ReferenceDoc>(referencePageFiles(DATA)
  .map(file => [file.slice(DATA.length).split(sep).join("/").replace(/\.json$/, ""), JSON.parse(readFileSync(file, "utf8"))] as const)
  .filter((entry): entry is readonly [string, ReferenceDoc] => Array.isArray((entry[1] as ReferenceDoc).blocks)));

const catalog: CatalogRow[] = readFileSync(join(ROOT, "data/kb/resources.jsonl"), "utf8").split("\n").filter(Boolean)
  .map(line => { const r = JSON.parse(line); return { legacy_href: r.legacy_href, slug: r.slug, status: r.status, parent_slug: r.parent_slug }; });
const published = new Set(catalog.filter(row => row.status === "published").map(row => row.slug));

/** Which page of this application answers a path: an exact folder first, then a [segment], then a catch-all. */
function appRoute(path: string): string | null {
  let dir = join(ROOT, "app");
  for (const segment of path.split("/").filter(Boolean)) {
    const entries = readdirSync(dir).filter(name => statSync(join(dir, name)).isDirectory());
    const real = entries.filter(name => !name.startsWith("("));
    const next = real.find(name => name === decodeURIComponent(segment)) ?? real.find(name => /^\[[^.]+\]$/.test(name));
    if (next) { dir = join(dir, next); continue; }
    const rest = real.find(name => /^\[\[?\.\.\./.test(name));
    return rest && existsSync(join(dir, rest, "page.tsx")) ? join(dir, rest) : null;
  }
  if (existsSync(join(dir, "page.tsx")) || existsSync(join(dir, "route.ts"))) return dir;
  const optional = readdirSync(dir).find(name => /^\[\[\.\.\./.test(name));
  return optional && existsSync(join(dir, optional, "page.tsx")) ? join(dir, optional) : null;
}

// Moved addresses, by step. Every one must be a page of this application or one of the step 6 redirects.
const STEP6 = ["/understanding-dhs", "/approaches-to-equity", "/equity-framework", "/equity-policy", "/equity-policy/register", "/program/model", "/program/implementation",
  "/employee-resource-groups", "/team-kits", "/learn/tribal-referral", "/support/right-person", "/support/directory", "/support/share-result",
  ...["employee-accommodation", "workplace-concern", "service-civil-rights", "public-accessibility", "language-blocks", "tribal-relations", "contracting", "agency-offices", "recruitment"].map(id => `/support/directory/${id}`)];
const COLLECTIONS = ["start-here", "race-bias-respect", "disability-access", "services-choice-system", "culture-language", "minnesota-communities", "working-together", "policy-data-decisions"];
const PATHS = ["access-and-communication", "perspectives-and-culture", "workplace-culture", "decisions-and-systems", "learning-and-leadership"];
const STEP7 = [...COLLECTIONS.map(id => `/learn/collections/${id}`), ...PATHS.map(id => `/learn/paths/${id}`), "/learn/cultural-intelligence", "/learn/cultural-intelligence/research",
  "/learn/cultural-intelligence/research/case-studies", "/learn/emotions-and-values", "/learn/diversity", "/learn/collaboration", "/learn/community-connections", "/learn/core-15",
  "/learn/engagement-resources", "/learn/clas", "/learn/intercultural"];

/** Distinct course, self-directed, library and community items on each original hub (counted on the live pages, 2026-12-21). */
const ORIGINAL_ITEMS: Record<string, number> = {
  "/learn/clas": 108, "/learn/collections/culture-language": 141, "/learn/collections/disability-access": 62, "/learn/collections/minnesota-communities": 65,
  "/learn/collections/policy-data-decisions": 72, "/learn/collections/race-bias-respect": 71, "/learn/collections/services-choice-system": 55, "/learn/collections/start-here": 26,
  "/learn/collections/working-together": 128, "/learn/community-connections": 3, "/learn/core-15": 15, "/learn/cultural-intelligence": 51, "/learn/diversity": 31,
  "/learn/emotions-and-values": 32, "/learn/engagement-resources": 4, "/learn/intercultural": 27, "/learn/paths/access-and-communication": 111,
  "/learn/paths/decisions-and-systems": 139, "/learn/paths/learning-and-leadership": 66, "/learn/paths/perspectives-and-culture": 156, "/learn/paths/workplace-culture": 120,
};
const ITEM = /^\/(courses|learning\/self-directed|library|learn\/readings|minnesota-communities)\//;

/**
 * Addresses the moved pages link to that the original application still supplies through the fallback
 * (lib/dsd-zone.ts). Checked on both live sites when these pages moved (scripts/reference-pages/check-live-links.mjs);
 * each later step that moves one of them takes it off this list.
 */
const STILL_ORIGINAL = /^\/(courses|learning|library|learn\/(clas|intercultural|readings|self-directed|leadership-styles)|practice\/(clas|requirements|gp-\d+|measurement)|one-dsd\/amplify\/(ideas|co-leads|well-being|mentoring)|my-work|equity-review(\/(general|toolkit|analyze|[a-z-]+))?$|areas\/work|videos|documents|images|audio|source-reading|explore|practice-guides|home$|leading|operationalizing-equity|collections$|program\/reflection|ask\/study|community-outreach|paths|growth|share|search|podcasts|equity-workspace|team-space|equity-policy\/analysis|learn\/(collections|paths)$|one-dsd\/(leadership|programs|planning|scenarios|team\/(workspace|learning-lab)))(\/|$|\?|#)/;

describe("moved reference and hub pages", () => {
  it("answer from this application or open their catalog record", async () => {
    const redirects = referencePageRedirects();
    for (const path of [...STEP6, ...STEP7]) expect(appRoute(path), path).not.toBeNull();
    for (const path of ["/program/what-informs", "/program/practice", "/program/resources", "/program/progress", "/program/impact", "/data/equity-baseline", "/data/equity-baseline/glossary", "/data/equity-baseline/goal/3"]) {
      const rule = redirects.find(rule => pathToRegexp(rule.source).test(path));
      expect(rule, path).toBeDefined();
      const target = rule!.destination;
      if (target.startsWith("/r/")) expect(published.has(target.slice(3)), target).toBe(true);
    }
  });

  it("forward reflection and policy analysis to current practice and toolkit pages", () => {
    for (const [path,dest] of [["/program/reflection","/practice"],["/equity-policy/analysis","/learn/equity-toolkit"]]) expect(readFileSync(join(appRoute(path)!,"page.tsx"), "utf8")).toContain('redirect("'+dest+'")');
    // The CLAS and intercultural lessons moved at step 9 (tests/clas-intercultural-lessons.test.tsx).
    for (const path of ["/learn/clas/curriculum", "/learn/clas/curriculum/03", "/learn/clas/collection", "/learn/intercultural/curriculum/02"]) expect(appRoute(path), path).not.toBeNull();
  });

  it("keep every item each original hub listed", () => {
    for (const [path, count] of Object.entries(ORIGINAL_ITEMS)) {
      const items = new Set(pageLinks(docs.get(path)!.blocks).map(href => href.split("#")[0]).filter(href => ITEM.test(href) || (path==="/learn/cultural-intelligence" && href==="/learn/equity-toolkit")));
      expect(items.size, path).toBe(count);
    }
    expect(COLLABORATION_COURSES).toHaveLength(99);
    expect(new Set(COLLABORATION_COURSES.map(course => course.id)).size).toBe(99);
  });

  it("keep the eight collections, five paths and nine directory entries", () => {
    expect(COLLECTIONS.every(id => docs.has(`/learn/collections/${id}`))).toBe(true);
    expect(PATHS.every(id => docs.has(`/learn/paths/${id}`))).toBe(true);
    expect([...docs.keys()].filter(key => key.startsWith("/support/directory/"))).toHaveLength(9);
  });

  it("link only to addresses that answer", () => {
    const redirects = referencePageRedirects();
    const unknown = new Set<string>();
    for (const [page, doc] of docs) {
      for (const href of pageLinks(doc.blocks)) {
        const target = referenceHref(href);
        if (/^(https?:|mailto:|tel:|#)/.test(target)) continue;
        if (target.startsWith("/r/")) { expect(published.has(decodeURIComponent(target.slice(3).split(/[?#]/)[0])), `${page}: ${target}`).toBe(true); continue; }
        const path = target.split(/[?#]/)[0];
        if (appRoute(path) || STILL_ORIGINAL.test(target) || redirects.some(rule => pathToRegexp(rule.source).test(path))) continue;
        unknown.add(`${page}: ${target}`);
      }
    }
    expect([...unknown]).toEqual([]);
  });

  it("send course, reading and library links to their 2027 page, as the catalog has them", () => {
    const docsAll = referencePageFiles(DATA).map(file => JSON.parse(readFileSync(file, "utf8")));
    const built = JSON.parse(readFileSync(join(DATA, "legacy-links.json"), "utf8"));
    expect(built).toEqual(legacyLinkMap(docsAll, catalog));
    expect(Object.keys(built).length).toBeGreaterThan(650);
    expect(referenceHref("/courses/dhs-equity-analysis-toolkit")).toMatch(/^\/r\//);
    expect(referenceHref("https://mn.gov/dhs/")).toBe("https://mn.gov/dhs/");
  });

  it("follow the owner's wording rules", () => {
    const BANNED: Array<[RegExp, string]> = [
      [/digital twin/i, "digital twin"], [/\bpilot/i, "pilot"], [/\bfictional\b/i, "fictional"], [/\b(Kelly|John)\b/, "voice reader name"],
      [/\bMNIT\b|\bIT\b|enterprise system/, "IT"], [/(checked|reviewed|verified|updated)( on| as of)? (January|February|March|April|May|June|July|August|September|October|November|December) \d/i, "source-check date"],
      [/not saved|stays? on this (page|computer|device)|nothing you (share|choose)|not collected|no sign-in|without signing in/i, "privacy or storage reassurance"],
      [/case management work ?(ing )?group/i, "the case management working group"], [/Required of all|must complete|completion target/i, "required participation"],
    ];
    for (const [page, doc] of docs) {
      const text = plainText(doc.blocks);
      for (const [pattern, rule] of BANNED) expect(text.match(pattern)?.[0], `${page}: ${rule}`).toBeUndefined();
      expect(carriesOwnerName(text), page).toBe(false);
    }
    const components = ["components/reference/ci-work-journey.tsx", "components/reference/right-person.tsx", "components/reference/collaboration-page.tsx", "data/support/right-person.json"]
      .map(file => readFileSync(join(ROOT, file), "utf8")).join("\n");
    for (const [pattern, rule] of BANNED.slice(0, 7)) expect(components.match(pattern)?.[0], rule).toBeUndefined();
  });
});

describe("Teams and Cross-Collaboration", () => {
  it("shows the same courses for each choice as the original page", () => {
    expect(collaborationCourses({ focus: "teams" })).toHaveLength(80);
    expect(collaborationCourses({ focus: "cross-unit" })).toHaveLength(10);
    expect(collaborationCourses({ focus: "partners" })).toHaveLength(9);
    expect(collaborationCourses({ level: "foundation" })).toHaveLength(32);
    expect(collaborationCourses({ focus: "partners", level: "advanced" }).map(course => course.title)).toEqual(["Managing power differences in partnerships"]);
  });
  it("builds every choice ahead of time and sends the original query addresses to it", async () => {
    expect(collaborationViews()).toHaveLength(15);
    expect(collaborationViews()).toContain("partners-advanced");
    for (const view of collaborationViews()) expect(parseCollaborationView(view), view).not.toBeNull();
    expect(parseCollaborationView("teams-everything")).toBeNull();
    expect(parseCollaborationView("cross-unit")).toEqual({ focus: "cross-unit" });
    expect(parseCollaborationView("Foundations")).toEqual({ focus: undefined, level: "foundation" });
    expect(collaborationHref({ focus: "partners", level: "advanced" })).toBe("/learn/collaboration/partners-advanced");
    const [both, focusOnly, levelOnly] = collaborationRedirects();
    const value = (rule: typeof both, key: string) => new RegExp(`^${rule.has.find(h => h.key === key)!.value}$`);
    expect(value(both, "focus").test("cross-unit") && value(both, "level").test("Foundations")).toBe(true);
    expect(focusOnly.destination).toBe("/learn/collaboration/:focus");
    expect(levelOnly.destination).toBe("/learn/collaboration/:level");
    const config = (await import("../next.config")).default;
    expect((await config.redirects!()).filter(rule => rule.source === "/learn/collaboration")).toHaveLength(3);
  });
});

describe("Find the right person", () => {
  it("names the same people and offices, in the same order, as the original helper", () => {
    for (const row of original) {
      const decision = routeSupport({ role: row.role, area: row.area, urgency: row.urgency, eligibility: row.eligibility as Eligibility, dsdView: true })!;
      expect(decision.heading, JSON.stringify(row)).toBe(row.heading);
      expect(decision.guidance).toBe(row.guidance);
      expect(decision.destinations.map(d => d.label)).toEqual(row.destinations);
      expect(decision.destinations.flatMap(d => d.links.map(link => `/support/directory/${link.id}`))).toEqual(row.links);
    }
  });
  it("asks whether the work is within DSD on both sites, as the original did", () => {
    expect(readFileSync(join(ROOT, "app/support/right-person/page.tsx"), "utf8")).toContain("<RightPerson dsdView />");
    const outside = routeSupport({ role: "staff_member", area: RIGHT_PERSON.areas[0].id, urgency: "exploratory", eligibility: "not_dsd", dsdView: true })!;
    expect(outside.heading).toBe(RIGHT_PERSON.copy.oneDhsDecisionLabel);
  });
  it("keeps the facts about training DHS asks of all staff, said invitingly", () => {
    for (const id of ["start-here", "policy-data-decisions"]) expect(plainText(docs.get(`/learn/collections/${id}`)!.blocks)).toContain("Asked of all DHS staff");
    for (const page of ["/learn/diversity", "/learn/emotions-and-values", "/learn/intercultural"]) expect(plainText(docs.get(page)!.blocks)).toContain("DHS asks staff to complete assigned training");
    expect(readFileSync(join(ROOT, "components/reference/collaboration-page.tsx"), "utf8")).toContain("DHS asks staff to complete assigned training");
  });
  it("links only to directory entries that exist", () => {
    for (const source of RIGHT_PERSON.sources) expect(appRoute(`/support/directory/${source.id}`), source.id).not.toBeNull();
  });
});

describe("Learn links", () => {
  it("open pages of this application from app/learn/dsd-learn.tsx, except the self-directed player (step 10)", () => {
    const source = readFileSync(join(ROOT, "app/learn/dsd-learn.tsx"), "utf8");
    const links = [...source.matchAll(/href="(\/learn\/[^"#?]+)"/g)].map(match => match[1]);
    expect(links.length).toBeGreaterThan(15);
    for (const link of links) if (link !== "/learn/self-directed") expect(appRoute(link), link).not.toBeNull();
  });
});
