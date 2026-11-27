import { projectPracticeBody } from "./project-practice-body";
import practice from "./project-practice.json";
import type { ResourceRow } from "../kb/resources";
import { repairSourceLinks, repairedSourceUrl } from "../kb/external-link-repairs";

export const projectPracticeSlug = (id: string) => `workplace-project-${id}`;
const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
export function projectPracticeAskHref(tool: typeof practice.tools[number], prompt: string) {
  return `/ask?${new URLSearchParams({ resource: projectPracticeSlug(tool.id), draft: `${prompt} Use the program practice tool "${tool.title}" and this practice scenario (an illustrative example created for learning): ${tool.scenario} Distinguish verified requirements, suggested practice and what remains unknown. Do not infer a person's identity or authority.` })}`;
}

export function projectPracticeResource(slug: string): ResourceRow | undefined {
  const index = practice.tools.findIndex(tool => projectPracticeSlug(tool.id) === slug);
  if (index < 0) return;
  const tool = practice.tools[index];
  const body = repairSourceLinks(projectPracticeBody(tool));
  return { id: `00000000-d5d3-4000-8000-${String(index + 1).padStart(12, "0")}`, slug,
    kind: "job_aid", title: tool.title, summary: tool.purpose, body,
    collection_id: null, collection_title: "One DSD Workplace", parent_id: null, parent_slug: null, parent_title: null,
    tier: null, outcome_area_id: null, outcome_title: null, audience: ["all-staff"],
    source_url: null, source_name: "Original program practice informed by the listed sources", status: "published",
    updated_at: new Date("2026-11-26T12:00:00Z"), legacy_id: null,
    legacy_href: `/one-dsd/workplace/project-practice#${tool.id}`, origin_unit: "dsd" };
}

/** Exact named practice requests stay fast and citable; broad questions use normal retrieval. */
export function projectPracticeEvidence(question: string) {
  const text = ` ${normalize(question)} `;
  return practice.tools.flatMap((tool, index) => {
    if (!text.includes(` ${normalize(tool.title)} `)) return [];
    const resource = projectPracticeResource(projectPracticeSlug(tool.id))!;
    return [{ passageId: -(5301 + index), resourceId: resource.id, slug: resource.slug, title: resource.title,
      kind: resource.kind, tier: null, collection: "One DSD Workplace", parentTitle: null, sourceUrl: null,
      heading: `Original program practice · ${tool.topic_ids.join(", ")}`, content: resource.body,
      score: 1, keywordRank: 1, semanticRank: null }];
  });
}

export function projectPracticeSources(tool: typeof practice.tools[number]) {
  return tool.sources.map(source => ({ title: source.title, href: repairedSourceUrl(source.url) ?? undefined, note: source.note }));
}
