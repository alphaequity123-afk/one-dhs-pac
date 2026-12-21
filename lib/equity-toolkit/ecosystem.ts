import ecosystem from "../../data/equity-toolkit/ecosystem.json" with { type: "json" };

/**
 * The equity chain and the DHS equity ecosystem layer (data/equity-toolkit/ecosystem.json), in the owner's order
 * (AGENTS.md, "The equity chain"). Wording marked ownerWording in the data is the owner's and is shown as written.
 * Every link from an ecosystem goal to an ADSA goal or a DSD part is marked basis "inferred": the owner's deck does
 * not mention ADSA or DSD, so pages show those links as the application's suggested connection, never as DHS fact.
 */
export type ChainItem = { position: number; id: string; title: string; href?: string; lead: string };

/** Pages in this application for links in the chain. Both front doors serve each of them. */
const CHAIN_PAGES: Record<string, { href?: string; lead: string }> = {
  "dhs-equity-policy": { href: "/r/department-of-human-services-equity-policy-policy-summary", lead: "The agency’s commitment to examine how its decisions affect people, with attention to racial equity." },
  "dhs-equity-analysis-toolkit": { href: "/learn/equity-toolkit", lead: "The method the policy points to for looking at a decision before it is final." },
  "national-clas-standards": { href: "/r/dc-i60-the-national-clas-standards", lead: "Culturally and linguistically appropriate services: making information and services usable for everyone." },
  "dhs-equity-ecosystem": { href: "/learn/equity-toolkit/goals#dhs-equity-ecosystem", lead: "Four outcome areas and six guiding principles the agency’s offices drew together for 2025 and 2026." },
  "adsa-implementation-goals": { href: "/learn/equity-toolkit/goals", lead: "Eliminate Disparities, Community Engagement, Hiring and Retention, Learning and Development, Contracts and Procurement, Communication and Accessibility." },
  "dsd": { lead: "Where the Disability Services Division carries the work into its programs and its own workplace." },
};

export const EQUITY_CHAIN: ChainItem[] = [...ecosystem.chain]
  .sort((a, b) => a.position - b.position)
  .map(item => ({ ...item, ...CHAIN_PAGES[item.id] }));

export type EcosystemGoal = (typeof ecosystem.goals)[number];
export const ECOSYSTEM_GOALS: EcosystemGoal[] = ecosystem.goals;
export const ecosystemGoal = (id: string) => ECOSYSTEM_GOALS.find(g => g.id === id);
export const THEORY_OF_CHANGE = ecosystem.theoryOfChange;
export const GUIDING_PRINCIPLES: string[] = ecosystem.guidingPrinciples.ownerWording;
export const DSD_PARTS = ecosystem.dsdSystems;
export const ECOSYSTEM_SOURCE = "the 2025–2026 equity outcome map from the Office of Strategy and Performance, the Office of Innovation and Impact and the Office of Employee Culture";
/** The label every inferred link carries wherever it is shown. */
export const SUGGESTED_CONNECTION = "suggested connection";

/** The DHS ecosystem outcomes an ADSA goal connects to. Every one of these links is inferred in the data. */
export function ecosystemGoalsForAdsaGoal(adsaGoalId: string): { id: string; title: string; basis: string }[] {
  return ECOSYSTEM_GOALS.flatMap(g => g.adsaGoals.filter(a => a.goal === adsaGoalId).map(a => ({ id: g.id, title: g.title, basis: a.basis })));
}

/** One quiet line for each ADSA goal card: the DHS outcomes it connects to, labelled as a suggestion. */
export function adsaGoalConnectionLines(): Record<string, string> {
  const ids = ["equity-goal-1", "equity-goal-2", "equity-goal-3", "equity-goal-4", "equity-goal-5", "equity-goal-6"];
  return Object.fromEntries(ids.map(id => {
    const links = ecosystemGoalsForAdsaGoal(id);
    if (!links.length) return [id, ""];
    const inferred = links.some(l => l.basis !== "stated");
    return [id, `Connects to the DHS outcome${links.length > 1 ? "s" : ""}: ${links.map(l => l.title).join("; ")}${inferred ? ` (${SUGGESTED_CONNECTION})` : ""}.`];
  }));
}
