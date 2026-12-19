import Link from "next/link";

/** Owner decision 2026-11-22: navy footer with a thin DHS-green top line on every page. Each app lists its own pages. */
type FooterLink = { href: string; label: string };
const LINKS: Record<"dhs" | "dsd", { explore: FooterLink[]; help: FooterLink[] }> = {
  dhs: {
    explore: [
      { href: "/understanding-into-action", label: "Understanding into Action" },
      { href: "/learn", label: "Learn" },
      { href: "/one-dsd/workplace", label: "One DSD Workplace" },
      { href: "/learn/leadership", label: "Leadership" },
      { href: "/areas", label: "Across DHS" },
      { href: "/dhs-updates", label: "DHS news and providers" },
      { href: "/library", label: "Library" },
  { href: "/topics", label: "Browse topics" },
  { href: "/glossary", label: "Glossary" },
      { href: "/library?collection=minnesota-communities", label: "Communities" },
      { href: "/calendar", label: "Culture Calendar" },
      { href: "/audio-library", label: "Audio library" },
    ],
    help: [
      { href: "/work", label: "Your work" },
      { href: "/ask", label: "Ask a question" },
      { href: "/start", label: "Begin with equity" },
      { href: "/user-guide", label: "How to use this site" },
      { href: "/support", label: "Support" },
      { href: "/about", label: "About" },
      { href: "/site-map", label: "Site map" },
    ],
  },
  dsd: {
    explore: [
      { href: "/pathways/learn", label: "Learn through a situation" },
      { href: "/pathways/practice", label: "Practice with feedback" },
      { href: "/pathways/plan", label: "Plan a decision" },
      { href: "/pathways/act", label: "Build a draft" },
      { href: "/pathways/goals", label: "Six ADSA goals" },
      { href: "/understanding-into-action", label: "Understanding into Action" },
      { href: "/learn", label: "Learn" },
      { href: "/one-dsd/workplace", label: "One DSD Workplace" },
      { href: "/learn/leadership", label: "Leadership" },
      { href: "/library", label: "Library" },
  { href: "/topics", label: "Browse topics" },
  { href: "/glossary", label: "Glossary" },
      { href: "/minnesota-communities", label: "Communities" },
      { href: "/calendar", label: "Culture Calendar" },
      { href: "/dhs-updates", label: "DHS news and providers" },
      { href: "/audio-library", label: "Audio library" },
    ],
    help: [
      { href: "/equity-centered-practice", label: "Equity-centered practice" },
      { href: "/start", label: "Begin with equity" },
      { href: "/user-guide", label: "How to use this site" },
      { href: "/support", label: "Support" },
      { href: "/about", label: "About" },
      { href: "/program-foundation", label: "Program charter" },
      { href: "/site-map", label: "Site map" },
    ],
  },
};

export function SiteFooter({ unit, name, description }: { unit: "dhs" | "dsd"; name: string; description: string }) {
  const links = LINKS[unit];
  return <footer className="pac-footer">
    <div className="pac-footer-inner">
      <div className="pac-footer-brand"><strong>{name}</strong><p className="pac-footer-tagline">A place to learn, plan and act.</p><p>{description}</p></div>
      <nav aria-label="Explore"><details><summary>Explore more of the program</summary><ul>{links.explore.map(l => <li key={l.href}><Link href={l.href}>{l.label}</Link></li>)}</ul></details></nav>
      <nav aria-label="Help and program information"><details><summary>Help and information</summary><ul><li><Link href="/welcome">Program welcome</Link></li><li><Link href="/compare">Compare the two staff experiences</Link></li>{links.help.map(l => <li key={l.href}><Link href={l.href}>{l.label}</Link></li>)}</ul></details></nav>
    </div>
    <div className="pac-footer-base"><p>Gary Banks, Equity and Inclusion Operations Consultant</p></div>
  </footer>;
}
