import { currentUnit } from "../unit";
import type { ResourceRow } from "../kb/resources";
import { WORKPLACE_AREAS } from "./catalog";

export const WORKPLACE_FEATURES = [
  { slug: "dsd-workplace-amplify", title: "Amplify Equity", path: "/one-dsd/amplify", summary: "Connect with colleagues through conversation, mentoring, shared interests and learning. Bring a question, offer an idea, listen or simply explore. Participation is voluntary.", detail: "Staff shape the conversation. There is no required sequence and no expectation that every gathering produces an assignment. One or two co-leads organize Amplify with staff input. Their connection with One DSD Team provides a way to share agreed questions and bring back updates. Dates and participation details depend on confirmed arrangements; do not infer a current schedule from these resources.", topics: ["workplace-engagement", "peer-learning", "employee-voice"] },
  { slug: "dsd-workplace-team", title: "One DSD Team", path: "/one-dsd/team", summary: "Explore the staff-driven team’s work, shared resources and ways to contribute. The Team has a distinct role in the division’s equity work and connects with Amplify through agreed questions and updates.", detail: "One DSD Team is a voluntary staff-driven team supported by equity staff. Its resources support shared learning, resource selection and developing ideas. Amplify is a separate voluntary engagement space. Use the Team page for current participation information rather than assuming membership, a meeting schedule or response deadlines.", topics: ["staff-participation", "equity-practice", "peer-learning"] },
] as const;

const overview = { slug: "dsd-workplace-overview", title: "One DSD Workplace", path: "/one-dsd/workplace", summary: "Find resources for everyday workplace experience, connection, employee voice and growth.", detail: WORKPLACE_AREAS.map(area => `${area.title}: ${area.description}`).join("\n\n"), topics: ["workplace-culture", "employee-experience", "staff-learning"] };
const entries = [overview, ...WORKPLACE_FEATURES];

/** Program-owned navigation guidance shares the same content as the Workplace page. */
export function workplaceResource(slug: string): ResourceRow | undefined {
  if (currentUnit().id !== "dsd") return;
  const index = entries.findIndex(entry => entry.slug === slug);
  if (index < 0) return;
  const entry = entries[index];
  return { id: `00000000-d5d1-4000-8000-${String(index + 1).padStart(12, "0")}`, slug: entry.slug, kind: "program_guide", title: entry.title, summary: entry.summary,
    body: `${entry.summary}\n\n${entry.detail}\n\n## Find the resources\n\n[Open ${entry.title}](${entry.path})\n\nThis is One DSD program guidance, not a replacement for official workplace policies, required training or individual concern processes.`,
    collection_id: null, collection_title: "One DSD Workplace", parent_id: null, parent_slug: null, parent_title: null, tier: null, outcome_area_id: null, outcome_title: null,
    audience: ["all-staff"], source_url: `https://dsd-web-production-3080eb48.up.railway.app${entry.path}`, source_name: "One DSD People, Access and Culture", status: "published", updated_at: new Date("2026-11-26T12:00:00Z"), legacy_id: null, legacy_href: entry.path, origin_unit: "dsd" };
}

/** Exact program navigation is local; broader questions retain the database's keyword/vector search. */
export function workplaceEvidence(question: string) {
  if (currentUnit().id !== "dsd") return [];
  const selected = /\bamplify(?: equity)?\b/i.test(question) ? [1]
    : /\bone dsd team\b/i.test(question) ? [2]
    : /\bone dsd workplace\b|\bworkplace (?:resources|learning|engagement)\b/i.test(question) ? [0] : [];
  return selected.map(index => {
    const entry = entries[index], resource = workplaceResource(entry.slug)!;
    return { passageId: -(5001 + index), resourceId: resource.id, slug: resource.slug, title: resource.title, kind: resource.kind, tier: null, collection: "One DSD Workplace", parentTitle: null, sourceUrl: resource.source_url,
      heading: `Program guidance · all staff · ${entry.topics.join(", ")}`, content: resource.body, score: 1, keywordRank: 1, semanticRank: null };
  });
}
