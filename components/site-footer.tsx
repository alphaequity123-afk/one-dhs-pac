import Link from "next/link";

/** Owner decision 2026-11-22: navy footer with a thin DHS-green top line on every page. Same markup and links as the original app's DsdProgramFooter. */
const EXPLORE = [
  { href: "/learn", label: "Learn" },
      { href: "/one-dsd/workplace", label: "One DSD Workplace" },
  { href: "/learn/leadership", label: "Leadership" },
  { href: "/library", label: "Library" },
  { href: "/topics", label: "Topics A–Z" },
  { href: "/glossary", label: "Glossary" },
  { href: "/minnesota-communities", label: "Communities" },
  { href: "/calendar", label: "Culture Calendar" },
  { href: "/dhs-updates", label: "DHS news and providers" },
  { href: "/audio-library", label: "Audio library" },
];
const HELP = [
  { href: "/equity-centered-practice", label: "Equity-centered practice" },
  { href: "/start", label: "Begin with equity" },
  { href: "/user-guide", label: "How to use this site" },
  { href: "/support", label: "Support" },
  { href: "/about", label: "About" },
  { href: "/program-foundation", label: "Program charter" },
  { href: "/site-map", label: "Site map" },
];

export function SiteFooter({ name, description }: { name: string; description: string }) {
  return <footer className="pac-footer">
    <div className="pac-footer-inner">
      <div className="pac-footer-brand"><strong>{name}</strong><p className="pac-footer-tagline">A place to learn, plan and act.</p><p>{description}</p></div>
      <nav aria-label="Explore"><h2>Explore</h2><ul>{EXPLORE.map(l => <li key={l.href}><Link href={l.href}>{l.label}</Link></li>)}</ul></nav>
      <nav aria-label="Help and program information"><h2>Help and information</h2><ul>{HELP.map(l => <li key={l.href}><Link href={l.href}>{l.label}</Link></li>)}</ul></nav>
    </div>
    <div className="pac-footer-base"><p>Property of Gary Banks</p></div>
  </footer>;
}
