import type { ImportResource } from "../../scripts/kb/build-import.ts";
import { MODULES, moduleHref } from "../leadership/development/modules.ts";
import { moduleText } from "../leadership/development/graph.ts";
import { STAGES, PROGRAM_TITLE } from "../leadership/development/framework.ts";

export const developmentSlug = (id: string) => `leadership-development-${id}`;
export function developmentResourceHref(slug: string) {
  const module = MODULES.find(m => developmentSlug(m.id) === slug);
  return module ? moduleHref(module.id) : undefined;
}
export function developmentResources(): ImportResource[] {
  return MODULES.map((m, i) => ({
    slug: developmentSlug(m.id), legacy_id: `leadership:development:${m.id}`, legacy_href: moduleHref(m.id),
    kind: "course", title: m.title, summary: m.objective, body: moduleText(m),
    collection_id: "inclusive-leadership-practice", collection_title: PROGRAM_TITLE,
    parent_slug: null, position: i + 1,
    tier: STAGES.findIndex(s => s.id === m.stage) < 2 ? "foundational" : STAGES.findIndex(s => s.id === m.stage) < 4 ? "intermediate" : "advanced",
    outcome_area_id: "team-culture", audience: ["All staff", "Supervisors", "Managers", "Executives"],
    source_url: null, source_name: null, status: "published" as const,
    links: MODULES[i + 1] ? [{ to_slug: developmentSlug(MODULES[i + 1].id), kind: "next_step" }] : [],
  }));
}
