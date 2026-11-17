import { describe, expect, it } from "vitest";
import { practiceCases, practiceSources } from "../lib/leadership/practice";
import source from "../data/leadership/source.json";

describe("self-directed leadership practice", () => {
  it("gives every competency one independently accessible case", () => {
    expect(practiceCases.map(c => c.id).sort()).toEqual(source.competencies.map(c => c.id).sort());
    expect(new Set(practiceSources.map(s => s.id)).size).toBe(practiceSources.length);
  });
  for (const c of practiceCases) {
    it(c.title + " has distinct paths with consequences and supported next steps", () => {
      const decisions = new Map(c.steps.map(s => [s.id,s]));
      const seen = new Set<string>();
      function paths(id: string, ancestors: string[] = []): number {
        if (id === "finish") {
          expect(ancestors.length).toBeGreaterThanOrEqual(2);
          return 1;
        }
        expect(ancestors).not.toContain(id);
        const step = decisions.get(id)!;
        expect(step).toBeDefined();
        seen.add(id);
        expect(step.choices.length).toBeGreaterThanOrEqual(2);
        return step.choices.reduce((sum, choice) => {
          expect(choice.feedback.trim().length).toBeGreaterThan(30);
          return sum + paths(choice.next, [...ancestors, id]);
        }, 0);
      }
      expect(paths(c.start)).toBeGreaterThanOrEqual(4);
      expect(seen.size).toBe(decisions.size);
      expect(new Set(decisions.get(c.start)?.choices.map(x => x.next)).size).toBeGreaterThan(1);
      expect(c.reflection.length).toBeGreaterThan(0);
      for (const field of [c.smart,c.pdsa.plan,c.pdsa.do,c.pdsa.study,c.pdsa.act,...Object.values(c.roles)]) expect(field.length).toBeGreaterThan(15);
      for (const id of c.sources) expect(practiceSources.some(s => s.id === id && s.url.startsWith("https://"))).toBe(true);
      for (const n of c.articleIds) expect(source.pages.some(p => p.type === "article" && "number" in p && p.number === n)).toBe(true);
    });
  }
});
