/**
 * Cultural and language access planning (/practice/clas). Moved from the original One DSD application at step 11 of
 * docs/ONE-CODEBASE-PLAN.md; the wording is the original's (lib/content/clas-planning.ts, the "clas-plan" decision
 * questions and the CLAS implementation resource). Program-authored preparation prompts; never an agency compliance
 * determination.
 */
export const CLAS_SOURCE = { title: "National CLAS Standards — HHS Office of Minority Health", href: "https://thinkculturalhealth.hhs.gov/clas/standards" } as const;

export const CLAS_PLANNING_FIELDS = [
  { id: "context", label: "The service and the people it reaches", help: "Describe the service, decision or communication in general terms. What cultural, language and other communication needs must you understand? Keep missing perspectives explicit." },
  { id: "standards", label: "Relevant CLAS standards and why they matter here", help: "Read the current standards. Note the relevant standard numbers and explain the connection to this service. A reference to the whole framework is not an applicability analysis." },
  { id: "requirements", label: "Other requirements to confirm", help: "Identify any separate law, approved agency policy or contract term that applies, with its source and the person or area responsible. Keep a recommendation under CLAS separate from a confirmed binding requirement. Write unknown when interpretation is still needed." },
  { id: "actions", label: "Changes to consider", help: "Connect each concern and relevant standard to a proposed action. Consider accessible communication, qualified language support, workforce preparation and community participation as relevant. Compare options and note resources or constraints." },
  { id: "review", label: "Who needs to review this preparation", help: "Name responsible roles and the questions they must resolve: for example the service owner, language access coordinator or the right policy staff member. Do not enter personal or case details or treat a planned review as completed approval." },
  { id: "implementation", label: "How an agreed change would be put into practice", help: "Identify the responsible role, preparation and access arrangements, resources needed and the decision still required. Record approved timing only when known; this worksheet creates no commitment." },
  { id: "evaluation", label: "What to examine afterward and how to report back", help: "Describe evidence that could show whether people can use the service, who would interpret it, limitations and privacy protections, and how participants would hear what changed. Proposed checks are not approved indicators or results." },
] as const;

export type ClasFieldId = (typeof CLAS_PLANNING_FIELDS)[number]["id"];
export type ClasNotes = Partial<Record<ClasFieldId, string>>;

/** The questions shown beside the worksheet, one for each decision point. Nothing is entered or stored. */
export const CLAS_DECISION_QUESTIONS = {
  title: "Questions for this worksheet",
  moments: [
    { when: "As you describe the service and the people it reaches", question: "What does this service assume a person already has or can do: a phone, a predictable schedule, comfort calling a state agency? What do its forms and notices assume about the reader? Which of those assumptions come from your own working culture?" },
    { when: "As you list changes to consider", question: "Before you settle on a language or culture change, what else is in the way: the hours the line is staffed, the trip to the office, a fee, a rule that requires a form in person? Plan for those alongside it. Who has been adapting so far, the service or the people using it?" },
    { when: "As you plan a notice of change", question: "What does a vague notice do to people who depend on this service? What exactly changes, when, and who can they ask?" },
    { when: "As you plan communication access", question: "For someone who is Deaf and uses ASL, are you planning language access and cultural relations together, or sending them to different offices? Have you set one standard with several ways to meet it, sent materials early and offered several ways to respond?" },
    { when: "As you plan how you will know people understood", question: "Asking whether someone follows does not check anything. If the explanation does not land, then what will you do differently? Write that plan down as an if-then sentence, without names." },
    { when: "As you decide what to examine afterward", question: "Will your evidence show how the change works for people who are both disabled and speak another language, or will they disappear into two separate counts? Some days later, can people tell you the next steps in their own words, in any way they communicate? That checks your explanation, not them." },
  ],
  note: "Follow the National CLAS Standards and applicable requirements for the work.",
} as const;

/** The HHS handout the worksheet is used with. Its overview and PDF are still served at these addresses. */
export const CLAS_RESOURCE = {
  title: "National CLAS Standards: implementation checklist and action worksheet",
  summary: "An HHS Office of Minority Health handout for reviewing culturally and linguistically appropriate services and choosing practical implementation actions.",
  href: "/library/ref-clas-implementation-checklist",
  pdf: "/documents/engagement/clas-implementation-checklist.pdf",
} as const;

export const CLAS_FIELD_MAX_LENGTH = 3000;

/** Only the worksheet's own fields, as bounded text. Anything else in a saved draft is left out. */
export function readClasNotes(value: unknown): ClasNotes | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const notes: ClasNotes = {};
  for (const field of CLAS_PLANNING_FIELDS) {
    const text = (value as Record<string, unknown>)[field.id];
    if (text === undefined) continue;
    if (typeof text !== "string") return null;
    notes[field.id] = text.slice(0, CLAS_FIELD_MAX_LENGTH);
  }
  return notes;
}

export function clasPlanningText(values: Readonly<ClasNotes>): string {
  const sections = ["Cultural and language access planning", "Working notes — proposed actions and review questions"];
  for (const field of CLAS_PLANNING_FIELDS) sections.push(field.label + "\n" + (values[field.id]?.trim() || "Not yet recorded"));
  sections.push("Reference\n" + CLAS_SOURCE.title + " — " + CLAS_SOURCE.href, "These notes do not establish compliance, completed review or authorization. Confirm requirements and decisions through the people or areas responsible.");
  return sections.join("\n\n") + "\n";
}
