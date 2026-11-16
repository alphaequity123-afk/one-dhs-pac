/**
 * Each area's front door: its own collections and tools, the layout the Disability Services Division page set
 * (owner, 2026-11-15). DSD's is the fullest; each administration decides what it keeps here. An area with no
 * collections listed shows the collections most of whose resources belong to it.
 */
export type AreaDoor = { collections: Array<[string, string]>; tools: Array<[string, string, string]> };

/** When the division zone is configured, its complete program shares the agency origin. */
export const DSD_SITE = process.env.DHS_DSD_ZONE_ORIGIN ? "" : "https://one-people-access-culture.up.railway.app";

export const AREA_DOORS: Record<string, AreaDoor> = {
  dsd: {
    collections: [
      ["disability-services-policies", "Policies that shape disability services."],
      ["equity-data", "Who uses which services, by group and year."],
      ["equity-director-toolkit", "Templates and guides for equity work."],
      ["community-outreach", "Counties, providers and where to reach people."],
      ["program-foundation", "The program's purpose, model and plan."],
      ["curricula-water-we-swim-in-self-directed", "The Water We Swim In and self-directed courses."],
    ],
    tools: [
      ["Complete One DSD program", `${DSD_SITE}/one-dsd`, "Explore the division's program, leadership resources, planning tools and working examples."],
      ["Analyze a document", `${DSD_SITE}/equity-review/analyze`, "Check a draft against equity questions."],
      ["Equity Analysis Toolkit", `${DSD_SITE}/learn/equity-toolkit`, "Work through an analysis step by step."],
      ["Practice planners", `${DSD_SITE}/practice`, "Plan a meeting, engagement or notice."],
      ["My Work", `${DSD_SITE}/my-work`, "Your plans, reflections and saved resources."],
    ],
  },
};
