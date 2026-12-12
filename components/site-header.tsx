"use client";
import "@/lib/ask/screen-context";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";
import { LearningReturn } from "./learning-return";

const SECTIONS: Array<[string, string]> = [["Home", "/"], ["Your work", "/work"], ["Across DHS", "/areas"], ["Learn", "/learn"], ["Navigator", "/culture-navigator"], ["Workplace", "/one-dsd/workplace"], ["Leadership", "/learn/leadership"], ["Library", "/library"], ["Topics A–Z", "/topics"], ["Communities", "/minnesota-communities"]];
function navigation(short: string) {
  return SECTIONS.map(([label, href]) => {
    if (short === "One DSD" && href === "/areas") return ["Begin with equity", "/start"];
    if (short !== "One DSD" && href === "/minnesota-communities") return [label, "/library?collection=minnesota-communities"];
    return [label, href];
  });
}

export function SiteHeader({ owner, short = "One DHS", name = "One DHS People, Access and Culture" }: { owner?: string; short?: string; name?: string }) {
  // Load DSD hubs as documents so Next does not substitute the long-form RSC view.
  const HubLink = short === "One DSD" ? "a" : Link;
  const pathname = usePathname();
  // The menu remembers the page it was opened on, so moving to another page closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  return <><header className="site-header" data-unit={short === "One DSD" ? "dsd" : "dhs"}>
    <a className="skip" href="#main">Skip to main content</a>
    <div className="shell brand-row">
      <HubLink href="/" className="brand" aria-label={`${name} home`}>
        <Image className="agency-logo" src="/images/dhs-logo.png" width={319} height={68} alt="Minnesota Department of Human Services" priority />
        <span className="brand-name"><strong>{short}</strong><span>People, Access and Culture</span></span>
      </HubLink>
      <div className="utilities">
        <Link className="tool tool-primary" href="/ask" aria-current={pathname === "/ask" ? "page" : undefined}>Ask</Link>
        <HubLink className="tool" href="/library" aria-current={pathname === "/library" ? "page" : undefined}>Search</HubLink>
        {owner ? <Link className="tool" href="/manage">Manage</Link> : null}
        <button type="button" className="tool menu-button" aria-expanded={open} aria-controls="site-nav" onClick={() => setOpenOn(open ? null : pathname)}>Menu</button>
      </div>
    </div>
    {short === "One DSD" ? <nav className="dsd-quick-nav" aria-label="Main navigation"><ul className="shell">{[["Home", "/"], ["Your work", "/work"], ["Communities", "/minnesota-communities"], ["Leadership", "/learn/leadership"], ["Learn", "/learn"], ["Workplace", "/one-dsd/workplace"], ["Topics A–Z", "/topics"]].map(([label, href], index) => <li key={label} className={`dsd-quick-${index}`}><HubLink href={href} aria-current={pathname === href ? "page" : undefined}>{label}</HubLink></li>)}</ul></nav> : null}
    <nav id="site-nav" aria-label="Program" className={open ? "nav is-open" : "nav"}>
      <ul className="shell">{navigation(short).map(([label, href]) => <li key={label}><HubLink href={href} aria-current={pathname === href ? "page" : undefined}>{label}</HubLink></li>)}</ul>
    </nav>
  </header><Suspense fallback={null}><LearningReturn /></Suspense></>;
}
