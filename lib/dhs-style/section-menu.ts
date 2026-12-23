/**
 * The section menu beside inner pages, in the place of the DHS page's left menu (owner, 2026-12-23). Each menu lists
 * the pages its hub already offers (lib/essentials/content.ts), so a card added to a hub appears here too.
 */
import { hubs, paths, reference, type View } from "../essentials/content.ts";

export type MenuLink = readonly [label: string, href: string];
export type SectionMenu = { title: string; href: string; links: readonly MenuLink[] };

const PREFIXES: ReadonlyArray<[prefix: string, view: View]> = [
  ["/work", "work"], ["/hcbs", "work"], ["/practice", "work"], ["/my-work", "work"], ["/equity-review", "work"], ["/onboarding", "work"],
  ["/learn", "learn"], ["/r", "learn"], ["/program-introduction", "learn"], ["/program-foundation", "learn"], ["/understanding-into-action", "learn"], ["/equity-centered-practice", "learn"],
  ["/learn/leadership", "leadership"],
  ["/one-dsd", "workplace"], ["/one-dsd/amplify", "amplify"], ["/employee-resource-groups", "workplace"], ["/team-kits", "workplace"],
  ["/minnesota-communities", "communities"], ["/community-outreach", "communities"], ["/calendar", "communities"],
  ["/library", "library"], ["/audio-library", "library"], ["/research-and-evidence", "library"], ["/topics", "library"], ["/glossary", "library"], ["/dhs-updates", "library"],
  ["/start", "start"], ["/equity-policy", "start"], ["/equity-framework", "start"], ["/approaches-to-equity", "start"], ["/approaches-and-impact", "start"], ["/understanding-dhs", "start"], ["/program", "start"],
];
/** Help and information pages share the footer's list. */
const HELP = ["/about", "/accessibility", "/support", "/site-map", "/user-guide", "/personal-settings"];
/** Full-width pages, tools with a workspace of their own, and the cultural briefs keep their layout. */
const WITHOUT = [
  "/ask", "/manage", "/welcome", "/walkthrough", "/journal", "/culture-navigator", "/essentials", "/media", "/recording-file", "/dev", "/share",
  "/learn/equity-in-practice/course", "/learn/clas/curriculum/", "/learn/leadership/courses/", "/practice/manual-companion", "/learn/equity-toolkit/goals",
  "/community-outreach/county-map", "/r/community-", "/minnesota-communities/",
];
const WITH_ANYWAY = ["/minnesota-communities/prepare", "/minnesota-communities/assumptions"];

const under = (path: string, prefix: string) => prefix.endsWith("/") || prefix.endsWith("-") ? path.startsWith(prefix) : path === prefix || path.startsWith(prefix + "/");

export function sectionMenu(pathname: string): SectionMenu | null {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/" || (!WITH_ANYWAY.includes(path) && WITHOUT.some(prefix => under(path, prefix)))) return null;
  if (HELP.some(prefix => under(path, prefix)))
    return { title: "Help and information", href: "/user-guide", links: reference.filter(([, href]) => HELP.includes(href)) };
  let view: View | null = null, length = 0;
  for (const [prefix, candidate] of PREFIXES) if (under(path, prefix) && prefix.length > length) { view = candidate; length = prefix.length; }
  if (!view) return null;
  const hub = hubs[view];
  const seen = new Set<string>([paths[view]]);
  const links = [...hub.cards.map(([title, , href]) => [title, href] as const), ...(hub.programs ?? []), ...(hub.waysIn ?? [])]
    .map(([title, href]) => [title.split(":")[0], href] as const)
    .filter(([, href]) => !seen.has(href) && seen.add(href));
  return { title: hub.title, href: paths[view], links };
}
