import { LESSONS as RACISM_LESSONS, lessonHref as racismHref, lessonContext as racismText } from "../racism/lessons.ts";
import type { ImportResource } from "../../scripts/kb/build-import.ts";
import { MODULES, moduleHref } from "../leadership/development/modules.ts";
import { moduleText } from "../leadership/development/graph.ts";
import { STAGES, PROGRAM_TITLE } from "../leadership/development/framework.ts";

export const developmentSlug = (id: string) => `leadership-development-${id}`;
export function developmentResourceHref(slug: string) {
  if (slug === "intercultural-tone-policing") return "/learn/leadership/development/tone-policing";
  if (slug === "community-intersectionality-disability") return "/learn/leadership/development/community-intersectionality";
  if (slug === "dsd-organizational-culture-practice") return "/learn/leadership/development/organizational-culture-dsd";
  if (slug.startsWith("dsd-racism-")) { const lesson = RACISM_LESSONS.find(m => `dsd-racism-${m.id}` === slug); if (lesson) return racismHref(lesson.id); }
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
  }, {
    slug: "community-intersectionality-disability", legacy_id: "leadership:development:community-intersectionality", legacy_href: "/learn/leadership/development/community-intersectionality", kind: "course", title: "Intersectionality, community and disability",
    summary: "Explore how community, disability, culture and service rules meet in a person's life and a service decision.",
    body: "Intersectionality asks how systems of power and exclusion interact. The concept grew from Black feminist scholarship, including Kimberlé Crenshaw's work on racism and sexism. It is more than a list of identities. In disability services, consider how language access, disability access, racial bias, family responsibilities, financial conditions and program rules interact for a particular person. People also bring knowledge, relationships, aspirations and choices.\n\nIn a fictional case, a Somali Minnesotan adult with a disability wants to discuss employment and decide who joins a service planning meeting. The team has arranged an interpreter and invited a family member, but focuses on a familiar daytime program. Ask what the person wants, how they prefer to communicate and whom they want involved. Examine whether employment information, meeting scheduling and available supports make their choices possible.\n\nThe Somali brief's disability and access section offers questions about language, family involvement and how people describe their needs; it also describes limits in the research it reviewed. Use community information to prepare questions, not to determine an individual's preferences. Staff can check participation and follow up; leaders can involve people affected in changing service conditions and reviewing the result.\n\nSources: https://pmc.ncbi.nlm.nih.gov/articles/PMC9951269/ ; https://pubmed.ncbi.nlm.nih.gov/39367423/ . The caregiving study interviewed ten Somali American caregivers and consulted a community informant; their experiences do not describe every family.",
    collection_id: "inclusive-leadership-practice", collection_title: PROGRAM_TITLE, parent_slug: null, position: 26, tier: "intermediate", outcome_area_id: "intercultural", audience: ["All staff", "Supervisors", "Managers", "Executives"], source_url: null, source_name: null, status: "published" as const,
    links: [{to_slug:"community-somali",kind:"related"},{to_slug:"div-f09-intersectionality",kind:"related"}],
  }, {
    slug: "dsd-organizational-culture-practice", legacy_id: "leadership:development:organizational-culture-dsd", legacy_href: "/learn/leadership/development/organizational-culture-dsd", kind: "course",
    title: "What do our workplace norms make possible?", summary: "Examine workplace decisions using Tema Okun's framework, competing perspectives and evidence from DSD practice.",
    body: "Tema Okun's white supremacy culture framework names organizational patterns that can shape power and participation. It grew from organizing and reflection; it is a starting point for inquiry, not proof of why a decision happened. Her later work clarifies that the framework is not a rejection of good writing or high standards. Organizers Sendolo Diaminah, Sean Thomas-Breitfeld, Rinku Sen and Lori Villarosa critique uses that discourage deadlines, measurement or disagreement. Consider their arguments alongside Okun's own explanation.\n\nA DSD guidance team faces a deadline and an access concern. Ask what is fixed, what can be tested, whose knowledge is missing, what immediate access option is available, and who has authority and resources for a lasting fix. Other cases explore evidence, disability service choices, a colleague's concern about a visible assignment, and whether referral counts reveal successful connections. Examine alternatives and speak with people affected. Staff can raise a concern and seek support; leaders can ensure meaningful influence, resources and follow-through.\n\nSources: https://www.whitesupremacyculture.info/characteristics.html ; https://forgeorganizing.org/article/how-not-dismantle-white-supremacy/ ; https://pubmed.ncbi.nlm.nih.gov/32041595/ . Research on speaking up can inform practice but does not independently validate every characteristic in the framework.",
    collection_id: "inclusive-leadership-practice", collection_title: PROGRAM_TITLE, parent_slug: null, position: 27, tier: "advanced", outcome_area_id: "team-culture", audience: ["All staff", "Supervisors", "Managers", "Executives"], source_url: null, source_name: null, status: "published" as const,
    links: [{to_slug:"div-a11-white-supremacy-culture",kind:"related"}],
  }, ...RACISM_LESSONS.map((m,i) => ({
    slug:`dsd-racism-${m.id}`, legacy_id:`leadership:racism-dsd:${m.id}`, legacy_href:racismHref(m.id), kind:"course", title:m.title, summary:m.goal, body:racismText(m),
    collection_id:"inclusive-leadership-practice", collection_title:PROGRAM_TITLE, parent_slug:null, position:28+i,
    tier:m.stage === "Foundations" ? "foundational" : m.stage === "Applied practice" ? "intermediate" : "advanced", outcome_area_id:"team-culture", audience:["All staff","Supervisors","Managers","Executives"], source_url:null, source_name:null, status:"published" as const,
    links:RACISM_LESSONS[i+1] ? [{to_slug:`dsd-racism-${RACISM_LESSONS[i+1].id}`,kind:"next_step"}] : [],
  }))];
}
