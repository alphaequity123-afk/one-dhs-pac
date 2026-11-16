/**
 * Put a training together: the core file plus every job-family simulation draft that passes, into one checked file.
 *   node scripts/trainings/assemble.ts cultural-humility
 * Reads data/trainings/<id>.json and data/trainings/drafts/<id>.sim-*.json; writes data/trainings/built/<id>.json.
 * Also writes the generated captions, transcripts and decision maps to data/trainings/built/<id>/.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { SimulationSchema, TrainingSchema, trainingProblems } from "../../lib/trainings/schema.ts";
import { wordingProblems } from "../../lib/trainings/wording.ts";
import { decisionMap, toVtt, transcript } from "../../lib/trainings/media.ts";

const id = process.argv[2];
if (!id) throw new Error("usage: assemble.ts <training-id>");
const root = fileURLToPath(new URL("../../data/trainings/", import.meta.url));
const core = TrainingSchema.parse(JSON.parse(readFileSync(`${root}${id}.json`, "utf8")));
const drafts = existsSync(`${root}drafts`) ? readdirSync(`${root}drafts`).filter(f => f.startsWith(`${id}.sim-`) && f.endsWith(".json")).sort() : [];
const skipped: string[] = [];
for (const file of drafts) {
  const parsed = SimulationSchema.safeParse(JSON.parse(readFileSync(`${root}drafts/${file}`, "utf8")));
  if (!parsed.success) { skipped.push(`${file}: does not match the format`); continue; }
  const words: string[] = [];
  JSON.stringify(parsed.data, (key, value) => { if (typeof value === "string" && !["id", "next", "start", "version"].includes(key)) words.push(...wordingProblems(value, file)); return value; });
  if (words.length) { skipped.push(`${file}: ${words[0]}`); continue; }
  core.simulations = core.simulations.filter(s => s.version !== parsed.data.version).concat(parsed.data);
}
const problems = trainingProblems(core);
if (problems.length) throw new Error(`assembled training has problems:\n  ${problems.join("\n  ")}`);
mkdirSync(`${root}built/${id}`, { recursive: true });
writeFileSync(`${root}built/${id}.json`, JSON.stringify(core, null, 1) + "\n");
for (const seg of core.segments) writeFileSync(`${root}built/${id}/${seg.id}.vtt`, toVtt(seg.scenes) + "\n");
for (const sim of core.simulations) {
  writeFileSync(`${root}built/${id}/transcript-${sim.version}.txt`, transcript(core, sim.version) + "\n");
  writeFileSync(`${root}built/${id}/decision-map-${sim.version}.mmd`, decisionMap(sim) + "\n");
}
// The app reads built trainings through one generated module, so they are bundled with the server.
const built = readdirSync(`${root}built`).filter(f => f.endsWith(".json")).sort();
writeFileSync(fileURLToPath(new URL("../../lib/trainings/catalog.generated.ts", import.meta.url)), [
  "// Written by scripts/trainings/assemble.ts. Do not edit.",
  'import type { Training } from "./schema.ts";',
  ...built.map((f, i) => `import t${i} from "../../data/trainings/built/${f}" with { type: "json" };`),
  `export const TRAININGS: Training[] = [${built.map((_, i) => `t${i} as unknown as Training`).join(", ")}];`, "",
].join("\n"));
const narrationWords = core.segments.flatMap(s => s.scenes).reduce((n, s) => n + s.narration.split(/\s+/).length, 0);
console.log(JSON.stringify({ id, versions: core.simulations.map(s => s.version), skipped, narration_words: narrationWords, segments: core.segments.length }, null, 1));
