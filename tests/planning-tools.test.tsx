import { renderToStaticMarkup } from "react-dom/server";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
// @ts-expect-error Next.js ships its compiled path matcher without types; it is the matcher redirects and rewrites use.
import { pathToRegexp, match } from "next/dist/compiled/path-to-regexp";
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => undefined }), usePathname: () => "/", useSearchParams: () => new URLSearchParams() }));
import config from "../next.config";
import { dsdZoneRewrites, ORIGINAL_APPLICATION_GROUPS, suppliedByOriginal } from "@/lib/dsd-zone";
import { originalFileKey } from "@/lib/media/original-files";
import ClasPage from "@/app/practice/clas/page";
import RequirementsPage from "@/app/practice/requirements/page";
import MyWork from "@/app/my-work/page";
import PlanPage from "@/app/my-work/plan/page";
import ActionPlanPage from "@/app/my-work/action-plan/page";
import ReflectionsPage from "@/app/my-work/reflections/page";
import DecisionRecordsPage from "@/app/my-work/decision-records/page";
import ReviewHub from "@/app/equity-review/page";
import AnalyzePage from "@/app/equity-review/analyze/page";
import IdeasPage from "@/app/one-dsd/amplify/ideas/page";
import CoLeadsPage from "@/app/one-dsd/amplify/co-leads/page";
import WellBeingPage from "@/app/one-dsd/amplify/well-being/page";
import { CLAS_DECISION_QUESTIONS, CLAS_PLANNING_FIELDS, clasPlanningText, readClasNotes } from "@/lib/planning/clas";
import { readRequirementsCrosswalk, REQUIREMENT_FIELDS, REQUIREMENT_STATUSES, requirementsSummary } from "@/lib/planning/requirements";
import { emptyRecord, FIELDS_FOR, loadBook, lookBackDue, RECORD_STORAGE_KEYS, REFLECTION_PROMPTS } from "@/lib/planning/records";
import { emptyDecisionNotes, loadPlans, PRACTICE_PLANS_KEY, planText, practicePlanSections, savePlans, validPlans, type PracticePlans } from "@/lib/planning/practice-plans";
import { DEPTH_LADDER, REVIEW_TOOLS, REVIEWS } from "@/lib/equity-review/review-hub";
import { AMPLIFY_GUIDE_IDS, amplifyGuide, ideaBrief } from "@/lib/amplify/guides";
import { findLegacyNotes } from "@/lib/legacy-notes";
import { planningRedirects } from "@/lib/planning/redirects";

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
type Unit = "dhs" | "dsd";
const as = (unit: Unit) => vi.stubEnv("PAC_UNIT", unit);
const html = (page: ReactElement) => renderToStaticMarkup(page);

/** Every address this step moved, with the page that now answers it. */
const PAGES: Array<[string, () => ReactElement]> = [
  ["/practice/clas", () => ClasPage()],
  ["/practice/requirements", () => RequirementsPage()],
  ["/my-work", () => MyWork()],
  ["/my-work/plan", () => PlanPage()],
  ["/my-work/action-plan", () => ActionPlanPage()],
  ["/my-work/reflections", () => ReflectionsPage()],
  ["/my-work/decision-records", () => DecisionRecordsPage()],
  ["/equity-review", () => ReviewHub()],
  ["/equity-review/analyze", () => AnalyzePage()],
  ["/one-dsd/amplify/ideas", () => IdeasPage()],
  ["/one-dsd/amplify/co-leads", () => CoLeadsPage()],
  ["/one-dsd/amplify/well-being", () => WellBeingPage()],
];

/** True when this application has a page or route file for the path (dynamic segments match any value). */
function appAnswers(path: string): boolean {
  const parts = path.split("/").filter(Boolean);
  const walk = (dir: string, rest: string[]): boolean => {
    if (!existsSync(dir)) return false;
    if (!rest.length) return existsSync(`${dir}/page.tsx`) || existsSync(`${dir}/route.ts`)
      || readdirSync(dir, { withFileTypes: true }).some(e => e.isDirectory() && /^\[\[\.\.\..+\]\]$/.test(e.name) && existsSync(`${dir}/${e.name}/page.tsx`));
    const entries = readdirSync(dir, { withFileTypes: true }).filter(e => e.isDirectory());
    if (entries.some(e => e.name === rest[0]) && walk(`${dir}/${rest[0]}`, rest.slice(1))) return true;
    for (const e of entries) {
      if (/^\(.+\)$/.test(e.name) && walk(`${dir}/${e.name}`, rest)) return true;
      if (/^\[\[?\.\.\..+\]\]?$/.test(e.name)) return true;
      if (/^\[[^.\]]+\]$/.test(e.name) && walk(`${dir}/${e.name}`, rest.slice(1))) return true;
    }
    return false;
  };
  return walk("app", parts);
}

async function redirected(unit: Unit, path: string) {
  as(unit);
  const rules = await config.redirects!();
  return rules.find(rule => pathToRegexp(rule.source).test(path))?.destination;
}

/** An address answers on a site when a redirect, this application, a public or media file, or the original (through the fallback) answers it. */
async function answers(unit: Unit, address: string): Promise<boolean> {
  const path = address.split(/[?#]/)[0];
  if (await redirected(unit, path)) return true;
  if (appAnswers(path) || existsSync(`public${path}`) || originalFileKey(path)) return true;
  return suppliedByOriginal(path);
}

function links(markup: string): string[] {
  return [...markup.matchAll(/\b(?:href|src|poster)="([^"]+)"/g)].map(m => m[1].replace(/&amp;/g, "&"))
    .filter(href => href.startsWith("/") && !href.startsWith("//") && !href.startsWith("/api/downloads/page?"));
}

function text(markup: string) {
  return markup.replace(/<[^>]+>/g, " ").replace(/&#x27;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ");
}

describe("plan step 11: the original application no longer supplies the planning tools", () => {
  const rules = dsdZoneRewrites("https://division.example");
  const sent = (path: string) => [...rules.beforeFiles, ...rules.fallback].some(rule => Boolean((match as (source: string) => (path: string) => unknown)(rule.source)(path)));

  it("has no step 11 line, and sends none of the moved addresses to the original", () => {
    expect(ORIGINAL_APPLICATION_GROUPS.some(group => group.step === 11)).toBe(false);
    for (const [path] of PAGES) expect(sent(path), path).toBe(false);
    for (const path of ["/my-work/explore", "/my-work/transfer", "/equity-review/toolkit", "/equity-review/general", "/equity-review/hcbs", "/equity-review/data", "/api/analyze", "/api/analyze/upload", "/api/ltss"]) expect(sent(path), path).toBe(false);
  });

  it("keeps the two handlers that original pages of later steps still call", () => {
    for (const path of ["/api/tutor", "/api/practice/equity-review-completed"]) expect(sent(path), path).toBe(true);
  });

  it("answers every moved address on both sites with a page or the forwarding the original gave it", async () => {
    for (const unit of ["dsd", "dhs"] as const) for (const [path] of PAGES) expect(await answers(unit, path), `${unit} ${path}`).toBe(true);
    expect(await redirected("dsd", "/equity-review/general")).toBe("/library/equity-review-tools/DSD_Equity_Policy_Analysis_Tool.html");
    expect(await redirected("dhs", "/equity-review/hcbs")).toBe("/library/equity-review-tools/DSD_HCBS_Equity_Policy_Analysis_Tool.html");
    expect(await redirected("dsd", "/equity-review/toolkit")).toBe("/learn/equity-toolkit");
    expect(await redirected("dhs", "/equity-review/toolkit")).toBe("/learn/equity-toolkit");
    expect(await redirected("dsd", "/equity-review/data")).toBe("/consultant/data");
    // One DHS meets the hub as the toolkit (phase 1); One DSD keeps the hub.
    expect(await redirected("dhs", "/equity-review")).toBe("/learn/equity-toolkit");
    expect(await redirected("dsd", "/equity-review")).toBeUndefined();
    // One DSD's existing consolidation stays: the hub and the other My work tools open Your work.
    for (const path of ["/my-work", "/my-work/reflections", "/my-work/decision-records", "/my-work/explore"]) expect(await redirected("dsd", path), path).toBe("/work");
    for (const path of ["/my-work/explore", "/my-work/transfer"]) expect(await redirected("dhs", path), path).toBe("/work");
    expect(planningRedirects("dsd").every(rule => rule.permanent === false)).toBe(true);
  });

  it("links only to addresses that answer on both sites", async () => {
    for (const unit of ["dsd", "dhs"] as const) {
      as(unit);
      for (const [path, render] of PAGES) {
        for (const link of links(html(render()))) expect(await answers(unit, link), `${unit} ${path} -> ${link}`).toBe(true);
      }
    }
  });
});

describe("the moved pages carry the original's content", () => {
  it("has every item the original page had", () => {
    as("dsd");
    const clas = text(html(ClasPage()));
    expect(CLAS_PLANNING_FIELDS).toHaveLength(7);
    expect(CLAS_DECISION_QUESTIONS.moments).toHaveLength(6);
    for (const field of CLAS_PLANNING_FIELDS) { expect(clas).toContain(field.label); expect(clas).toContain(field.help); }
    for (const moment of CLAS_DECISION_QUESTIONS.moments) expect(clas).toContain(moment.question);
    for (const heading of ["Use the standards with your service", "CLAS implementation resource", "Questions for this worksheet", "Prepare your working notes", "Continue your planning"]) expect(clas).toContain(heading);

    const requirements = text(html(RequirementsPage()));
    expect(REQUIREMENT_FIELDS).toHaveLength(6);
    expect(REQUIREMENT_STATUSES).toHaveLength(5);
    for (const field of REQUIREMENT_FIELDS) expect(requirements).toContain(field.help);
    for (const status of REQUIREMENT_STATUSES) expect(requirements).toContain(status);
    for (const heading of ["Begin with the governing source", "Connect each requirement with its evidence", "Use the crosswalk with the work it supports"]) expect(requirements).toContain(heading);

    const hub = text(html(ReviewHub()));
    expect(REVIEWS).toHaveLength(3);
    expect(REVIEW_TOOLS).toHaveLength(3);
    expect(DEPTH_LADDER.rungs).toHaveLength(3);
    for (const item of [...REVIEWS, ...REVIEW_TOOLS]) expect(hub).toContain(item.title);
    for (const rung of DEPTH_LADDER.rungs) expect(hub).toContain(rung.label);
    for (const heading of ["Choose a review", "Tools for your review", "How much analysis is enough?", "Prepare for a review", "Guidance and related resources"]) expect(hub).toContain(heading);

    const counts = { ideas: 6, "co-leads": 10, "well-being": 6 } as const;
    const pages = { ideas: IdeasPage, "co-leads": CoLeadsPage, "well-being": WellBeingPage } as const;
    for (const id of AMPLIFY_GUIDE_IDS) {
      const guide = amplifyGuide(id);
      expect(guide.sections, id).toHaveLength(counts[id]);
      const page = text(html(pages[id]()));
      for (const section of guide.sections) {
        expect(page).toContain(section.title);
        for (const line of typeof section.body === "string" ? [section.body] : section.body) expect(page).toContain(line);
      }
      expect(page).toContain(guide.example.title);
      expect(page).toContain("Useful companions");
    }
    expect(text(html(IdeasPage()))).toContain("What are you noticing?");
    expect(text(html(WellBeingPage()))).toContain("Explore further");

    const reflections = text(html(ReflectionsPage()));
    expect(REFLECTION_PROMPTS).toHaveLength(5);
    for (const prompt of REFLECTION_PROMPTS) expect(reflections).toContain(prompt.when);
    expect(text(html(AnalyzePage()))).toContain("Ask reads a document you attach.");
  });

  it("follows the owner's wording rules on both sites", () => {
    const banned = /digital twin|\bpilot\b|fictional|\bKelly\b|\bJohn\b|case management work(?:ing )?group|workgroup|must complete|completion target|no sign-in|without signing in|(?:checked|reviewed|verified) (?:on|as of) |last reviewed|sources checked|IT integration|enterprise system|not submitted to the program|shared with supervisors|nothing is sent|not saved or submitted/i;
    for (const unit of ["dsd", "dhs"] as const) {
      as(unit);
      for (const [path, render] of PAGES) {
        const words = text(html(render()));
        const found = banned.exec(words);
        expect(found ? `${unit} ${path}: …${words.slice(Math.max(0, found.index - 60), found.index + 40)}…` : null).toBeNull();
      }
    }
  });
});

describe("drafts made on the original pages, in the same browser", () => {
  const local = new Map<string, string>();
  const tab = new Map<string, string>();
  const store = (map: Map<string, string>) => new Proxy({
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    removeItem: (k: string) => { map.delete(k); },
  }, { ownKeys: () => [...map.keys()], getOwnPropertyDescriptor: (t, k) => typeof k === "string" && map.has(k) ? { enumerable: true, configurable: true, value: map.get(k) } : Reflect.getOwnPropertyDescriptor(t, k) });
  beforeEach(() => { local.clear(); tab.clear(); vi.stubGlobal("window", { localStorage: store(local), sessionStorage: store(tab) }); });

  // The exact shapes the original application writes (lib/client/dsd-practice-plans.ts, lib/implementation/records.ts there).
  const plan = { id: "p1", title: "Notice change", createdAt: "2026-12-01T00:00:00.000Z", updatedAt: "2026-12-02T00:00:00.000Z", fields: { decision: "Rewrite the renewal notice so people know what to send.", people: "People renewing services", evidence: "", alternatives: "", action: "", support: "", reviewDate: "2027-01-15", review: "" } };
  const analysis = { ...emptyDecisionNotes(), title: "Saved analysis", fields: { ...emptyDecisionNotes().fields, decision: "Change the intake call script for clarity." } };
  const analysed = { id: "p2", title: "Saved analysis", createdAt: "2026-12-01T00:00:00.000Z", updatedAt: "2026-12-02T00:00:00.000Z", fields: { decision: "Change the intake call script for clarity.", people: "", evidence: "", alternatives: "", action: "", support: "", reviewDate: "", review: "" }, analysis };
  const plans: PracticePlans = { version: 1, activeId: "p1", plans: [plan, analysed] };
  const action = { id: "a1", kind: "action-plan", title: "Plan: Plain language", createdAt: "2026-12-01T00:00:00.000Z", updatedAt: "2026-12-01T00:00:00.000Z", fields: { source: "Plain language", insight: "Shorter sentences help people act.", commitment: "", situation: "", firstStep: "", involve: "", obstacle: "", reviewDate: "2026-12-10", happened: "", changed: "", next: "" } };

  it("opens the original's practice plans and action plans under the same keys", () => {
    local.set(PRACTICE_PLANS_KEY, JSON.stringify(plans));
    local.set(RECORD_STORAGE_KEYS["action-plan"], JSON.stringify({ version: 1, records: [action] }));
    const access = () => window.localStorage;
    const loaded = loadPlans(access);
    expect(loaded.ok && loaded.data.plans.map(p => p.title)).toEqual(["Notice change", "Saved analysis"]);
    expect(validPlans(plans)).toBe(true);
    expect(practicePlanSections(analysed).map(s => s.heading)).toContain("Recommendation and responsibilities");
    expect(planText(plan, "One DSD People, Access and Culture")).toContain("Rewrite the renewal notice");
    const book = loadBook(local.get("one-dsd-action-plans-v1")!);
    expect(book.records).toHaveLength(1);
    expect(lookBackDue(book.records[0], "2026-12-21")).toBe(true);
    // Saving refuses to overwrite plans another page changed meanwhile.
    expect(savePlans(access, plans, "stale")).toEqual({ ok: false, reason: "conflict" });
  });

  it("offers them to the journal, by name, with their written words only", () => {
    local.set(PRACTICE_PLANS_KEY, JSON.stringify(plans));
    local.set("one-dsd-action-plans-v1", JSON.stringify({ version: 1, records: [action] }));
    local.set("one-dsd-decision-records-v1", JSON.stringify({ version: 1, records: [{ ...emptyRecord("decision-record", "d1", new Date("2026-12-01")), fields: { ...emptyRecord("decision-record", "d1", new Date("2026-12-01")).fields, decision: "Move the office hours to the evening." } }] }));
    local.set("one-dsd-reflections-v1", JSON.stringify({ version: 1, records: [{ ...emptyRecord("reflection", "r1", new Date("2026-12-01")), fields: { ...emptyRecord("reflection", "r1", new Date("2026-12-01")).fields, what: "The meeting ran long and two people never spoke." } }] }));
    local.set("one-dhs-equity-toolkit-analysis-v1", JSON.stringify({ request: { instrumentId: "equity-analysis", sources: [{ title: "Notice", text: "The notice asks people to call during work hours." }], context: "Who can act on this notice?" }, result: { summary: "", answers: [] } }));
    const notes = findLegacyNotes();
    expect(notes.map(note => note.title).sort()).toEqual(["Action plans", "Decision records", "Equity review: toolkit analysis", "Practice plans", "Reflection notebook"]);
    expect(notes.find(note => note.key === PRACTICE_PLANS_KEY)?.text).toContain("Rewrite the renewal notice so people know what to send.");
    expect(notes.find(note => note.key === PRACTICE_PLANS_KEY)?.text).not.toContain("2027-01-15");
  });

  it("clears them with the other device drafts when a person confirms shared use", async () => {
    const { deviceDrafts } = await import("@/public/profile.js");
    for (const key of [PRACTICE_PLANS_KEY, "one-dsd-action-plans-v1", "one-dsd-decision-records-v1", "one-dsd-reflections-v1", "one-dsd-clas-planning-draft-v1", "one-dsd-requirements-crosswalk-draft-v1", "one-dsd-welcome-v1"]) local.set(key, "x");
    vi.stubGlobal("localStorage", window.localStorage);
    expect(deviceDrafts().sort()).toEqual(["one-dsd-action-plans-v1", "one-dsd-clas-planning-draft-v1", "one-dsd-decision-records-v1", "one-dsd-practice-plans-v1", "one-dsd-reflections-v1", "one-dsd-requirements-crosswalk-draft-v1"]);
  });
});

describe("the worksheets", () => {
  it("make the original's text and files", () => {
    expect(clasPlanningText({ context: "Renewal letters" })).toContain("The service and the people it reaches\nRenewal letters");
    expect(readClasNotes({ context: "x", other: 1 })).toEqual({ context: "x" });
    expect(readClasNotes({ context: 3 })).toBeNull();
    // A working file saved from the original page.
    const original = JSON.stringify({ format: "one-dhs-requirements-v1", title: "Notice", revision: "2", entries: [{ id: "R1", status: "Review reported", requirement: "Plain language", source: "", applicability: "", evidence: "", review: "", next: "" }] });
    const work = readRequirementsCrosswalk(original);
    expect(work.entries).toHaveLength(1);
    expect(requirementsSummary(work, "One DHS People, Access and Culture")).toContain("Review evidence is missing.");
    expect(() => readRequirementsCrosswalk("{")).toThrow();
    expect(FIELDS_FOR["action-plan"]).toHaveLength(11);
    expect(ideaBrief("A", "B", "")).toContain("I would welcome help exploring possible approaches.");
  });
});

describe("Ask and a person's own writing on these pages", () => {
  it("never reads the personal tools, and leaves the worksheets' entries out of page context", async () => {
    const { publicScreenPath } = await import("@/lib/ask/screen-policy");
    for (const path of ["/my-work", "/my-work/plan", "/my-work/action-plan", "/my-work/reflections", "/my-work/decision-records"]) expect(publicScreenPath(path), path).toBe(false);
    expect(publicScreenPath("/practice/clas")).toBe(true);
    for (const page of [ClasPage(), RequirementsPage()]) expect(html(page)).toContain('data-private=""');
  });
});
