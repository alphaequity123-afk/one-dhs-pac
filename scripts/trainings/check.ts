/**
 * Check training files.
 *   node scripts/trainings/check.ts data/trainings/cultural-humility.json
 *   node scripts/trainings/check.ts --simulation data/trainings/drafts/cultural-humility.sim-supervisors.json
 * Exits 1 with a list of problems; prints "ok" otherwise.
 */
import { readFileSync } from "node:fs";
import { SimulationSchema, TrainingSchema, trainingProblems, type Training } from "../../lib/trainings/schema.ts";
import { wordingProblems } from "../../lib/trainings/wording.ts";

const args = process.argv.slice(2);
const simOnly = args.includes("--simulation");
const files = args.filter(a => !a.startsWith("--"));
let failed = false;

function walk(value: unknown, path: string, out: string[]) {
  if (typeof value === "string") out.push(...wordingProblems(value, path));
  else if (Array.isArray(value)) value.forEach((v, i) => walk(v, `${path}[${i}]`, out));
  else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) if (!["id", "slug", "url", "next", "start", "version", "sources"].includes(k)) walk(v, path ? `${path}.${k}` : k, out);
}

for (const file of files) {
  const raw = JSON.parse(readFileSync(file, "utf8"));
  const problems: string[] = [];
  if (simOnly) {
    const parsed = SimulationSchema.safeParse(raw);
    if (!parsed.success) problems.push(...parsed.error.issues.slice(0, 20).map(i => `${i.path.join(".")}: ${i.message}`));
    else problems.push(...trainingProblems({ simulations: [parsed.data, { ...parsed.data, version: "all-staff" }] } as unknown as Training).filter(p => !p.includes("appears twice")));
  } else {
    const parsed = TrainingSchema.safeParse(raw);
    if (!parsed.success) problems.push(...parsed.error.issues.slice(0, 20).map(i => `${i.path.join(".")}: ${i.message}`));
    else problems.push(...trainingProblems(parsed.data));
  }
  walk(raw, "", problems);
  if (problems.length) { failed = true; console.log(`${file}: ${problems.length} problems\n  ${problems.slice(0, 40).join("\n  ")}`); }
  else console.log(`${file}: ok`);
}
process.exit(failed ? 1 : 0);
