import { dsdPageAddress } from "../site-origins";
import { currentUnit } from "../unit";
import { EVERYDAY_PRACTICE } from "./everyday-practice";
import type { ResourceRow } from "../kb/resources";
import { WORKPLACE_AREAS } from "./catalog";

export const WORKPLACE_FEATURES = [
  { slug: "dsd-workplace-amplify", title: "Amplify Equity", path: "/one-dsd/amplify", summary: "Connect with colleagues through conversation, mentoring, shared interests and learning. Bring a question, offer an idea, listen or simply explore. Participation is voluntary.", detail: "Staff shape the conversation. There is no required sequence and no expectation that every gathering produces an assignment. One or two co-leads organize Amplify with staff input. Their connection with One DSD Team provides a way to share agreed questions and bring back updates. Dates and participation details depend on confirmed arrangements; do not infer a current schedule from these resources.", topics: ["workplace-engagement", "peer-learning", "employee-voice"] },
  { slug: "dsd-workplace-team", title: "One DSD Team", path: "/one-dsd/team", summary: "Explore the staff-driven team’s work, shared resources and ways to contribute. The Team has a distinct role in the division’s equity work and connects with Amplify through agreed questions and updates.", detail: "One DSD Team is a voluntary staff-driven team supported by equity staff. Its resources support shared learning, resource selection and developing ideas. Amplify is a separate voluntary engagement space. Use the Team page for current participation information rather than assuming membership, a meeting schedule or response deadlines.", topics: ["staff-participation", "equity-practice", "peer-learning"] },
] as const;

const overview = { slug: "dsd-workplace-overview", title: "One DSD Workplace", path: "/one-dsd/workplace", summary: "Find resources for everyday workplace experience, connection, employee voice and growth.", detail: WORKPLACE_AREAS.map(area => `${area.title}: ${area.description}`).join("\n\n"), topics: ["workplace-culture", "employee-experience", "staff-learning"] };
const listening = { slug: "dsd-workplace-listening", title: "DSD staff listening sessions: preparation and follow-through", path: "/one-dsd/workplace#employee-voice", summary: "A planning and reflection guide for a voluntary staff listening session; this is not an announcement of a scheduled session or a report of staff findings.", detail: `## Prepare the conversation
State the question staff can influence, the decisions already settled, the responsible decision-maker and the participation options. Offer a way to contribute without speaking in a group. Confirm access arrangements and explain how notes will be handled. Do not promise anonymity when a person's details could identify them.

## Listen and record themes
Ask: What helps you do your work? Where does the process create unnecessary effort? What would make the next step more usable? What perspectives are missing? Let people pass. Record themes, questions and proposed changes without unnecessary client, health or personnel details. Separate individual concerns that need the appropriate established process.

## Close the loop
Use a short record with these fields: theme; evidence and limits; proposed action; responsible person to confirm; decision status; next update date to agree; what staff will be told. Explain what changed, what did not and why. A session is not proof of a representative staff finding or an improvement in culture.

## Connect the resources
[Employee surveys](/r/employee-viewpoint-and-wellbeing-surveys), [stay and exit interviews](/r/stay-and-exit-interviews), [Amplify Equity](/one-dsd/amplify) and [One DSD Team](/one-dsd/team) offer related learning and participation routes. Confirm actual survey access, current session invitations and any approved results with the responsible DSD team.`, topics: ["employee-voice", "staff-listening", "workplace-engagement", "follow-through"] };
const everyday = { slug: "dsd-workplace-everyday-practice", title: "Equity in everyday workplace practice", path: "/one-dsd/workplace/practice", summary: "Use the work in front of you to notice an assumption, understand different perspectives, adapt a practice and review its effect. Staff and leaders can use these supports without a course prerequisite or consultant appointment.", detail: EVERYDAY_PRACTICE.map(s => `## ${s.title}\n${s.moment}\nAssumption to examine: ${s.assumption}\nNotice: ${s.notice}\nAsk: ${s.ask}\nAdapt: ${s.adapt}\nReview: ${s.review}\nLeadership responsibility: ${s.leader}`).join("\n\n"), topics: ["equity-centered-practice", "culturally-responsive-practice", "community-connection", "perspective-taking", "adaptation", "behavioral-follow-through"] };
const entries = [overview, ...WORKPLACE_FEATURES, listening, everyday];

/** Program-owned navigation guidance shares the same content as the Workplace page. */
export function workplaceResource(slug: string): ResourceRow | undefined {
  const index = entries.findIndex(entry => entry.slug === slug);
  if (index < 0) return;
  const entry = entries[index];
  const bodyPath = entry.path;
  return { id: `00000000-d5d1-4000-8000-${String(index + 1).padStart(12, "0")}`, slug: entry.slug, kind: "program_guide", title: entry.title, summary: entry.summary,
    body: `${entry.summary}\n\n${entry.detail}\n\n## Find the resources\n\n[Open ${entry.title}](${bodyPath})\n\nThis is One DSD program guidance, not a replacement for official workplace policies, required training or individual concern processes.`,
    collection_id: null, collection_title: "One DSD Workplace", parent_id: null, parent_slug: null, parent_title: null, tier: null, outcome_area_id: null, outcome_title: null,
    audience: ["all-staff"], source_url: dsdPageAddress(entry.path, currentUnit().id === "dsd"), source_name: "One DSD People, Access and Culture", status: "published", updated_at: new Date("2026-11-26T12:00:00Z"), legacy_id: null, legacy_href: entry.path, origin_unit: "dsd" };
}

/** Exact program navigation is local; broader questions retain the database's keyword/vector search. */
export function workplaceEvidence(question: string) {
  if (currentUnit().id === "dhs" && !/\b(?:dsd|amplify equity)\b/i.test(question)) return [];
  const selected = /\bamplify(?: equity)?\b/i.test(question) ? [1]
    : /\bone dsd team\b/i.test(question) ? [2]
    : /\b(?:staff listening|listening session)\b/i.test(question) ? [3]
    : /\b(?:equity.centered|everyday workplace practice|acceptance and adaptation)\b/i.test(question) ? [4]
    : /\bone dsd workplace\b|\bworkplace (?:resources|learning|engagement)\b/i.test(question) ? [0] : [];
  return selected.map(index => {
    const entry = entries[index], resource = workplaceResource(entry.slug)!;
    return { passageId: -(5001 + index), resourceId: resource.id, slug: resource.slug, title: resource.title, kind: resource.kind, tier: null, collection: "One DSD Workplace", parentTitle: null, sourceUrl: resource.source_url,
      heading: `Program guidance · all staff · ${entry.topics.join(", ")}`, content: resource.body, score: 1, keywordRank: 1, semanticRank: null };
  });
}
