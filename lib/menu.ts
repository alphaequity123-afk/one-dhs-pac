import { byUnit } from "./unit.ts";

/**
 * The one main menu. Every page of both applications shows these nine places, under these names and in this order: the
 * compact pages (lib/essentials/render.ts), the rest of the application (components/site-header.tsx) and the community
 * stories. Change a name here and it changes everywhere.
 */
export const WORK_NAME = "Your work";

export const MENU = [
  ["home", "Home", "/"],
  ["learn", "Learn", "/learn"],
  ["practice", "Practice", "/one-dsd/workplace/practice"],
  ["work", WORK_NAME, "/work"],
  // One DSD keeps the division's former /areas address for Begin with equity.
  ["areas", "Across DHS", byUnit({ dsd: "/across-dhs", dhs: "/areas" })],
  ["leadership", "Leadership", "/learn/leadership"],
  ["workplace", "Workplace", "/one-dsd/workplace"],
  ["communities", "Communities", byUnit({ dsd: "/minnesota-communities", dhs: "/community-briefs" })],
  ["topics", "Topics A–Z", "/topics"],
] as const;

/** What the Menu button adds to the nine. */
export const MORE_PLACES: readonly (readonly [label: string, href: string])[] = [
  ["Library", "/library"],
  ["Begin with equity", "/start"],
  ["Culture Navigator", "/culture-navigator"],
  ["Audio library", "/audio-library"],
  ["Support", "/support"],
];
