import { describe, expect, it } from "vitest";
import { TRAININGS } from "../lib/trainings/catalog.generated";
import { trainingResources, trainingResourceHref, trainingSlug } from "../lib/kb/training-resources";
import { transcript } from "../lib/trainings/media";
import tags from "../data/workforce/tags.json";

describe("interactive training knowledge integration", () => {
  const rows = trainingResources(TRAININGS);
  it("indexes every version without mixing scenarios or changing the transcript", () => {
    expect(rows).toHaveLength(TRAININGS.reduce((n, t) => n + t.simulations.length, 0));
    for (const t of TRAININGS) for (const sim of t.simulations) {
      const row = rows.find(r => r.slug === trainingSlug(t.id, sim.version))!;
      expect(row.body.endsWith(transcript(t, sim.version))).toBe(true);
      expect(row.body).toContain(sim.learner_role);
      expect(row.links).toEqual(expect.arrayContaining(t.sources.map(s => ({ to_slug: s.slug, kind: "cites" }))));
      expect(trainingResourceHref(row.legacy_id, TRAININGS)).toBe(row.legacy_href);
    }
  });
  it("assigns role-specific versions to their intended family", () => {
    for (const t of TRAININGS) for (const sim of t.simulations) {
      const tag = (tags.items as Record<string, { written_for: string[] }>)[trainingSlug(t.id, sim.version)];
      expect(tag.written_for).toEqual(sim.version === "all-staff" ? [] : [sim.version]);
    }
  });
  it("rejects unknown resource targets", () => {
    expect(trainingResourceHref("training:unknown:executive", TRAININGS)).toBeNull();
    expect(trainingResourceHref("training:cultural-humility:unknown", TRAININGS)).toBeNull();
    expect(trainingResourceHref(null, TRAININGS)).toBeNull();
  });
});
