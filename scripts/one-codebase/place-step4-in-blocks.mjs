/**
 * One-codebase step 4 put 55 courses (data/kb/source/added-pack-courses.json.gz) and 8 policy summaries
 * (lib/kb/added-policies.ts) into the catalog. The pre-deploy step (scripts/deploy-prepare.ts → kb:blocks) requires
 * every top-level resource to sit in a block with a topic, level, competency, job families and a connection. This
 * writes data/blocks/added-pack-courses.json and adds the 8 policies to data/blocks/ref-disability-services-policies.json,
 * in the form the other policy summaries already have, and gives each of the 63 its workforce tags and area review
 * (data/workforce/tags.json and areas.json), which the same step checks next. Run after `npm run kb:build`:
 *   node scripts/one-codebase/place-step4-in-blocks.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";
const root = new URL("../../", import.meta.url);
const read = path => JSON.parse(readFileSync(new URL(path, root), "utf8"));
const records = readFileSync(new URL("data/kb/resources.jsonl", root), "utf8").split("\n").filter(Boolean).map(line => JSON.parse(line));

// Each series: where it sits in the taxonomy, and an existing course on the same topic it connects to.
const SERIES = [
  { prefix: "ls-", workforce: ["leading-others", "inclusion-humility"], topic: "leading-equity-commitment-modeling-and-accountability", competency: "leading-others", level: "intermediate", skill: "leadership styles and equity", related: "di-leadership-case-for-inclusion" },
  { prefix: "cn-", workforce: ["disability-inclusion", "inclusion-humility"], topic: "culture-and-disability-together", competency: "leading-with-deai", level: "intermediate", skill: "cultural navigation", related: "dc-i51-cross-cultural-views-of-disability" },
  { prefix: "cw-", workforce: ["leading-self"], topic: "wellbeing-and-sustainable-workloads", competency: "leading-self", level: "foundational", skill: "sustainable work and well-being", related: "dc-l92-preventing-burnout-and-moral-distress" },
  { prefix: "bf-", workforce: ["leading-self", "leading-others"], topic: "everyday-team-communication", competency: "leading-self", level: "foundational", skill: "working through conflict", related: "assertive-communication" },
  { prefix: "cpn-", workforce: ["inclusion-humility", "leading-organization"], topic: "what-an-inclusive-team-culture-is", competency: "leading-with-deai", level: "intermediate", skill: "organizational culture and belonging", related: "ipe-31-inclusive-workforce-culture" },
  { prefix: "gc-", workforce: ["equity-analysis"], topic: "equity-lens-and-equity-analysis-of-policy", competency: "job-knowledge", level: "intermediate", skill: "applying policy and law", related: "ipe-12-policy-writing-equity-lens" },
  { prefix: "wsc-", workforce: ["inclusion-humility"], topic: "program-purpose-the-dhs-equity-policy-and-executive-order-23-12", competency: "leading-with-deai", level: "foundational", skill: "the program's framework", related: "dc-s1-deia-at-dsd-what-it-means-and-why-it-matters" },
];
const blocked = new Set();
for (const file of ["staff-01", "concepts-foundational"]) for (const item of read(`data/blocks/${file}.json`).items) blocked.add(item.id);
const courses = records.filter(r => r.kind === "course" && r.legacy_id.startsWith("added-pack:") && !blocked.has(r.slug)).sort((a, b) => a.slug.localeCompare(b.slug));
const items = [];
for (const series of SERIES) {
  const mine = courses.filter(c => c.slug.startsWith(series.prefix));
  mine.forEach((course, i) => items.push({
    id: course.slug, legacy_id: course.legacy_id, kind: "course", title: course.title, level: course.tier ?? series.level, topic: series.topic, competency: series.competency,
    skill: series.skill, priority: "enrichment", alignment: "aligns", sequence: items.length + 1, all_job_families: true, job_families: [],
    links: i + 1 < mine.length ? [{ to: mine[i + 1].slug, kind: "next_step", note: "Next in this series." }] : [{ to: series.related, kind: "related", note: "Related course on the same topic." }],
  }));
}
if (items.length !== courses.length) throw new Error(`${courses.length - items.length} added courses have no series`);
writeFileSync(new URL("data/blocks/added-pack-courses.json", root), JSON.stringify({ id: "added-pack-courses", name: "Courses the original application published after the export",
  kind: "courses", version: 1, owner: "Program owner", review_date: null, sort: 75, items }, null, 1) + "\n");

const policiesPath = "data/blocks/ref-disability-services-policies.json";
const policies = read(policiesPath);
const template = policies.items[0];
const have = new Set(policies.items.map(item => item.id));
let sequence = Math.max(...policies.items.map(item => item.sequence));
for (const r of records.filter(r => r.legacy_id.startsWith("community-outreach-policy:") && !have.has(r.slug))) {
  policies.items.push({ ...template, id: r.slug, legacy_id: r.legacy_id, title: r.title, sequence: ++sequence });
}
writeFileSync(new URL(policiesPath, root), JSON.stringify(policies, null, 1) + "\n");
// Workforce tags and area review: competencies by series (the policy summaries carry disability inclusion, as the
// other 274 do); courses apply across the agency, policy summaries to the Disability Services Division.
const tagsPath = "data/workforce/tags.json", areasPath = "data/workforce/areas.json";
const tags = read(tagsPath), areas = read(areasPath);
for (const item of items) {
  const series = SERIES.find(s => item.id.startsWith(s.prefix));
  tags.items[item.id] ??= { competencies: series.workforce, written_for: [] };
  areas.items[item.id] ??= [];
}
for (const item of policies.items) {
  tags.items[item.id] ??= { competencies: ["disability-inclusion"], written_for: [] };
  areas.items[item.id] ??= ["dsd"];
}
writeFileSync(new URL(tagsPath, root), JSON.stringify(tags) + "\n");
writeFileSync(new URL(areasPath, root), JSON.stringify(areas) + "\n");
console.log(JSON.stringify({ courses: items.length, policies: policies.items.length }));
