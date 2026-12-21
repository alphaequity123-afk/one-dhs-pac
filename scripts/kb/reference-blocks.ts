/**
 * Write a manifest for each block of reference material: job aids, policies, directories, the calendar, recordings.
 *   node scripts/kb/reference-blocks.ts
 * Reads data/kb/resources.jsonl and the course manifests in data/blocks. Every top-level resource that no course,
 * deck or book block holds is placed in one reference block. Tags come from the item's collection and outcome area,
 * and each item is connected to the main course on its topic, so nothing sits alone.
 */
import { fileURLToPath } from "node:url";
import { readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { LEVELS, type Manifest } from "../../lib/kb/manifest.ts";

type Row = { slug: string; kind: string; title: string; collection_id: string | null; outcome_area_id: string | null; tier: string | null; parent_slug: string | null; legacy_id: string | null };
const root = fileURLToPath(new URL("../../", import.meta.url));
const dir = root + "data/blocks/";
const rows: Row[] = readFileSync(root + "data/kb/resources.jsonl", "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l));
const existing: Manifest[] = readdirSync(dir).filter(f => f.endsWith(".json") && !f.startsWith("_") && !f.startsWith("ref-")).map(f => JSON.parse(readFileSync(dir + f, "utf8")));
const held = new Set(existing.flatMap(m => m.items.flatMap(i => [i.id, i.legacy_id ?? ""])));

// The block each kind of reference material belongs to. Order here is the display order.
const BLOCKS: Array<{ id: string; name: string; item: "job_aid" | "recording" | "reference"; match: (r: Row) => boolean; families?: string[]; topic?: string }> = [
  { id: "ref-job-aids-and-tools", name: "Job aids, checklists and tools", item: "job_aid", match: r => r.collection_id === "staff-library" && r.kind !== "external_reference" },
  { id: "ref-external-references", name: "Laws, standards and outside references", item: "reference", match: r => r.collection_id === "staff-library" },
  { id: "ref-program-foundation", name: "Program foundation: the equity policy and division goals", item: "reference", match: r => r.collection_id === "program-foundation" || r.collection_id === "equity-policy-and-framework" },
  { id: "ref-disability-services-policies", name: "Disability services policy summaries", item: "reference", match: r => r.collection_id === "disability-services-policies" },
  { id: "ref-equity-data", name: "Equity data", item: "reference", match: r => r.collection_id === "equity-data", topic: "equity-data-disparities-and-measurement" },
  { id: "ref-equity-director-toolkit", name: "Equity Director toolkit", item: "job_aid", match: r => r.collection_id === "equity-director-toolkit", families: ["executive", "managers"] },
  { id: "ref-leadership-learning", name: "Leadership learning and pathways", item: "reference", match: r => r.collection_id === "leadership-learning", families: ["executive", "managers", "supervisors"] },
  { id: "ref-self-directed-curriculum", name: "The Water We Swim In: self-directed curriculum", item: "reference", match: r => r.collection_id === "curricula-water-we-swim-in-self-directed", topic: "what-culture-is-and-your-own-cultural-identity" },
  { id: "ref-clas-lessons", name: "CLAS and intercultural lessons", item: "reference", match: r => r.collection_id === "curricula-clas-and-other-lessons" },
  { id: "ref-cultural-learning-lenses", name: "Cultural learning lenses", item: "reference", match: r => r.collection_id === "cultural-intelligence", topic: "cultural-intelligence-cq" },
  { id: "ref-recordings", name: "Audio discussions and transcripts", item: "recording", match: r => r.kind === "public_media_transcript" },
  { id: "ref-community-briefs", name: "Minnesota community briefs", item: "reference", match: r => r.collection_id === "minnesota-communities", topic: "minnesota-communities" },
  { id: "ref-cultural-calendar", name: "Cultural calendar", item: "reference", match: r => r.collection_id === "cultural-calendar", topic: "religious-and-cultural-observance" },
  { id: "ref-community-organizations", name: "Community organizations directory", item: "reference", match: r => r.collection_id === "community-organizations", topic: "community-engagement-and-designing-with-people" },
  { id: "ref-outreach-directory", name: "Counties, providers and outreach contacts", item: "reference", match: r => r.collection_id === "community-outreach", topic: "partnership-with-counties-providers-and-other-agencies" },
];
// Where a block does not fix the topic, the item's outcome area chooses it.
const AREA_TOPIC: Record<string, string> = {
  "shared-understanding": "program-purpose-the-dhs-equity-policy-and-executive-order-23-12",
  "disability-inclusion": "the-minnesota-disability-service-system",
  "intercultural": "minnesota-communities",
  "language-access": "accessible-everyday-communication",
  "team-culture": "what-an-inclusive-team-culture-is",
  "workforce": "performance-assignments-and-promotion",
  "policy-data": "equity-lens-and-equity-analysis-of-policy",
  "leading-change": "leading-equity-commitment-modeling-and-accountability",
  "partnership": "partnership-with-counties-providers-and-other-agencies",
};

// For each topic: the competency its courses most often carry, and the course to connect supporting material to.
const courses = existing.filter(m => m.kind === "courses" && m.id !== "miscellaneous").flatMap(m => m.items.map(i => ({ ...i, blockSort: m.sort })));
const anchorOf = new Map<string, { id: string; competency: string; skill: string | null }>();
for (const topic of new Set(courses.map(c => c.topic))) {
  const cs = courses.filter(c => c.topic === topic && c.competency);
  if (!cs.length) continue;
  const counts = new Map<string, number>();
  for (const c of cs) counts.set(c.competency!, (counts.get(c.competency!) ?? 0) + 1);
  const competency = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
  const best = [...cs].sort((a, b) => Number(b.priority === "starting_point") - Number(a.priority === "starting_point") || a.blockSort - b.blockSort || a.sequence - b.sequence)[0];
  anchorOf.set(topic, { id: best.id, competency, skill: cs.find(c => c.competency === competency)?.skill ?? null });
}

const top = rows.filter(r => !r.parent_slug && !held.has(r.slug) && !held.has(r.legacy_id ?? "-")).sort((a, b) => a.title.localeCompare(b.title) || a.slug.localeCompare(b.slug));
const placed = new Set<string>();
const unplaced: string[] = [];
let sort = Math.max(...existing.map(m => m.sort)) + 1;
for (const f of readdirSync(dir).filter(f => f.startsWith("ref-"))) rmSync(dir + f);
const written: Array<{ id: string; items: number }> = [];
for (const b of BLOCKS) {
  const items: Manifest["items"] = [];
  for (const r of top) {
    if (placed.has(r.slug) || !b.match(r)) continue;
    const topic = b.topic ?? AREA_TOPIC[r.outcome_area_id ?? ""];
    const anchor = topic ? anchorOf.get(topic) : undefined;
    if (!anchor) { unplaced.push(r.slug); continue; }
    placed.add(r.slug);
    items.push({
      id: r.slug, kind: b.item, title: r.title.slice(0, 300),
      level: (LEVELS as readonly string[]).includes(r.tier ?? "") ? r.tier as Manifest["items"][number]["level"] : "reference",
      topic, competency: anchor.competency, skill: anchor.skill, priority: "reference", alignment: "reference", sequence: items.length + 1,
      all_job_families: !b.families, job_families: b.families ?? [],
      links: [{ to: anchor.id, kind: "supports", note: "Reference material for this topic." }],
    });
  }
  if (!items.length) continue;
  const manifest: Manifest = { id: b.id, name: b.name, kind: "reference", version: 1, owner: "Program owner", review_date: null, sort: sort++, items };
  writeFileSync(dir + b.id + ".json", JSON.stringify(manifest, null, 1));
  written.push({ id: b.id, items: items.length });
}
for (const r of top) if (!placed.has(r.slug) && !unplaced.includes(r.slug)) unplaced.push(r.slug);
console.log(JSON.stringify({ blocks: written, items: placed.size, in_no_block: unplaced.slice(0, 30), in_no_block_count: unplaced.length }, null, 1));
if (unplaced.length) process.exit(1);
