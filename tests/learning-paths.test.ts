import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { JOB_FAMILY_IDS } from "../lib/workforce/matrix";
import { LEARNING_PATHS, matchingFamilies, pathsForFamily, learningHref, practiceHref, pathwayAskHref, PATHWAY_ASK_QUESTIONS } from "../lib/learning/paths";
import decisions from "../data/kb/decisions.json";
import review from "../data/workforce/learning-level-review.json";

describe("learning navigation and source coverage", () => {
  const exported = gunzipSync(readFileSync("data/kb/source/one-dsd-export.jsonl.gz")).toString("utf8").trim().split("\n").map(l => JSON.parse(l));
  it("provides purposeful paths for all eleven families without requiring a role", () => {
    for (const family of JOB_FAMILY_IDS) expect(pathsForFamily(family).length).toBeGreaterThanOrEqual(2);
    expect(pathsForFamily()).toEqual(LEARNING_PATHS);
    expect(new Set(LEARNING_PATHS.map(p => p.id)).size).toBe(LEARNING_PATHS.length);
  });
  it("finds the user's familiar titles and supports an unfamiliar-title empty state", () => {
    for (const term of ["data analyst", "research scientist", "Management Analyst"]) expect(matchingFamilies(term).map(f => f.id)).toContain("data-research");
    expect(matchingFamilies("policy analyst").map(f => f.id)).toContain("policy-program");
    expect(matchingFamilies("Human Services Manager").map(f => f.id)).toContain("managers");
    expect(matchingFamilies("zzzz-not-a-role")).toEqual([]);
  });
  it("uses existing whole courses with teaching content, not guessed links or lessons", () => {
    for (const path of LEARNING_PATHS) {
      expect(new Set(path.steps.map(s => s.slug)).size).toBe(path.steps.length);
      for (const step of path.steps) {
        const resource = exported.find(r => r.href === `/courses/${step.slug}`);
        expect(resource, `${path.id}: ${step.slug}`).toBeDefined();
        expect(resource.text.length).toBeGreaterThan(500);
        expect(step.purpose.length).toBeGreaterThan(30);
      }
      expect(path.practice.href).toMatch(/^\/practice(?:[/?]|$)/);
    }
  });
  it("repairs only metadata supported by the retained source and keeps a verifiable audit", () => {
    expect(Object.keys(decisions.tiers)).toHaveLength(review.repairs.length);
    for (const repair of review.repairs) {
      const original = exported.find(r => r.href === repair.source);
      expect(createHash("sha256").update(original.text).digest("hex")).toBe(repair.sourceSha256);
      expect(original.text.slice(0, 250).toLowerCase()).toContain(repair.after);
      expect(original.text.toLowerCase()).toContain(`this ${repair.after} course`);
      expect(decisions.tiers[repair.slug as keyof typeof decisions.tiers]).toBe(repair.after);
    }
  });
  it("preserves search context in shareable, encoded links", () => {
    const url = new URL(learningHref({ q: "data & policy", family: "data-research", page: "2", tier: undefined }), "https://example.test");
    expect(url.searchParams.get("q")).toBe("data & policy");
    expect(url.searchParams.get("family")).toBe("data-research");
    expect(url.searchParams.has("tier")).toBe(false);
  });
});

 describe("practice handoff", () => {
  it("preserves practice parameters and the role/pathway return context", () => {
    for (const path of LEARNING_PATHS) {
      const url = new URL(practiceHref(path, "data-research"), "https://example.test");
      const original = new URL(path.practice.href, "https://example.test");
      expect(url.pathname).toBe(original.pathname);
      for (const [key, value] of original.searchParams) expect(url.searchParams.get(key)).toBe(value);
      expect(url.searchParams.get("learningPath")).toBe(path.id);
      expect(url.searchParams.get("learningFamily")).toBe("data-research");
    }
  });
  it("does not carry an unrecognized role", () => {
    expect(practiceHref(LEARNING_PATHS[0], "unknown")).not.toContain("learningFamily");
  });
});

describe("Ask from a learning pathway", () => {
  it("offers a task-specific question and preserves the return context for every pathway", () => {
    const questions = new Set<string>();
    for (const path of LEARNING_PATHS) {
      const url = new URL(pathwayAskHref(path, path.families[0]), "https://example.test");
      expect(url.pathname).toBe("/ask");
      expect(url.searchParams.get("learningPath")).toBe(path.id);
      expect(url.searchParams.get("learningFamily")).toBe(path.families[0]);
      expect(url.searchParams.has("q")).toBe(false);
      const question = PATHWAY_ASK_QUESTIONS[path.id];
      expect(question?.length).toBeGreaterThan(30);
      questions.add(question!);
    }
    expect(questions.size).toBe(LEARNING_PATHS.length);
  });
  it("does not carry an unrecognized role into Ask", () => {
    expect(new URL(pathwayAskHref(LEARNING_PATHS[0], "unknown"), "https://example.test").searchParams.has("learningFamily")).toBe(false);
  });
});
