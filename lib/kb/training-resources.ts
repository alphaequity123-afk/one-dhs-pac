import type { ImportResource } from "../../scripts/kb/build-import.ts";
import type { Training } from "../trainings/schema.ts";
import { transcript } from "../trainings/media.ts";
import { JOB_FAMILIES } from "../workforce/matrix.ts";

export const trainingSlug = (id: string, version: string) => `training-${id}-${version}`;

/** Each role version has its own searchable text and family mapping. Keep the script intact. */
export function trainingResources(trainings: Training[]): ImportResource[] {
  return trainings.flatMap(t => t.simulations.map(sim => {
    const family = JOB_FAMILIES.find(f => f.id === sim.version);
    if (sim.version !== "all-staff" && !family) throw new Error(`Unknown training family: ${sim.version}`);
    const audience = family?.title ?? "All staff";
    return {
      slug: trainingSlug(t.id, sim.version), legacy_id: `training:${t.id}:${sim.version}`,
      legacy_href: `/trainings/${t.id}?version=${sim.version}`, kind: "course",
      title: `${t.title}: ${audience}`, summary: t.subtitle,
      body: `Interactive workplace training. Version: ${audience}.\n\n${transcript(t, sim.version)}`,
      collection_id: "interactive-training", collection_title: "Interactive workplace training",
      parent_slug: null, position: 0, tier: sim.level, outcome_area_id: t.id === "cultural-humility" ? "intercultural" : "team-culture",
      audience: [audience], source_url: null, source_name: null, status: "published" as const,
      links: [
        ...t.sources.map(s => ({ to_slug: s.slug, kind: "cites" })),
        ...(family ? [{ to_slug: trainingSlug(t.id, "all-staff"), kind: "role_variant_of" }] : []),
      ],
    };
  }));
}

/** Resolve only known generated records, never an arbitrary legacy URL. */
export function trainingResourceHref(legacyId: string | null, trainings: Training[]): string | null {
  if (!legacyId?.startsWith("training:")) return null;
  const [, id, version] = legacyId.split(":");
  return trainings.find(t => t.id === id)?.simulations.some(s => s.version === version)
    ? `/trainings/${id}?version=${version}` : null;
}
