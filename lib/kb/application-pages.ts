/**
 * Pages of this application that a lesson may link to.
 *
 * A lesson's links are otherwise followed only when they are the address of a published record
 * (lib/kb/source-link-paths.ts), so a link can never lead nowhere. A tour of the program has to point at the
 * program's own pages, so these are followed too. Each one is a page file under app/ or a front-door page
 * (lib/essentials/content.ts); tests/application-pages.test.ts holds that. A path that is not listed stays text.
 */
export const APPLICATION_PAGES = [
  "/accessibility",
  "/across-dhs",
  "/ask",
  "/audio-library",
  "/calendar",
  "/community-outreach",
  "/culture-navigator",
  "/glossary",
  "/journal",
  "/learn",
  "/learn/equity-toolkit",
  "/learn/equity-toolkit/goals",
  "/learn/leadership",
  "/learn/leadership/team-kits",
  "/learn/tools",
  "/library",
  "/minnesota-communities",
  "/minnesota-communities/assumptions",
  "/minnesota-communities/prepare",
  "/onboarding",
  "/one-dsd/amplify",
  "/one-dsd/amplify/inside-dsd",
  "/one-dsd/workplace",
  "/one-dsd/workplace/practice",
  "/one-dsd/workplace/water-we-swim-in",
  "/personal-settings",
  "/practice/plain-language",
  "/program-introduction",
  "/program-introduction/walkthrough",
  "/research-and-evidence",
  "/site-map",
  "/start",
  "/support",
  "/topics",
  "/user-guide",
  "/work",
] as const;

/**
 * Listed pages that only One DSD's front door serves. The two release branches hold different front doors
 * (lib/essentials/content.ts), and the one lesson that links here, the walk through the program, is One DSD's alone.
 */
export const ONE_DSD_FRONT_DOOR_PAGES: readonly string[] = ["/across-dhs"];

const pages = new Set<string>(APPLICATION_PAGES);

/** Whether a root-relative link names one of the listed pages. A fragment (`#directory`) may follow the path; nothing else may. */
export function isApplicationPage(href: string): boolean {
  const match = /^(\/[a-z0-9/-]+)(#[a-z0-9-]+)?$/.exec(href);
  return !!match && pages.has(match[1]);
}
