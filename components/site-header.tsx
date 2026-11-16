"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useState } from "react";

const SECTIONS: Array<[string, string]> = [["Home", "/"], ["Your work", "/work"], ["Across DHS", "/areas"], ["Learn", "/learn"], ["Library", "/library"], ["Communities", "/library?collection=minnesota-communities"], ["Ask", "/ask"]];

export function SiteHeader({ owner }: { owner?: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  return <header className="site-header">
    <a className="skip" href="#main">Skip to main content</a>
    <div className="shell brand-row">
      <Link href="/" className="brand" aria-label="One DHS People, Access and Culture home">
        <Image className="agency-logo" src="/images/dhs-logo.png" width={319} height={68} alt="Minnesota Department of Human Services" priority />
        <span className="brand-name"><strong>One DHS</strong><span>People, Access and Culture</span></span>
      </Link>
      <div className="utilities">
        <Link className="tool" href="/ask" aria-current={pathname === "/ask" ? "page" : undefined}>Ask</Link>
        <Link className="tool" href="/library" aria-current={pathname === "/library" ? "page" : undefined}>Search</Link>
        {owner ? <Link className="tool" href="/manage">Manage</Link> : null}
        <button type="button" className="tool menu-button" aria-controls="site-nav" aria-expanded={open} onClick={() => setOpen(!open)}>Menu</button>
      </div>
    </div>
    <nav id="site-nav" aria-label="Program" className={`nav ${open ? "is-open" : ""}`}>
      <ul className="shell">{SECTIONS.map(([label, href]) => <li key={label}><Link href={href} aria-current={pathname === href ? "page" : undefined} onClick={() => setOpen(false)}>{label}</Link></li>)}</ul>
    </nav>
  </header>;
}
