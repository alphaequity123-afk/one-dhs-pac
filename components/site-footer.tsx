import Link from "next/link";

/** Owner decision 2026-11-22: navy footer with a thin DHS-green top line on every page. Each app lists its own pages. */
type FooterLink = { href: string; label: string };
const LINKS: Record<"dhs" | "dsd", { explore: FooterLink[]; help: FooterLink[] }> = {
  dhs: {
    explore: [
      { href: "/understanding-into-action", label: "Understanding into Action" },
      { href: "/learn", label: "Learn" },
      { href: "/one-dsd/workplace/practice", label: "Practice" },
      { href: "/work", label: "Act" },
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
      { href: "/personal-settings", label: "Your name and privacy" },
    ],
  },
  dsd: {
    explore: [
      { href: "/understanding-into-action", label: "Understanding into Action" },
      { href: "/learn", label: "Learn" },
      { href: "/one-dsd/workplace/practice", label: "Practice" },
      { href: "/work", label: "Act" },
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
      { href: "/personal-settings", label: "Your name and privacy" },
    ],
  },
};

export function SiteFooter({ unit, name, description }: { unit: "dhs" | "dsd"; name: string; description: string }) {
  const links = LINKS[unit];
  return <footer className="pac-footer">
    <div className="pac-footer-inner">
      <div className="pac-footer-brand"><strong>{name}</strong><p className="pac-footer-tagline">A place to learn, practice and act.</p><p>{description}</p></div>
      <nav aria-label="Explore"><h2>Explore</h2><ul>{links.explore.map(l => <li key={l.href}>{l.label === "Practice" || l.label === "Act" || l.label === "Learn" ? <a href={l.href}>{l.label}</a> : <Link href={l.href}>{l.label}</Link>}</li>)}</ul></nav>
      <nav aria-label="Help and program information"><h2>Help and information</h2><ul>{links.help.map(l => <li key={l.href}><Link href={l.href}>{l.label}</Link></li>)}</ul></nav>
    </div>
    <div className="pac-footer-base"><p>Gary Banks, Equity and Inclusion Operations Consultant</p></div>
  </footer>;
}
