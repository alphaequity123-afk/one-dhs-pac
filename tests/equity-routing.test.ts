import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import tags from "@/data/workforce/tags.json";
import titles from "@/data/equity-toolkit/routing-titles.json";
import curriculum from "@/data/equity-toolkit/everyday-decisions.json";
import { JOB_FAMILIES } from "@/lib/workforce/matrix";
import { PROGRAMS } from "@/lib/workforce/programs";
import { CELLS, DECISION_KINDS, DECISION_LABELS, FAMILY_ROUTES, MAX_RESOURCES, TOOLKIT, resolveStart, startHref, withTrack } from "@/lib/equity-toolkit/routing";

/** The player's own course data (public/equity-toolkit-player/course-data.js), read as the player reads it. */
const courseSource = readFileSync("public/equity-toolkit-player/course-data.js", "utf8");
const COURSE = JSON.parse(courseSource.slice(courseSource.indexOf("{"), courseSource.lastIndexOf("}") + 1)) as { mapping: number[]; full: { stages: { id: string }[] }; lessons: unknown[] };
const TOP = new Set(Object.keys(tags.items));
const DSD_RECORD = /^(?:dsd-practice-|manual-companion-)/;

/** A slug a page may link to as /r/<slug>: a top-level resource, a section of one, or a DSD record. */
const knownSlug = (slug: string) => TOP.has(slug) || (slug.includes("--") && TOP.has(slug.split("--")[0])) || DSD_RECORD.test(slug);

/** Whether an address the result card links to is served by a route in this application. */
function routeExists(href: string): boolean {
  const url = new URL(href, "https://example.test");
  const path = url.pathname;
  if (path === "/learn/equity-toolkit") {
    if (!existsSync("app/learn/equity-toolkit/route.ts")) return false;
    const hash = url.hash.slice(1);
    if (/^analysis-[1-6]$/.test(hash)) return true;
    const lesson = /^lesson-(\d+)$/.exec(hash);
    return !hash || Boolean(lesson && Number(lesson[1]) >= 1 && Number(lesson[1]) <= COURSE.lessons.length);
  }
  const module = /^\/learn\/equity-toolkit\/curriculum\/([^/]+)$/.exec(path);
  if (module) return existsSync("app/learn/equity-toolkit/curriculum/[lesson]/page.tsx") && curriculum.modules.some(m => m.id === module[1]);
  const resource = /^\/r\/([^/]+)$/.exec(path);
  if (resource) return existsSync("app/r/[slug]/page.tsx") && knownSlug(resource[1]);
  if (path === "/learn/equity-toolkit/goals") return existsSync("app/learn/equity-toolkit/goals/page.tsx");
  if (path === "/work") return existsSync("app/work/page.tsx");
  return false;
}

describe("routing a decision to a starting point in the Toolkit", () => {
  it("has one cell for each of 11 job families and 14 decision kinds", () => {
    expect(DECISION_KINDS).toHaveLength(14);
    expect(JOB_FAMILIES).toHaveLength(11);
    expect(CELLS).toHaveLength(154);
    for (const f of JOB_FAMILIES) for (const k of DECISION_KINDS)
      expect(CELLS.filter(c => c.family === f.id && c.decisionKind === k.id), `${f.id} × ${k.id}`).toHaveLength(1);
    for (const f of JOB_FAMILIES) expect(FAMILY_ROUTES[f.id], f.id).toBeTruthy();
    for (const k of DECISION_KINDS) expect(DECISION_LABELS[k.id], k.id).toBeTruthy();
  });

  it("starts at a step from 1 to 6, or at no step only for the pause", () => {
    for (const c of CELLS) {
      if (c.startStep === null) expect(c.track, `${c.family} × ${c.decisionKind}`).toBe("pause");
      else expect(c.startStep).toBeGreaterThanOrEqual(1), expect(c.startStep).toBeLessThanOrEqual(6);
      expect(["full", "scan", "pause"]).toContain(c.track);
      if (c.startStep) expect(c.start).toBe(`/learn/equity-toolkit#analysis-${c.startStep}`);
    }
  });

  it("matches the player's lessons and stages", () => {
    expect(TOOLKIT.steps.map(s => Number(/#lesson-(\d+)$/.exec(s.lessonHref)?.[1]))).toEqual(COURSE.mapping);
    const stages = new Set(COURSE.full.stages.map(s => s.id));
    for (const s of TOOLKIT.steps) expect(stages.has(s.stage), s.stage).toBe(true);
    for (const c of CELLS) if (c.startStep) expect(c.lesson).toBe(TOOLKIT.steps[c.startStep - 1].lessonHref);
  });

  it("links every resource to a known library record with a title", () => {
    const slugs = new Set([...CELLS.flatMap(c => c.resources), ...DECISION_KINDS.flatMap(k => k.resources), ...PROGRAMS.flatMap(p => p.resources), ...Object.values(FAMILY_ROUTES).map(f => f.leadResource)]);
    for (const slug of slugs) {
      expect(knownSlug(slug), slug).toBe(true);
      expect((titles as Record<string, string>)[slug], slug).toBeTruthy();
    }
  });

  it("gives every cell, with and without a program or the full analysis, links that resolve to routes here", () => {
    const programs = [undefined, ...PROGRAMS.map(p => p.id)];
    for (const family of [undefined, ...JOB_FAMILIES.map(f => f.id)]) for (const kind of DECISION_KINDS) for (const full of [false, true]) {
      for (const program of family ? [undefined, programs[(kind.id.length + (family?.length ?? 0)) % programs.length]] : programs) {
        const r = resolveStart({ family, decisionKind: kind.id, program, full });
        const links = [r.start, r.lesson, r.preparation, ...r.resources.map(x => x.href), startHref({ decisionKind: kind.id, family, program, full })].filter((x): x is string => Boolean(x));
        for (const href of links) expect(routeExists(href), `${family} × ${kind.id} × ${program}: ${href}`).toBe(true);
        expect(r.resources.length).toBeLessThanOrEqual(MAX_RESOURCES);
        expect(new Set(r.resources.map(x => x.slug)).size).toBe(r.resources.length);
      }
    }
  });

  it("returns the three worked examples in ROUTING.md", () => {
    const one = resolveStart({ family: "policy-program", program: "waiver-reimagine", decisionKind: "service-design" });
    expect(one.track).toBe("full");
    expect(one.preparation).toBe("/learn/equity-toolkit#lesson-3");
    expect(one.start).toBe("/learn/equity-toolkit?track=full#analysis-1");
    expect(one.lesson).toBe("/learn/equity-toolkit#lesson-4");
    expect(one.resources[0].slug).toBe(PROGRAMS.find(p => p.id === "waiver-reimagine")!.resources[0]);
    expect(one.resources.map(r => r.slug).slice(0, 4)).toEqual([...PROGRAMS.find(p => p.id === "waiver-reimagine")!.resources.slice(0, 3), "equity-impact-questions-for-policy-budget-technology-and-procurement"]);
    expect(one.adsaGoals.map(g => g.title)).toEqual(["Eliminate Disparities", "Community Engagement"]);
    expect(one.ecosystemGoals.map(g => g.title)).toEqual(["Centering Equity for Minnesotans", "Centering Community in Planning and Solutions"]);

    const two = resolveStart({ family: "eligibility-public", program: "health-care-renewals", decisionKind: "eligibility" });
    expect(two.track).toBe("pause");
    expect(two.step?.n).toBe(2);
    expect(two.start).toBe("/learn/equity-toolkit#analysis-2");
    expect(two.note).toMatch(/patterns to policy staff/);

    const three = resolveStart({ family: "finance-contracts", program: "homeless-grants", decisionKind: "contracts-grants" });
    expect(three.track).toBe("scan");
    expect(three.start).toBe("/learn/equity-toolkit?track=scan#analysis-4");
    expect(three.adsaGoals.map(g => g.title)).toEqual(["Contracts and Procurement"]);
  });

  it("moves any track to the full analysis when a full-analysis condition fits", () => {
    for (const c of CELLS) {
      const r = resolveStart({ family: c.family, decisionKind: c.decisionKind, full: true });
      expect(r.track).toBe("full");
      expect(r.movedToFull).toBe(c.track !== "full");
      expect(r.step, `${c.family} × ${c.decisionKind}`).toBeTruthy();
      expect(r.start).toMatch(/^\/learn\/equity-toolkit\?track=full#analysis-[1-6]$/);
    }
  });

  it("falls back to the default decision and the decision kind's own defaults", () => {
    const r = resolveStart({ decisionKind: "not-a-kind", family: "nobody", program: "nothing" });
    expect(r.decisionKind.id).toBe("service-design");
    expect(r.family).toBeUndefined();
    expect(r.program).toBeUndefined();
    expect(r.track).toBe("full");
    expect(withTrack("/learn/equity-toolkit/curriculum/02", "scan")).toBe("/learn/equity-toolkit/curriculum/02");
  });

  it("keeps the address free of anything personal", () => {
    expect(startHref({ decisionKind: "contracts-grants", program: "homeless-grants" })).toBe("/work?decision=contracts-grants&program=homeless-grants#start-decision");
  });
});
