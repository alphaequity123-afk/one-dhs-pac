// Hybrid design (owner, 2026-12-15): the white sidebar of each section's pages, shared by the
// compact pages (render.ts) and the full pages (components/section-frame.tsx).
export type SectionLink = readonly [label: string, href: string];
export type Section = { title: string; match: readonly string[]; links: readonly SectionLink[] };

export const SECTIONS: readonly Section[] = [
  { title: "Your work", match: ["/work", "/document-review", "/work-packets", "/practice-tracks", "/decisions", "/culture-navigator", "/start"], links: [
    ["Your work", "/work"],
    ["Begin with equity", "/start"],
    ["Review a document", "/document-review"],
    ["Write a notice or agenda", "/work-packets"],
    ["Practice a decision", "/practice-tracks"],
    ["Prepare for a conversation", "/culture-navigator"],
    ["Compare a decision together", "/learn/leadership/shared-decision-review"],
  ] },
  { title: "Leadership", match: ["/learn/leadership", "/leadership"], links: [
    ["Leadership", "/learn/leadership"],
    ["Compare a decision together", "/learn/leadership/shared-decision-review"],
    ["Research and evidence", "/research-and-evidence"],
  ] },
  { title: "Learn", match: ["/learn", "/audio-library", "/program-introduction", "/program-foundation"], links: [
    ["Learn", "/learn"],
    ["Equity in practice", "/learn/equity-in-practice"],
    ["Equity Analysis Toolkit", "/learn/equity-toolkit"],
    ["Racism and antiracism", "/learn/racism-and-antiracism"],
    ["Audio library", "/audio-library"],
  ] },
  { title: "Across DHS", match: ["/areas", "/dhs-updates", "/one-dsd/amplify"], links: [
    ["Across DHS", "/areas"],
    ["Inside DSD", "/one-dsd/amplify/inside-dsd"],
    ["DHS updates", "/dhs-updates"],
  ] },
  { title: "Workplace", match: ["/one-dsd/workplace", "/one-dsd", "/calendar", "/support", "/onboarding"], links: [
    ["Workplace", "/one-dsd/workplace"],
    ["Practice together", "/one-dsd/workplace/practice"],
    ["Culture Calendar", "/calendar"],
    ["Support", "/support"],
  ] },
  { title: "Communities", match: ["/community-briefs", "/minnesota-communities"], links: [
    ["Community briefs", "/community-briefs"],
    ["Prepare for a conversation", "/minnesota-communities/prepare"],
    ["Check your assumptions", "/minnesota-communities/assumptions"],
    ["Culture calendar", "/minnesota-communities/calendar"],
  ] },
  { title: "Find and explore", match: ["/topics", "/library", "/research-and-evidence", "/glossary", "/site-map", "/user-guide", "/accessibility", "/about"], links: [
    ["Topics A–Z", "/topics"],
    ["Library", "/library"],
    ["Research and evidence", "/research-and-evidence"],
    ["Glossary", "/glossary"],
    ["Help using the program", "/user-guide"],
    ["Site map", "/site-map"],
  ] },
];

/** These keep the original full-width layout: they have their own side navigation, or the blend crowds them. */
export const ORIGINAL_LAYOUT: readonly string[] = [
  "/ask", "/manage", "/walkthrough", "/welcome", "/essentials", "/media", "/recording-file", "/r/", "/trainings/",
  "/program-integrity", "/learn/leadership/courses", "/learn/racism-and-antiracism/", "/staff-scenarios/", "/compare",
];

export const cleanPath = (path: string) => path.replace(/\/$/, "") || "/";
export const under = (path: string, prefix: string) => path === prefix || path.startsWith(prefix.endsWith("/") ? prefix : prefix + "/");

export function sectionFor(rawPath: string): Section | undefined {
  const path = cleanPath(rawPath);
  if (path === "/" || ORIGINAL_LAYOUT.some(prefix => prefix.endsWith("/") ? path.startsWith(prefix) : under(path, prefix))) return undefined;
  let best: Section | undefined, length = 0;
  for (const section of SECTIONS) for (const prefix of section.match)
    if (under(path, prefix) && prefix.length > length) { best = section; length = prefix.length; }
  return best;
}

/** The section link for the page being viewed, if one matches; links with a query never count as the current page. */
export function currentLink(section: Section, rawPath: string) {
  const path = cleanPath(rawPath);
  return section.links.reduce<string | undefined>((found, [, href]) => {
    if (href.includes("?")) return found;
    const target = cleanPath(href.split("#")[0]);
    return under(path, target) && (!found || target.length > found.length) ? target : found;
  }, undefined);
}
