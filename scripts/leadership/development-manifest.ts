import { LESSONS as RACISM_LESSONS } from "../../lib/racism/lessons.ts";
/** Refresh searchable curriculum metadata from the same authored modules used by the pages. */
import { readFileSync, writeFileSync } from "node:fs";
import { MODULES } from "../../lib/leadership/development/modules.ts";
import { STAGES, PROGRAM_TITLE } from "../../lib/leadership/development/framework.ts";
import { developmentSlug } from "../../lib/kb/development-resources.ts";
const root = new URL("../../", import.meta.url);
const taxonomy = JSON.parse(readFileSync(new URL("data/blocks/_taxonomy.json", root), "utf8"));
const catalogCompetencies = new Set(taxonomy.competencies.map((c: {id:string}) => c.id));
const topics = ["intercultural-development-the-continuum-from-denial-to-adaptation", "inclusive-meetings-and-shared-decisions", "performance-assignments-and-promotion", "designing-programs-services-and-training", "leading-equity-commitment-modeling-and-accountability", "equity-data-disparities-and-measurement"];
const items = MODULES.map((m, i) => {
  const stage = STAGES.findIndex(s => s.id === m.stage);
  return { id: developmentSlug(m.id), legacy_id: `leadership:development:${m.id}`, kind: "course",
    title: m.title, level: stage < 2 ? "foundational" : stage < 4 ? "intermediate" : "advanced",
    topic: topics[stage], competency: m.competencies.find(c => catalogCompetencies.has(c)) ?? "leading-organization", skill: m.objective,
    priority: i === 0 ? "starting_point" : "important", alignment: "aligns", sequence: i + 1,
    all_job_families: true, job_families: [],
    links: [ ...(MODULES[i + 1] ? [{ to: developmentSlug(MODULES[i + 1].id), kind: "next_step", note: `Build on ${m.tool.title.toLowerCase()} in the next practice.` }] : []),
      ...(i > 0 ? [{ to: developmentSlug(MODULES[0].id), kind: "supports", note: "Return to the decision, authority and affected people that ground the sequence." }] : []) ],
  };
});
items.push({ id: "intercultural-tone-policing", legacy_id: "leadership:development:tone-policing", kind: "course", title: "Tone policing and whose concerns are heard", level: "intermediate", topic: "intercultural-communication", competency: "leading-others", skill: "Hear a concern and respond to its substance", priority: "important", alignment: "aligns", sequence: 25, all_job_families: true, job_families: [], links: [{to: developmentSlug("feedback-across-difference"), kind: "related", note: "Practice responding to concerns across differences."}] });
items.push({ id: "community-intersectionality-disability", legacy_id: "leadership:development:community-intersectionality", kind: "course", title: "Intersectionality, community and disability", level: "intermediate", topic: "intersectionality", competency: "leading-outside", skill: "Understand the whole person and improve service access", priority: "important", alignment: "aligns", sequence: 26, all_job_families: true, job_families: [], links: [{to: "community-somali", kind: "related", note: "Explore community history, perspectives and disability access."},{to: "div-f09-intersectionality", kind: "related", note: "Explore intersectionality in everyday decisions."}] });
items.push({ id: "dsd-organizational-culture-practice", legacy_id: "leadership:development:organizational-culture-dsd", kind: "course", title: "What do our workplace norms make possible?", level: "advanced", topic: "leading-equity-commitment-modeling-and-accountability", competency: "leading-organization", skill: "Examine workplace norms and their effects on decisions", priority: "important", alignment: "aligns", sequence: 27, all_job_families: true, job_families: [], links: [{to: "div-a11-white-supremacy-culture", kind: "related", note: "Explore the original course and job aid."}] });
for (const [i,m] of RACISM_LESSONS.entries()) items.push({ id:`dsd-racism-${m.id}`, legacy_id:`leadership:racism-dsd:${m.id}`, kind:"course", title:m.title, level:m.stage === "Foundations" ? "foundational" : m.stage === "Applied practice" ? "intermediate" : "advanced", topic:"equity-equality-and-core-terms", competency:"leading-organization", skill:m.goal, priority:"important", alignment:"aligns", sequence:28+i, all_job_families:true, job_families:[], links:RACISM_LESSONS[i+1] ? [{to:`dsd-racism-${RACISM_LESSONS[i+1].id}`,kind:"next_step",note:"Continue the learning sequence."}] : [] });
writeFileSync(new URL("data/blocks/inclusive-leadership-practice.json", root), JSON.stringify({ id: "inclusive-leadership-practice", name: PROGRAM_TITLE, kind: "courses", version: 1, owner: null, review_date: null, sort: 77, items }, null, 2) + "\n");
const tagsFile = new URL("data/workforce/tags.json", root);
const tags = JSON.parse(readFileSync(tagsFile, "utf8"));
// The catalog supports three primary competencies; the complete crosswalk remains in the curriculum graph.
for (const m of MODULES) tags.items[developmentSlug(m.id)] = { competencies: m.competencies.slice(0, 3), written_for: ["supervisors", "managers", "executive"] };
tags.items["intercultural-tone-policing"] = { competencies: ["leading-others", "inclusion-humility"], written_for: [] };
for (const m of RACISM_LESSONS) tags.items[`dsd-racism-${m.id}`] = { competencies:["leading-organization","equity-analysis"], written_for:[] };
tags.items["dsd-organizational-culture-practice"] = { competencies: ["leading-organization", "equity-analysis"], written_for: [] };
tags.items["community-intersectionality-disability"] = { competencies: ["leading-outside", "disability-inclusion", "equity-analysis"], written_for: [] };
writeFileSync(tagsFile, JSON.stringify(tags) + "\n");
const areasFile = new URL("data/workforce/areas.json", root);
const areas = JSON.parse(readFileSync(areasFile, "utf8"));
for (const m of MODULES) areas.items[developmentSlug(m.id)] = [];
areas.items["intercultural-tone-policing"] = [];
for (const m of RACISM_LESSONS) areas.items[`dsd-racism-${m.id}`] = [];
areas.items["dsd-organizational-culture-practice"] = [];
areas.items["community-intersectionality-disability"] = [];
writeFileSync(areasFile, JSON.stringify(areas) + "\n");
console.log(`Prepared ${items.length} leadership development resources and workforce mappings.`);
