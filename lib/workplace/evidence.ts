import { dsdPageAddress } from "../site-origins";
import { currentUnit } from "../unit";
import { EVERYDAY_PRACTICE } from "./everyday-practice";
import type { ResourceRow } from "../kb/resources";
import { WORKPLACE_AREAS } from "./catalog";

export const WORKPLACE_FEATURES = [
  { slug: "dsd-workplace-amplify", title: "Amplify Equity", path: "/one-dsd/amplify", summary: "What helps everyone have a say at work? Bring a book or a question to colleagues in other sections. You’re welcome to lead a conversation or just listen.", detail: "Staff choose the topics. You can host with a colleague, join for one conversation or listen. If a question comes up that you’d like to bring to the One DSD Team, agree together on what to share and how the answer will come back.", topics: ["workplace-engagement", "peer-learning", "employee-voice"] },
  { slug: "dsd-workplace-team", title: "One DSD Team", path: "/one-dsd/team", summary: "Your section has a voice in our division’s equity work. Team members bring staff ideas to leaders, recommend changes and help colleagues learn from one another.", detail: "Talk with your section’s representative about a workplace practice, an opportunity to grow or a barrier to services. The One DSD Team listens across sections, brings recommendations to leaders and shares what happens next. Team members also develop resources and lead discussions and training.", topics: ["staff-participation", "equity-practice", "peer-learning"] },
] as const;

const overview = { slug: "dsd-workplace-overview", title: "One DSD Workplace", path: "/one-dsd/workplace", summary: "Find resources for everyday workplace experience, connection, employee voice and growth.", detail: WORKPLACE_AREAS.map(area => `${area.title}: ${area.description}`).join("\n\n"), topics: ["workplace-culture", "employee-experience", "staff-learning"] };
const listening = { slug: "dsd-workplace-listening", title: "Listening to staff and following up", path: "/one-dsd/team/listening", summary: "Invite colleagues to describe what helps them do their work, what gets in the way and what they’d like to see change.", detail: `## Before you meet
Explain which decisions are open and who can act. Let colleagues choose whether to join, speak, listen or write. Ask what would make it easier to take part. Explain who will see any notes and agree on what you can share.

## During the conversation
What’s working well? Where do people spend extra time? What would help? Invite another perspective before drawing a conclusion. Keep personal, health and case details out of shared notes. Take individual concerns to the appropriate support channel.

## Afterward
Check your understanding with colleagues. Agree on a question, who will take it forward and when you’ll return. Let people know what changed and why. Hearing from a few colleagues is a starting point. Ask whose experience you may have missed.

## Questions to take with you
Explore [stay and exit conversations](/one-dsd/team/listening#stay-and-exit), [plan a discussion](/one-dsd/amplify/discussion) or [prepare an update](/one-dsd/team/follow-up).`, topics: ["employee-voice", "staff-listening", "workplace-engagement", "follow-through"] };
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
