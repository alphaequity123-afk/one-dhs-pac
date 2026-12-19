import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LAYERS, REASONING, SITUATIONS, THEMES, parseLayer, practicePlan, reachedContext, situationsFor } from "../lib/culture-navigation";
import { checkSituation, situationStrings } from "../lib/culture-navigation/validate";
import { wordingProblems } from "../lib/trainings/wording";
describe("cultural navigation", () => {
  it("does not expose future facts or unchosen outcomes to Ask", () => {
    for (const s of SITUATIONS) {
      const before = reachedContext(s, "staff", s.dsd, [], 0);
      expect(before).toContain(s.moments[0].observation);
      expect(before).not.toContain(s.moments[1].observation);
      for (const choice of s.moments[0].options) expect(before).not.toContain(choice.outcome);
      const after = reachedContext(s, "supervisors", s.dsd, [0], 0);
      expect(after).toContain(s.moments[0].options[0].outcome);
      expect(after).not.toContain(s.moments[0].options[1].outcome);
      expect(after).not.toContain(s.moments[1].observation);
    }
  });
  it("keeps every responsibility distinct and each scene usable in both apps", () => {
    expect(new Set(SITUATIONS.map(s => s.id)).size).toBe(SITUATIONS.length);
    for (const s of SITUATIONS) {
      expect(new Set(LAYERS.map(l => s.role[l.id])).size).toBe(3);
      for (const l of LAYERS) expect(reachedContext(s, l.id, s.dhs, [0, 0, 0], 3)).toContain(s.role[l.id]);
      for (const m of s.moments) { expect(m.options.length).toBeGreaterThan(1); for (const o of m.options) { expect(o.outcome.length).toBeGreaterThan(30); expect(o.coaching.length).toBeGreaterThan(30); } }
      for (const r of s.resources) expect(r.href).toMatch(/^\/(?!\/)/);
      // Each application gets its own scene-setting line, written for that application's work.
      expect(s.dsd.length).toBeGreaterThan(40); expect(s.dhs.length).toBeGreaterThan(40); expect(s.dsd).not.toBe(s.dhs);
      expect(s.dsd).toMatch(/fictional/i); expect(s.dhs).toMatch(/fictional/i);
    }
    // A situation limited to one application is left out of the other; everything else appears in both.
    for (const unit of ["dsd", "dhs"] as const) {
      const shown = situationsFor(unit);
      expect(shown.length).toBeGreaterThanOrEqual(8);
      for (const s of SITUATIONS) expect(shown.includes(s)).toBe(!s.units || s.units.includes(unit));
    }
    expect(SITUATIONS.filter(s => s.units).map(s => s.id)).toEqual([
      "the-caller-who-said-yes", "resistance-dsd-staff", "resistance-dsd-leadership", "resistance-dhs-staff", "resistance-dhs-leadership",
    ]);
  });
  it("defaults unrecognized role input without granting authority", () => { expect(parseLayer("admin")).toBe("staff"); });

  it("includes the six folded-in situations", () => {
    for (const id of ["the-son-looks-to-his-mother", "quiet-in-the-meeting", "the-caller-who-said-yes", "the-quiet-listening-session", "the-blunt-email", "who-speaks-at-the-visit"]) expect(SITUATIONS.some(s => s.id === id), id).toBe(true);
    expect(SITUATIONS).toHaveLength(13);
  });
  it("gives every situation an interpret-first step with exactly one open option, a theme, a setting and a variation", () => {
    for (const s of SITUATIONS) {
      expect(s.interpret, s.id).toBeDefined();
      expect(s.interpret!.options.length).toBeGreaterThanOrEqual(3); expect(s.interpret!.options.length).toBeLessThanOrEqual(4);
      expect(s.interpret!.options.filter(o => o.open), s.id).toHaveLength(1);
      for (const o of s.interpret!.options) { expect(o.coaching.length).toBeGreaterThan(30); if (!o.open) expect(o.reasoning, `${s.id}: ${o.text}`).toBeDefined(); }
      expect(THEMES.some(t => t.id === s.theme), s.id).toBe(true);
      expect(s.setting, s.id).toBeTruthy();
      expect(s.variation.length, s.id).toBeGreaterThan(60);
      expect(s.moments.length).toBeGreaterThanOrEqual(2); expect(s.moments.length).toBeLessThanOrEqual(3);
    }
    for (const t of THEMES) expect(SITUATIONS.some(s => s.theme === t.id), t.id).toBe(true);
  });
  it("labels the reasoning in every coaching step and never grades a choice", () => {
    for (const s of SITUATIONS) for (const m of s.moments) for (const o of m.options) {
      expect(Object.keys(REASONING), `${s.id}: ${o.text}`).toContain(o.reasoning);
      expect(`${o.coaching} ${o.outcome}`).not.toMatch(/\b(?:correct|incorrect|wrong) (?:answer|choice|response)\b|\byour score\b/i);
    }
    // Inductive and abductive labels are worded as possibilities to check, never as facts.
    expect(REASONING.abductive.explanation).toMatch(/ask/i);
    expect(REASONING.inductive.explanation).toMatch(/check/i);
  });
  it("follows the owner's wording rules in every string", () => {
    const problems = SITUATIONS.flatMap(s => situationStrings(s).flatMap(({ where, value }) => wordingProblems(value, `${s.id} ${where}`)));
    expect(problems).toEqual([]);
    for (const text of Object.values(REASONING).flatMap(r => [r.label, r.explanation])) expect(wordingProblems(text, "reasoning")).toEqual([]);
  });
  it("holds the authored situations to the same automatic checks as generated ones", () => {
    for (const s of SITUATIONS) {
      const verdict = checkSituation(s, { mode: "authored" });
      expect(verdict.reasons, s.id).toEqual([]);
      expect(verdict.score, s.id).toBe(100);
      expect(verdict.accepted, s.id).toBe(true);
    }
  });
  it("frames community briefs as preparation and links only to brief pages that exist", () => {
    const withBriefs = SITUATIONS.filter(s => s.briefs?.length);
    expect(withBriefs.length).toBeGreaterThanOrEqual(3);
    // Workplace scenes between colleagues carry no community brief: a brief is never used to explain a coworker.
    for (const s of SITUATIONS.filter(s => s.theme === "team" || s.theme === "organization")) expect(s.briefs ?? [], s.id).toEqual([]);
    for (const s of withBriefs) for (const b of s.briefs!) { expect(b.href).toMatch(/^\/r\/[a-z0-9-]+$/); expect(b.note.length).toBeGreaterThan(20); }
    // The built knowledge base (npm run kb:build, which `npm test` runs first) lists every published page.
    const kb = new URL("../data/kb/resources.jsonl", import.meta.url);
    if (!existsSync(kb)) return;
    const slugs = new Set(readFileSync(kb, "utf8").split("\n").filter(Boolean).map(line => JSON.parse(line) as { slug: string; status: string }).filter(r => r.status === "published").map(r => r.slug));
    for (const s of SITUATIONS) for (const href of [...(s.briefs ?? []), ...s.resources, ...s.moments.flatMap(m => m.options.flatMap(o => o.basis?.href ? [{ href: o.basis.href }] : []))].map(x => x.href).filter(h => h.startsWith("/r/"))) expect(slugs.has(href.slice(3)), `${s.id}: ${href}`).toBe(true);
  });
  it("previews the conversation for Ask without editorial labels, future moments or unchosen responses", () => {
    for (const s of SITUATIONS) {
      const interpret = s.interpret!;
      const open = interpret.options.findIndex(o => o.open), guess = interpret.options.findIndex(o => !o.open);
      // On the interpret step, before any reading: the observation only. No moments, no coaching.
      const first = reachedContext(s, "staff", s.dsd, [], -1, null);
      expect(first).toContain(interpret.observation);
      if (s.moments[0].observation !== interpret.observation) expect(first).not.toContain(s.moments[0].observation);
      for (const o of interpret.options) expect(first).not.toContain(o.coaching);
      for (const m of s.moments) for (const o of m.options) expect(first).not.toContain(o.outcome);
      const read = reachedContext(s, "staff", s.dsd, [], -1, guess);
      expect(read).toContain(interpret.options[guess].text);
      expect(read.toLowerCase()).not.toContain(REASONING[interpret.options[guess].reasoning!].label.toLowerCase());
      for (const [i, o] of interpret.options.entries()) if (i !== guess) expect(read).not.toContain(o.text);
      expect(reachedContext(s, "staff", s.dsd, [], -1, open)).toContain(interpret.options[open].text);
      // After a choice in the first moment: the response and outcome, and nothing from other options or later moments.
      const after = reachedContext(s, "management", s.dhs, [0], 0, open);
      expect(after).toContain(s.moments[0].options[0].outcome);
      expect(after).toContain(s.moments[0].options[0].text);
      expect(after.toLowerCase()).not.toContain(REASONING[s.moments[0].options[0].reasoning!].label.toLowerCase());
      expect(after).not.toContain(s.moments[0].options[1].outcome);
      expect(after).not.toContain(s.moments[0].options[0].coaching);
      expect(after).not.toContain(s.moments[1].observation);
    }
  });
  it("keeps the practice plan personal, with the selected responses, advice and sources", () => {
    const s = SITUATIONS.find(x => x.id === "the-son-looks-to-his-mother")!;
    const plan = practicePlan({ situation: s, unit: "dsd", layer: "supervisors", workArea: "Supervisors", path: [2, 0, 0], interpret: 0, reflection: "I moved on too quickly.", nextStep: "Ask before the meeting.", origin: "https://example.test" });
    expect(plan).toContain(s.dsd);
    expect(plan).not.toContain(s.dhs);
    expect(plan).toContain("as a supervisor or team lead");
    expect(plan).toContain("Supervisors");
    expect(plan).toContain(s.interpret!.options[0].text);
    expect(plan).toContain(s.interpret!.options[0].coaching);
    expect(plan).not.toMatch(/Kind of reasoning:|My first reading:|Role:|Work area:/);
    for (const { label } of Object.values(REASONING)) expect(plan).not.toContain(label);
    expect(plan).toContain(s.moments[0].options[2].coaching);
    expect(plan).toContain(s.moments[0].options[2].outcome); expect(plan).not.toContain(s.moments[0].options[0].outcome);
    expect(plan).toContain(s.variation);
    expect(plan).toContain("Ask the person what matters to them");
    expect(plan).toContain("https://example.test/r/community-khmer--disability-and-access");
    expect(plan).toContain("I moved on too quickly."); expect(plan).toContain("Ask before the meeting.");
    expect(practicePlan({ situation: { ...s, generated: true }, layer: "staff", path: [], reflection: "", nextStep: "", origin: "" })).toContain("no one has reviewed it yet.");
    // A situation without the new fields still produces a plan.
    const { interpret, briefs, ...plain } = s; void interpret; void briefs;
    expect(practicePlan({ situation: plain, layer: "staff", path: [0], reflection: "", nextStep: "", origin: "" })).toContain(s.moments[0].question);
  });
});
