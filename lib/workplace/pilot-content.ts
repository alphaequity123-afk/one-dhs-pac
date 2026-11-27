import pilot from "./practice-pilot.json" with { type: "json" };
export const pilotContent = pilot;
export type PilotItem = typeof pilot.pilots[number];
export const pilotSlug = (item: PilotItem) => `workplace-explore-${item.id}`;
export const pilotId = (index: number) => `00000000-d5d2-4000-8000-${String(index + 1).padStart(12, "0")}`;
export function pilotBody(item: PilotItem) {
  return [item.purpose,
    "Participation is voluntary and individual. Choose any resource; no sequence, group assignment or personal reflection submission is required.",
    "## Practice scenario", "An illustrative example created for learning.", item.scenario,
    "## Consider more than one explanation", ...item.ambiguity,
    "## Try a practical step", ...item.practice.map((step, i) => `${i + 1}. ${step}`),
    "## Words to try", item.words_to_try, "## Optional reflection", item.professional_reflection, item.personal_reflection,
    "## Follow through", item.follow_up, "## Scope", item.limits,
    "## Sources and further reading", "Original program reflection informed by available program-authored book summaries. Full books were not read for this pilot; source records do not verify every summary claim.",
    ...item.books.map(book => `[${book.title} — ${book.authors}](/r/${book.resource_slug}). ${book.selection_reason_and_scope}`),
    `[Explore this reflection](/one-dsd/workplace/explore#${item.id})`].join("\n\n");
}
