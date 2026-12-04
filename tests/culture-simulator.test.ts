import { describe, expect, it } from "vitest";
import { SCENARIOS } from "../lib/simulator/scenarios.ts";
import { wordingProblems } from "../lib/trainings/wording.ts";

/** Every string in a scenario, with where it sits, for the owner's wording rules. */
function strings(value: unknown, where: string, out: Array<[string, string]> = []): Array<[string, string]> {
  if (typeof value === "string") out.push([value, where]);
  else if (Array.isArray(value)) value.forEach((v, i) => strings(v, `${where}[${i}]`, out));
  else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) if (!["id", "role", "portrait", "href", "next", "start", "version", "level", "style", "sources", "units"].includes(k)) strings(v, `${where}.${k}`, out);
  return out;
}

describe("Culture Simulator scenarios", () => {
  it("has unique ids", () => {
    expect(new Set(SCENARIOS.map(s => s.id)).size).toBe(SCENARIOS.length);
  });
  it.each(SCENARIOS.map(s => [s.id, s] as const))("%s follows the wording rules", (_, s) => {
    expect(strings(s, s.id).flatMap(([v, w]) => wordingProblems(v, w))).toEqual([]);
  });
  it.each(SCENARIOS.map(s => [s.id, s] as const))("%s has a sound decision map", (_, s) => {
    const ids = new Set(s.simulation.decisions.map(d => d.id));
    expect(ids.has(s.simulation.start)).toBe(true);
    for (const d of s.simulation.decisions) for (const c of d.choices) expect(c.next === "end" || ids.has(c.next), `${d.id}/${c.id} -> ${c.next}`).toBe(true);
    expect(s.simulation.decisions.some(d => d.recovery)).toBe(true);
    for (const d of s.simulation.decisions.filter(d => !d.recovery)) {
      const strong = d.choices.filter(c => c.measures.learning === "high");
      expect(strong.length, d.id).toBe(1);
      expect(strong[0].feedback.some(f => f.style === "affirm-extend"), d.id).toBe(true);
    }
    expect(s.interpret.options.filter(o => o.strong).length).toBe(1);
  });
  it("covers both applications", () => {
    expect(SCENARIOS.some(s => s.units.includes("dhs"))).toBe(true);
    expect(SCENARIOS.some(s => s.units.includes("dsd"))).toBe(true);
  });
});
