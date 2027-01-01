import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
// @ts-expect-error Next ships this matcher without types; it is the one Next applies to `source`.
import { match } from "next/dist/compiled/path-to-regexp";
import config from "../next.config";
import { proxy } from "../proxy";
import { suppliedByOriginal } from "../lib/dsd-zone";
import { leadershipStyles } from "../lib/leadership/styles";

/**
 * One-codebase plan, steps 5 and 12 (2026-12-21). The addresses below were answered by the original application on
 * 2026-12-21 (address checklist on both live sites, and each redirect rule of the original's next.config.ts). Each now
 * opens a page of this application from this application's own redirects, the same way on both sites except where a
 * site has its own page for it.
 */

type Unit = "dsd" | "dhs";
type Rule = { source: string; destination: string };
const matcher = match as (source: string, options?: object) => (path: string) => false | { params: Record<string, string | string[]> };

afterEach(() => vi.unstubAllEnvs());

async function rules(unit: Unit): Promise<Rule[]> {
  vi.stubEnv("PAC_UNIT", unit);
  return (await config.redirects!()) as Rule[];
}

/** Where the first matching redirect sends a path, with its parameters filled in, as Next does. */
function redirectOf(list: Rule[], path: string): string | undefined {
  for (const rule of list) {
    const found = matcher(rule.source, { decode: decodeURIComponent })(path);
    if (!found) continue;
    return rule.destination.replace(/:([A-Za-z]+)\*?/g, (_, name: string) => {
      const value = found.params[name];
      return Array.isArray(value) ? value.join("/") : value ?? "";
    });
  }
  return undefined;
}

/** Whether this application answers the path itself: a folder in app/ with a page or a route handler, dynamic
 * segments included. */
const answers = (dir: string) => existsSync(join(dir, "page.tsx")) || existsSync(join(dir, "route.ts"));
function pageExists(pathname: string): boolean {
  const walk = (dir: string, parts: string[]): boolean => {
    if (!parts.length) return answers(dir) || readdirSync(dir).some(name => /^\[\[\.\.\./.test(name) && answers(join(dir, name)));
    const [head, ...rest] = parts;
    for (const name of readdirSync(dir, { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => entry.name)) {
      if (name === head && walk(join(dir, name), rest)) return true;
      if (/^\[[^.[\]]+\]$/.test(name) && walk(join(dir, name), rest)) return true;
      if (/^\[\[?\.\.\./.test(name) && answers(join(dir, name))) return true;
    }
    return false;
  };
  return walk(join(process.cwd(), "app"), pathname.split("/").filter(Boolean));
}

/** A page of this application. Its own pages answer before the fallback list is consulted (lib/dsd-zone.ts). */
function opensA2027Page(destination: string) {
  return pageExists(new URL(destination, "https://site.example").pathname);
}

// Step 5: every address under these prefixes that the original answered on One DHS on 2026-12-21.
const STEP_5: Record<string, { dsd: string; dhs: string }> = {
  "/home": { dsd: "/", dhs: "/" },
  "/leading": { dsd: "/learn/leadership", dhs: "/learn/leadership" },
  "/leading/community-coverage": { dsd: "/learn/leadership", dhs: "/learn/leadership" },
  "/leading/how-this-works": { dsd: "/learn/leadership", dhs: "/learn/leadership" },
  "/leading/journey": { dsd: "/learn/leadership", dhs: "/learn/leadership" },
  "/leading/paths": { dsd: "/learn/leadership", dhs: "/learn/leadership" },
  "/leading/paths/first-year": { dsd: "/learn/leadership", dhs: "/learn/leadership" },
  "/leading/hiring": { dsd: "/learn/leadership", dhs: "/learn/leadership" },
  "/learn/leadership-styles": { dsd: "/learn/leadership/styles", dhs: "/learn/leadership/styles" },
  "/learn/leadership-styles/capstone": { dsd: "/learn/leadership/styles", dhs: "/learn/leadership/styles" },
  "/learn/leadership-styles/conflict-lifecycle": { dsd: "/learn/leadership/styles", dhs: "/learn/leadership/styles" },
  "/learn/leadership-styles/race-and-leadership": { dsd: "/learn/leadership/styles", dhs: "/learn/leadership/styles" },
  "/learn/leadership-styles/scenarios": { dsd: "/learn/leadership/styles", dhs: "/learn/leadership/styles" },
  ...Object.fromEntries(["adaptive-situational", "directive", "procedural", "servant", "transactional", "transformative"]
    .map(style => [`/learn/leadership-styles/${style}`, { dsd: `/learn/leadership/styles/${style}`, dhs: `/learn/leadership/styles/${style}` }])),
  "/learn/sources": { dsd: "/library", dhs: "/library" },
  "/operationalizing-equity": { dsd: "/learn", dhs: "/learn" },
  "/explore": { dsd: "/learn", dhs: "/learn" },
  "/explore/role/supervisors": { dsd: "/learn", dhs: "/learn" },
  "/practice-guides": { dsd: "/learn", dhs: "/learn/tools" },
  "/practice-guides/inclusive-meetings": { dsd: "/learn", dhs: "/learn/tools" },
  "/practice-guides/clearer-processes": { dsd: "/learn", dhs: "/learn/tools" },
  "/practice-guides/review-a-change": { dsd: "/learn", dhs: "/learn/tools" },
  "/minnesota-agencies": { dsd: "/library", dhs: "/library" },
  "/minnesota-agencies/mdh": { dsd: "/library", dhs: "/library" },
  "/administrations": { dsd: "/library", dhs: "/library" },
  "/administrations/adsa/divisions/dsd": { dsd: "/library", dhs: "/library" },
  "/collections": { dsd: "/learn#find-courses", dhs: "/library" },
  "/learn/collections": { dsd: "/learn#find-courses", dhs: "/library" },
  "/learn/paths": { dsd: "/learn#find-courses", dhs: "/learn#tasks" },
  "/courses": { dsd: "/learn?browse=all", dhs: "/learn?browse=all" },
  "/my-work": { dsd: "/work", dhs: "/work" },
  "/my-work/explore": { dsd: "/work", dhs: "/work" },
};

// Step 12: one address for each redirect rule of the original application's next.config.ts that moved here.
const STEP_12: Record<string, { dsd: string; dhs: string }> = {
  "/blueprint": { dsd: "/about", dhs: "/about" },
  "/contribute": { dsd: "/support", dhs: "/support" },
  "/contribute/form": { dsd: "/support", dhs: "/support" },
  "/professional-support": { dsd: "/support", dhs: "/support" },
  "/guided-start": { dsd: "/start", dhs: "/start" },
  "/toolkit-studio": { dsd: "/learn/equity-toolkit", dhs: "/learn/equity-toolkit" },
  "/toolkit-studio/card-1": { dsd: "/learn/equity-toolkit", dhs: "/learn/equity-toolkit" },
  "/one-dsd/team/learning-lab": { dsd: "/one-dsd/team", dhs: "/one-dsd/team" },
  "/communities": { dsd: "/minnesota-communities", dhs: "/minnesota-communities" },
  "/communities/from-the-list": { dsd: "/minnesota-communities", dhs: "/minnesota-communities" },
  "/my-view": { dsd: "/work", dhs: "/work" },
  "/program-foundation/legacy-resources": { dsd: "/library", dhs: "/library" },
  "/program/foundation": { dsd: "/program/what-informs", dhs: "/program/what-informs" },
  "/orientation": { dsd: "/start#new-to-dsd", dhs: "/start#new-to-dsd" },
  "/learn/orientation": { dsd: "/start#new-to-dsd", dhs: "/start#new-to-dsd" },
  "/learn/introduction": { dsd: "/start#new-to-dsd", dhs: "/start#new-to-dsd" },
  ...Object.fromEntries(["/learn/foundation", "/learn/foundations", "/learn/intercultural-practice", "/learn/application", "/learn/systems",
    "/learn/systems-practice", "/learn/leadership-continuity", "/paths", "/journeys"].map(path => [path, { dsd: "/learn#find-courses", dhs: "/learn#tasks" }])),
  "/journeys/workplace-culture": { dsd: "/learn/paths/workplace-culture", dhs: "/learn/paths/workplace-culture" },
  "/paths/gp-1": { dsd: "/practice/gp-1", dhs: "/practice/gp-1" },
  "/learning/water-we-swim-in/intro.mp4": { dsd: "/one-dsd/workplace/water-we-swim-in", dhs: "/one-dsd/workplace/water-we-swim-in" },
  "/videos/water-foundation/a/video.mp4": { dsd: "/one-dsd/workplace/water-we-swim-in", dhs: "/one-dsd/workplace/water-we-swim-in" },
};

// Destinations that are themselves addresses of another step, answered today through that step: the program stages
// (step 6), the learning path pages (step 7) and the practice topics, which this application's /practice/[id] opens.
const OTHER_STEPS = ["/program/what-informs", "/learn/paths/", "/practice/"];

describe.each(["dsd", "dhs"] as const)("old addresses on %s", unit => {
  it("step 5: each address the original supplied opens a page of this application", async () => {
    const list = await rules(unit);
    for (const [path, expected] of Object.entries(STEP_5)) {
      const destination = redirectOf(list, path);
      expect(destination, path).toBe(expected[unit]);
      expect(opensA2027Page(destination!), `${path} -> ${destination}`).toBe(true);
    }
  });

  it("step 12: each moved bookmark rule opens its page, in one step", async () => {
    const list = await rules(unit);
    for (const [path, expected] of Object.entries(STEP_12)) {
      const destination = redirectOf(list, path);
      expect(destination, path).toBe(expected[unit]);
      if (OTHER_STEPS.some(prefix => destination!.startsWith(prefix))) continue;
      expect(opensA2027Page(destination!), `${path} -> ${destination}`).toBe(true);
      // One DHS opens its own Minnesota communities collection from /minnesota-communities (lib/unit-redirects.ts).
      if (unit === "dhs" && destination === "/minnesota-communities") continue;
      expect(redirectOf(list, new URL(destination!, "https://site.example").pathname), `${path}: ${destination} redirects again`).toBeUndefined();
    }
  });

  it("only sends the styles the guide has to their own style page", async () => {
    const list = await rules(unit);
    expect(redirectOf(list, "/learn/leadership-styles/not-a-style")).toBe("/learn/leadership/styles");
    for (const path of Object.keys(STEP_5).filter(path => path.startsWith("/learn/leadership-styles/"))) {
      const slug = redirectOf(list, path)!.split("/learn/leadership/styles/")[1];
      if (slug) expect(leadershipStyles.some(style => style.slug === slug), slug).toBe(true);
    }
  });

  it("leaves the owner-workspace rules, old course and library addresses and the plan tools alone", async () => {
    const list = await rules(unit);
    // The ten owner-workspace rules are not carried over: /practice/<id> is this application's route, and the
    // owner workspace goes with step 13.
    for (const path of ["/practice/audit", "/practice/queue/x", "/practice/resources/x", "/one-dsd-team"]) expect(redirectOf(list, path), path).toBeUndefined();
    expect(suppliedByOriginal("/one-dsd-team")).toBe(true);
    // Step 4 rebuilds these.
    for (const path of ["/library/course-x", "/c/x", "/ci/1", "/resources", "/resources/x", "/library/self-directed-1", "/learn/readings/reading-068"]) {
      expect(redirectOf(list, path), path).toBeUndefined();
    }
    for (const path of ["/my-work/plan", "/my-work/action-plan"]) expect(redirectOf(list, path), path).toBeUndefined();
  });

  it("opens Begin with equity for the former One DSD program sections, and keeps the sections this application has", async () => {
    vi.stubEnv("PAC_UNIT", unit);
    const open = async (path: string) => proxy(new NextRequest(`https://site.example${path}`, { headers: { accept: "text/html" } }));
    for (const path of ["/one-dsd/leadership", "/one-dsd/planning", "/one-dsd/planning/report", "/one-dsd/programs", "/one-dsd/programs/olmstead",
      "/one-dsd/scenarios", "/one-dsd/scenarios/dsd-hiring-panel", "/one-dsd/plan", "/one-dsd/evidence", "/one-dsd/evidence/dhs-landscape"]) {
      const response = await open(path);
      expect(response.status, path).toBe(307);
      expect(new URL(response.headers.get("location")!).pathname, path).toBe("/start");
    }
    for (const path of ["/one-dsd/workplace", "/one-dsd/team", "/one-dsd/amplify/gatherings"]) {
      expect((await open(path)).headers.get("location"), path).toBeNull();
    }
  });
});

describe("the fallback list after steps 5 and 12", () => {
  it("no longer sends their addresses to the original application", () => {
    for (const path of [...Object.keys(STEP_5).filter(path => !path.startsWith("/courses") && !path.startsWith("/my-work") && !path.startsWith("/learn/collections") && !path.startsWith("/learn/paths")),
      "/blueprint", "/communities", "/contribute", "/guided-start", "/journeys", "/learn/introduction", "/learn/foundation", "/learn/systems",
      "/my-view", "/orientation", "/professional-support", "/program-foundation/legacy-resources", "/toolkit-studio"]) {
      expect(suppliedByOriginal(path), path).toBe(false);
    }
  });
});
