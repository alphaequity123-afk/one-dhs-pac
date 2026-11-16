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
      ["equity-data", "Examine service-use patterns across groups and years, with attention to context and the limits of the evidence."],
      ["equity-director-toolkit", "Use templates and guidance to organize decisions, responsibilities and follow-through in equity work."],
      ["community-outreach", "Explore connections with counties, providers and community organizations that can inform your engagement."],
      ["program-foundation", "The program's purpose, model and plan."],
      ["curricula-water-we-swim-in-self-directed", "The Water We Swim In and self-directed courses."],
    ],
    tools: [
      ["Complete One DSD program", `${DSD_SITE}/one-dsd`, "Explore the division's program, leadership resources, planning tools and working examples."],
      ["Analyze a document", `${DSD_SITE}/equity-review/analyze`, "Examine a draft's assumptions, access considerations and implications for the people affected."],
      ["Equity Analysis Toolkit", `${DSD_SITE}/learn/equity-toolkit`, "Connect a proposed decision with relevant evidence, perspectives and alternatives through a structured analysis."],
      ["Practice planners", `${DSD_SITE}/practice`, "Develop a meeting, engagement or communication plan with attention to participation and practical responsibilities."],
      ["My Work", `${DSD_SITE}/my-work`, "Your plans, reflections and saved resources."],
    ],
  },
};
