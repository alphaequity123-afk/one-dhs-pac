import type { ImportResource } from "../../scripts/kb/build-import.ts";
import { MODULES, moduleHref } from "../leadership/development/modules.ts";
import { moduleText } from "../leadership/development/graph.ts";
import { STAGES, PROGRAM_TITLE } from "../leadership/development/framework.ts";

export const developmentSlug = (id: string) => `leadership-development-${id}`;
export function developmentResourceHref(slug: string) {
  if (slug === "intercultural-tone-policing") return "/learn/leadership/development/tone-policing";
  const module = MODULES.find(m => developmentSlug(m.id) === slug);
  return module ? moduleHref(module.id) : undefined;
}
export function developmentResources(): ImportResource[] {
  return [...MODULES.map((m, i) => ({
    slug: developmentSlug(m.id), legacy_id: `leadership:development:${m.id}`, legacy_href: moduleHref(m.id),
    kind: "course", title: m.title, summary: m.objective, body: moduleText(m),
    collection_id: "inclusive-leadership-practice", collection_title: PROGRAM_TITLE,
    parent_slug: null, position: i + 1,
    tier: STAGES.findIndex(s => s.id === m.stage) < 2 ? "foundational" : STAGES.findIndex(s => s.id === m.stage) < 4 ? "intermediate" : "advanced",
    outcome_area_id: "team-culture", audience: ["All staff", "Supervisors", "Managers", "Executives"],
    source_url: null, source_name: null, status: "published" as const,
    links: MODULES[i + 1] ? [{ to_slug: developmentSlug(MODULES[i + 1].id), kind: "next_step" }] : [],
  })), {
    slug: "intercultural-tone-policing", legacy_id: "leadership:development:tone-policing", legacy_href: "/learn/leadership/development/tone-policing", kind: "course",
    title: "Tone policing and whose concerns are heard", summary: "Explore how a focus on delivery can keep a concern from being heard, and practice a response that moves the issue forward.",
    body: "Tone policing happens when attention to how a concern is expressed dismisses or postpones the concern itself. Consider how race, gender, disability, language, power and familiarity may affect interpretation. A specific threat or unsafe conduct calls for an appropriate response; strong emotion or disagreement alone does not establish intent.\n\nIn a fictional service case, two people raise a similar delay. A leader follows up with one person but tells a Black community member to calm down before discussing the concern. Ask what was heard, what assumptions shaped the response, and what follow-up would address the actual problem.\n\nIf your concern is dismissed, you might bring the discussion back to the issue, document what happened, or seek support from a trusted colleague, equity professional, supervisor or appropriate process. You choose what feels useful and safe; the responsibility to address the concern should not rest on you alone.\n\nLeaders can compare how concerns are received, whose concerns are described as difficult, what follow-up occurs, and whether judgments affect decisions or opportunities. Listen when someone identifies tone policing, agree on a next step and revisit the response.\n\nResearch: Race and reactions to women's expressions of anger at work, https://pubmed.ncbi.nlm.nih.gov/33793257/ ; race, gender and anger perception, https://pubmed.ncbi.nlm.nih.gov/40666206/ ; African American men's experiences of communication across groups, https://www.tandfonline.com/doi/abs/10.1080/01463379409369935. Research can inform questions without predicting how an individual communicates.",
    collection_id: "inclusive-leadership-practice", collection_title: PROGRAM_TITLE, parent_slug: null, position: 25, tier: "intermediate", outcome_area_id: "intercultural", audience: ["All staff", "Supervisors", "Managers", "Executives"], source_url: null, source_name: null, status: "published" as const,
    links: [{to_slug: developmentSlug("feedback-across-difference"),kind:"related"}],
  }];
}
