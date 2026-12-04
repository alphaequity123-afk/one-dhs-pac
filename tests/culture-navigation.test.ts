import { describe, expect, it } from "vitest";
import { LAYERS, SITUATIONS, parseLayer, reachedContext } from "../lib/culture-navigation";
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
    }
  });
  it("defaults unrecognized role input without granting authority", () => { expect(parseLayer("admin")).toBe("staff"); });
});
