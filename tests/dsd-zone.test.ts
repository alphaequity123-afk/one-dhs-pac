import { describe, expect, it } from "vitest";
// @ts-expect-error Next.js ships its compiled path matcher without types; it is the matcher the rewrites use.
import { match } from "next/dist/compiled/path-to-regexp";
import { dsdZoneRewrites, ORIGINAL_APPLICATION_GROUPS, originalApplicationPrefixes, suppliedByOriginal } from "../lib/dsd-zone";

describe("division zone routing", () => {
  it("keeps agency routes ahead of the legacy program", () => {
    const rules = dsdZoneRewrites("https://division.example");
    expect(rules.afterFiles).toEqual([]);
    expect(rules.beforeFiles.map(r => r.source)).toEqual(['/one-dsd/amplify/ideas', '/one-dsd/amplify/co-leads', '/one-dsd/amplify/well-being', '/dsd-static/:path*', '/dsd-api/ask', '/practice/clas', '/practice/clas/:path*', '/practice/requirements', '/practice/requirements/:path*']);
  });
  it("remains inactive until the division service is configured", () => {
    expect(dsdZoneRewrites()).toEqual({ beforeFiles: [], afterFiles: [], fallback: [] });
  });
  it("rejects destinations with credentials, non-HTTP schemes or route prefixes", () => {
    for (const url of ['file:///tmp/app', 'https://user:password@example.com', 'https://example.com/dsd']) {
      expect(() => dsdZoneRewrites(url)).toThrow();
    }
  });
});

/** One-codebase plan, step 1(b): the fallback is a named list, one line per migration step, not "everything". */
describe("the per-group fallback list", () => {
  const rules = dsdZoneRewrites("https://division.example");
  const sent = (path: string) => rules.fallback.some(rule => Boolean((match as (source: string) => (path: string) => unknown)(rule.source)(path)));

  it("no longer sends every unknown address to the original application", () => {
    expect(rules.fallback.some(rule => rule.source === "/:path*")).toBe(false);
    // Addresses neither application knows (checklist of 2026-12-21) now get this application's "page not found".
    for (const path of ["/no-such-page", "/r", "/login", "/owner", "/g", "/lesson", "/community-briefs", "/work-packets"]) {
      expect(sent(path), path).toBe(false);
      expect(suppliedByOriginal(path), path).toBe(false);
    }
  });

  it("sends each listed prefix, and everything under it, to the same address on the original application", () => {
    for (const prefix of originalApplicationPrefixes()) {
      expect(rules.fallback).toContainEqual({ source: `${prefix}/:path*`, destination: `https://division.example${prefix}/:path*` });
      expect(sent(prefix) && sent(`${prefix}/a/b`), prefix).toBe(true);
    }
  });

  it("matches whole path segments only, the same way the rewrites do", () => {
    for (const path of ["/program", "/program/model", "/program-foundation", "/program-introduction", "/courses/x/y", "/coursesx", "/c/12", "/ci", "/learning/self-directed/index.html", "/learn", "/learn/leadership"]) {
      expect(suppliedByOriginal(path), path).toBe(sent(path));
    }
    expect(suppliedByOriginal("/program-foundation")).toBe(false);
    expect(suppliedByOriginal("/learn")).toBe(false);
  });

  it("names each group by its migration step, one line per step, with plain path prefixes", () => {
    const steps = ORIGINAL_APPLICATION_GROUPS.map(group => group.step);
    expect(new Set(steps).size).toBe(steps.length);
    for (const group of ORIGINAL_APPLICATION_GROUPS) {
      expect(group.step).toBeGreaterThanOrEqual(2);
      expect(group.step).toBeLessThanOrEqual(14);
      expect(group.group.length).toBeGreaterThan(5);
      expect(new Set(group.prefixes).size).toBe(group.prefixes.length);
      for (const prefix of group.prefixes) expect(prefix).toMatch(/^(\/[A-Za-z0-9._~-]+)+$/);
    }
  });

  // Addresses the original application answered on 2026-12-21 (address checklist, both sites), a few for each step.
  // A step that removes its line removes its samples with it; the other steps' samples must still be sent.
  const answeredToday: Record<number, string[]> = {
    2: ["/api/ask/read-aloud", "/api/ask/voice/worker"],
    4: ["/courses/assertive-communication", "/learn/readings/reading-068", "/library/tool-idi", "/community-outreach/policies/x", "/share/equity-toolkit"],
    5: ["/leading/journey", "/learn/leadership-styles/capstone", "/one-dsd/scenarios"],
    6: ["/program/model", "/understanding-dhs", "/data/equity-baseline/glossary", "/support/right-person"],
    7: ["/learn/collections/x", "/learn/paths/x", "/learn/cultural-intelligence/research", "/areas/work/x", "/growth"],
    8: ["/community-outreach", "/community-outreach/county-map"],
    9: ["/learn/clas/curriculum", "/learn/intercultural"],
    10: ["/learn/self-directed", "/learning/self-directed/index.html"],
    11: ["/my-work/plan", "/my-work/action-plan", "/equity-review/toolkit"],
    12: ["/toolkit-studio", "/learn/orientation", "/program-foundation/legacy-resources"],
    13: ["/consultant", "/consultant/program", "/equity-workspace", "/team-space", "/embedded-tools/ask", "/ask/study", "/home"],
    14: ["/images/covers/x.webp", "/toolkit-work/Equity-Analysis-Toolkit-Guide.html", "/standalone-shell.js", "/favicon.ico"],
  };
  it("still sends each remaining group's addresses to the original application", () => {
    for (const group of ORIGINAL_APPLICATION_GROUPS) {
      for (const path of answeredToday[group.step] ?? []) expect(sent(path), `${path} (step ${group.step})`).toBe(true);
    }
  });
});
