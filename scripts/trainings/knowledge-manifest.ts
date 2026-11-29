/** Reconcile the assembled training versions with the graph and workforce manifests. */
import { readFileSync, writeFileSync } from "node:fs";
import { TRAININGS } from "../../lib/trainings/catalog.generated.ts";
import { trainingSlug } from "../../lib/kb/training-resources.ts";
const root = new URL("../../", import.meta.url);
const read = (path: string) => JSON.parse(readFileSync(new URL(path, root), "utf8"));
const save = (path: string, value: unknown) => writeFileSync(new URL(path, root), JSON.stringify(value, null, path.startsWith("data/workforce/") ? undefined : 2) + "\n");
const tags = read("data/workforce/tags.json"), areas = read("data/workforce/areas.json");
/** How each training is filed: its workforce competencies (primary first), its block competency, topic and skill. */
const FILING: Record<string, { competencies: string[]; competency: string; topic: string; skill: string }> = {
  "cultural-humility": { competencies: ["inclusion-humility", "leading-self"], competency: "leading-self", topic: "cultural-humility-and-curiosity", skill: "cultural humility" },
  "psychological-safety": { competencies: ["leading-others", "inclusion-humility"], competency: "leading-others", topic: "trust-and-psychological-safety", skill: "trust" },
  "assertive-communication": { competencies: ["leading-self", "leading-others"], competency: "leading-self", topic: "everyday-team-communication", skill: "assertive communication" },
};
const items = TRAININGS.flatMap(t => t.simulations.map(sim => {
  const id = trainingSlug(t.id, sim.version), all = sim.version === "all-staff";
  const filing = FILING[t.id];
  if (!filing) throw new Error(`No filing for training ${t.id}: add it to FILING in scripts/trainings/knowledge-manifest.ts`);
  tags.items[id] = { competencies: filing.competencies, written_for: all ? [] : [sim.version] };
  areas.items[id] = [];
  return { id, legacy_id: `training:${t.id}:${sim.version}`, kind: "course", title: `${t.title}: ${sim.version}`, level: sim.level,
    topic: filing.topic,
    competency: filing.competency, skill: filing.skill,
    priority: "important", alignment: "aligns", all_job_families: all, job_families: all ? [] : [sim.version],
    links: all ? t.simulations.filter(s => s.version !== "all-staff").map(s => ({ to: trainingSlug(t.id, s.version), kind: "related" }))
      : [{ to: trainingSlug(t.id, "all-staff"), kind: "role_variant_of" }],
  };
})).map((item, index) => ({ ...item, sequence: index + 1 }));
save("data/blocks/interactive-training.json", { id: "interactive-training", name: "Interactive workplace training", kind: "courses", version: 1, owner: null, review_date: null, sort: 76, items });
save("data/workforce/tags.json", tags);
save("data/workforce/areas.json", areas);
console.log(`Mapped ${items.length} interactive training versions.`);
