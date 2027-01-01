import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { revisedEvidence, revisedSearchHit, revisedSummary } from "@/lib/dsd-practice/resource-revisions";
import { policyBody } from "@/lib/kb/added-policies";
import { withoutSourceDatesInFile } from "@/lib/source-dates";

const tracked = execFileSync("git", ["ls-files", "-z", "--", "data", "public/learning", "lib/content", "lib/leadership"], { maxBuffer: 1e9 }).toString().split("\0");
// Left alone: exact earlier wording kept for matching, calendar entries whose dates are the events, and generated lists.
const kept = /^data\/(editorial|kb|legacy|trainings\/sources|quality|search|calendar|blocks\/ref-cultural-calendar)/;

describe("no page shows the date of a source (owner rule, January 1, 2027)", () => {
  it("holds in every file the application serves", () => {
    const files = tracked.filter(file => /\.(json|html)$/.test(file) && !kept.test(file) && existsSync(file));
    expect(files.length).toBeGreaterThan(50);
    expect(files.filter(file => { const text = readFileSync(file, "utf8"); return withoutSourceDatesInFile(text) !== text; })).toEqual([]);
  }, 60000);

  it("holds for library lists, search results and the evidence Ask reads", () => {
    const row = { slug: "any-record", title: "Support plan page (updated May 2, 2025)", summary: "Explains it (Sahan Journal, July 2025).", content: "Last updated: March 9, 2026. Explains it.", heading: "Overview, updated May 2025" };
    expect(revisedSummary(row)).toMatchObject({ title: "Support plan page", summary: "Explains it (Sahan Journal)." });
    expect(revisedSearchHit(row).content).toBe("Explains it.");
    expect(revisedEvidence(row)).toMatchObject({ content: "Explains it.", heading: "Overview" });
  });

  it("writes a policy record with the day it takes effect and no source date", () => {
    const body = policyBody({ id: "x", title: "A policy", summary: "What it does.", programs: [], appliesTo: [], requires: [], equityCheck: [], effective: "2026-07-01", lastUpdated: "2026-08-02", source: { title: "Statute", url: "https://a.org", date: "2026-08-03" } } as never);
    expect(body).toContain("Effective: 2026-07-01.");
    expect(body).not.toMatch(/2026-08|updated/i);
  });
});

describe("Disability in practice courses (owner, January 1, 2027)", () => {
  it("do not name the Council on Disability, which the owner will label later", () => {
    for (const file of ["public/disability-courses/sim.js", "public/disability-courses/data.js", "public/disability-courses/index.html", "data/program/disability-courses.json"])
      expect(readFileSync(file, "utf8"), file).not.toMatch(/Council|\bMCD\b/);
  });

  it("leave the Council in place as an organization elsewhere", () => {
    const named = execFileSync("git", ["grep", "-l", "Council on Disability", "--", "app", "lib", "components", "data"]).toString().trim().split("\n");
    expect(named.length).toBeGreaterThan(3);
  });
});

describe("a long reading keeps its short version", () => {
  it("is matched to the published text before its source dates are taken out", () => {
    const page = readFileSync("app/r/[slug]/page.tsx", "utf8");
    expect(page).toContain("readingVersions(resource.slug, matched.body)");
    expect(page).toContain("riseLessonData(riseFile, { ...resource, body: matched.body }");
  });
});
