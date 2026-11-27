"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { LearningReturn } from "./learning-return";

const SECTIONS: Array<[string, string]> = [["Home", "/"], ["Your work", "/work"], ["Across DHS", "/areas"], ["Learn", "/learn"], ["Library", "/library"], ["Topics A–Z", "/topics"], ["Communities", "/minnesota-communities"], ["Ask", "/ask"]];

export function SiteHeader({ owner, short = "One DHS", name = "One DHS People, Access and Culture" }: { owner?: string; short?: string; name?: string }) {
  const pathname = usePathname();
  return <><header className="site-header">
    <a className="skip" href="#main">Skip to main content</a>
    <div className="shell brand-row">
      <Link href="/" className="brand" aria-label={`${name} home`}>
        <Image className="agency-logo" src="/images/dhs-logo.png" width={319} height={68} alt="Minnesota Department of Human Services" priority />
        <span className="brand-name"><strong>{short}</strong><span>People, Access and Culture</span></span>
      </Link>
      <div className="utilities">
        <Link className="tool" href="/ask" aria-current={pathname === "/ask" ? "page" : undefined}>Ask</Link>
        <Link className="tool" href="/library" aria-current={pathname === "/library" ? "page" : undefined}>Search</Link>
        {owner ? <Link className="tool" href="/manage">Manage</Link> : null}
      </div>
    </div>
    <nav id="site-nav" aria-label="Program" className="nav">
      <ul className="shell">{(short === "One DSD" ? SECTIONS.flatMap(item => item[1] === "/areas" ? [["Begin with equity", "/start"]] : item[1] === "/learn" ? [item, ["Workplace", "/one-dsd/workplace"], ["Leadership", "/learn/leadership"]] : item[1] === "/ask" ? [] : [item]) : SECTIONS).map(([label, href]) => <li key={label}><Link href={href} aria-current={pathname === href ? "page" : undefined}>{label}</Link></li>)}</ul>
    </nav>
  </header><Suspense fallback={null}><LearningReturn /></Suspense></>;
}
