import examples from "../../data/discovery/applied-examples.json";
import index from "../../data/discovery/subject-index.json";
import overrides from "../../data/discovery/subject-overrides.json";

export type Teaching = Readonly<{meaning:string; example:string; apply:string; check:string}>;
export type Subject = keyof typeof examples;
type Resource = {slug:string; kind:string; parent_slug?:string|null; legacy_id?:string|null; topic_id?:string|null};
const formats: Partial<Record<string,Subject>> = {
  community_section:"community-reading", community_brief:"community-reading", culture_profile:"community-reading",
  community_sources:"community-reading", community_organization:"referral", county_agency:"referral",
  designated_provider:"referral", system_connection:"partnership-with-counties-providers-and-other-agencies",
  cultural_calendar:"religious-and-cultural-observance", equity_data:"equity-data-disparities-and-measurement",
  cultural_learning:"what-culture-is-and-your-own-cultural-identity", cultural_learning_lens:"cultural-humility-and-curiosity",
  dsd_policy:"policy", external_reference:"evidence", reading:"reading", leadership_pathway:"leadership-style",
  leadership_learning:"leading-equity-commitment-modeling-and-accountability", question_bank:"facilitation",
  public_practice:"equity-lens-and-equity-analysis-of-policy", practice_note:"skill", job_aid:"plan", reflection:"skill",
  learning_module:"skill", curriculum:"skill", learning_lesson:"skill", checklist:"service-design", tool:"plan",
  transcript:"skill", public_media_transcript:"skill", program_framework:"your-role-in-equity-and-where-to-get-help"
};

const lookup = (set: Record<string,string>, key?:string|null) => key && Object.hasOwn(set,key) ? set[key] : undefined;
export function teachingFor(topic?:string|null): Teaching | undefined {
  return topic && Object.hasOwn(examples,topic) ? examples[topic as Subject] : undefined;
}

// A lesson keeps its course context on a deep link. Prefer deliberate editorial
// assignments over a parent or a format. Never guess a subject from a word in a title.
export function subjectFor(r:Resource):Subject|undefined {
  const subject = lookup(overrides,r.slug) ?? lookup(index,r.slug)
    ?? lookup(overrides,r.parent_slug) ?? lookup(index,r.parent_slug)
    ?? lookup(index,r.legacy_id) ?? (teachingFor(r.topic_id) ? r.topic_id : undefined)
    ?? lookup(formats as Record<string,string>,r.kind);
  return teachingFor(subject) ? subject as Subject : undefined;
}
export const resourceTeaching = (r:Resource) => teachingFor(subjectFor(r));

export const practiceSubjects:Record<string,Subject> = {
  "community-living":"olmstead-and-integrated-settings", "connect-700":"connect-700", "employment-first":"employment-first",
  "accessible-hiring":"hiring-and-selection", orientation:"onboarding","person-centered":"person-centered-practice-and-informed-choice",
  intercultural:"cultural-humility-and-curiosity", communication:"accessible-everyday-communication",
  "service-design":"service-design",outreach:"community-engagement-and-designing-with-people",
  data:"equity-data-disparities-and-measurement",funding:"budget-rates-grants-and-contracts",
  leadership:"leading-equity-commitment-modeling-and-accountability",rights:"rights-of-people-receiving-services"
};

export const trainingSubjects: Record<string,Subject> = {
  "assertive-communication": "assertive",
  "psychological-safety": "trust-and-psychological-safety",
  "cultural-humility": "cultural-humility-and-curiosity"
};
