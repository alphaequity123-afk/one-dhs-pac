"use client";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * The hybrid page frame (owner, 2026-12-15): the One DSD lesson page blended with the OCDR
 * (Office of Collaboration and Dispute Resolution) layout. Inner pages get a white sidebar of the
 * section's pages beside the content and a "Back to top" link. Pages that already carry their own
 * side navigation or a full-width design keep the original layout.
 */
type Link = readonly [label: string, href: string];
type Section = { title: string; match: readonly string[]; links: readonly Link[] };

const DSD_SECTIONS: readonly Section[] = [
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
    ["Leadership video courses", "/learn/leadership?full=1#style-courses"],
    ["Research and evidence", "/research-and-evidence"],
  ] },
  { title: "Learn", match: ["/learn", "/audio-library", "/program-introduction", "/program-foundation"], links: [
    ["Learn", "/learn"],
    ["Equity in practice", "/learn/equity-in-practice"],
    ["The six ADSA equity goals", "/learn/adsa-goals"],
    ["Equity Analysis Toolkit", "/learn/equity-toolkit"],
    ["Racism and antiracism", "/learn/racism-and-antiracism"],
    ["Audio library", "/audio-library"],
    ["Program integrity", "/program-integrity"],
  ] },
  { title: "Across DHS", match: ["/across-dhs", "/areas", "/dhs-updates", "/one-dsd/amplify"], links: [
    ["Across DHS", "/across-dhs"],
    ["Inside DSD", "/one-dsd/amplify/inside-dsd"],
    ["DHS updates", "/dhs-updates"],
    ["Program integrity", "/program-integrity"],
  ] },
  { title: "Workplace", match: ["/one-dsd/workplace", "/one-dsd", "/calendar", "/support", "/onboarding"], links: [
    ["Workplace", "/one-dsd/workplace"],
    ["Practice together", "/one-dsd/workplace/practice"],
    ["Culture Calendar", "/calendar"],
    ["Support", "/support"],
  ] },
  { title: "Communities", match: ["/minnesota-communities"], links: [
    ["Minnesota Communities", "/minnesota-communities"],
    ["Prepare for a conversation", "/minnesota-communities/prepare"],
    ["Check your assumptions", "/minnesota-communities/assumptions"],
    ["Culture calendar", "/minnesota-communities/calendar"],
  ] },
  { title: "Find and explore", match: ["/topics", "/library", "/research-and-evidence", "/glossary", "/site-map", "/user-guide", "/accessibility", "/about"], links: [
    ["Topics A–Z", "/topics"],
    ["Library", "/library"],
    ["Research and evidence", "/research-and-evidence"],
    ["Glossary", "/glossary"],
    ["Help using One DSD", "/user-guide"],
    ["Site map", "/site-map"],
  ] },
];

/** These keep the original full-width layout: they have their own side navigation, or the blend crowds them. */
const ORIGINAL_LAYOUT = [
  "/ask", "/manage", "/walkthrough", "/welcome", "/essentials", "/media", "/recording-file", "/r/", "/trainings/",
  "/program-integrity", "/learn/leadership/courses", "/learn/racism-and-antiracism/", "/staff-scenarios/", "/compare",
];

const clean = (path: string) => path.replace(/\/$/, "") || "/";
const under = (path: string, prefix: string) => path === prefix || path.startsWith(prefix.endsWith("/") ? prefix : prefix + "/");

function sectionFor(path: string) {
  let best: Section | undefined, length = 0;
  for (const section of DSD_SECTIONS) for (const prefix of section.match)
    if (under(path, prefix) && prefix.length > length) { best = section; length = prefix.length; }
  return best;
}

export function SectionFrame({ unit, children }: { unit: string; children: ReactNode }) {
  const path = clean(usePathname() || "/");
  const keepOriginal = path === "/" || ORIGINAL_LAYOUT.some(prefix => prefix.endsWith("/") ? path.startsWith(prefix) : under(path, prefix));
  const section = keepOriginal ? undefined : sectionFor(path);
  if (!section) return <>{children}</>;
  const current = section.links.reduce<string | undefined>((found, [, href]) => {
    const target = clean(href.split(/[?#]/)[0]);
    return under(path, target) && (!found || target.length > found.length) ? target : found;
  }, undefined);
  return <div className="pac-frame" data-unit={unit}>
    <aside className="pac-side" aria-labelledby="pac-side-title">
      <details open>
        <summary id="pac-side-title">{section.title}</summary>
        <nav aria-label={`${section.title} pages`}>
          <ul>{section.links.map(([label, href]) => {
            const here = clean(href.split(/[?#]/)[0]) === current && !href.includes("?");
            return <li key={href + label}><a href={href} aria-current={here ? "page" : undefined}>{label}</a></li>;
          })}</ul>
        </nav>
      </details>
    </aside>
    <div className="pac-body">
      {children}
      <p className="pac-top"><a href="#main">Back to top</a></p>
    </div>
  </div>;
}
