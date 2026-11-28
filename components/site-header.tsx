"use client";
import "@/lib/ask/screen-context";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { LearningReturn } from "./learning-return";

const SECTIONS: Array<[string, string]> = [["Home", "/"], ["Your work", "/work"], ["Across DHS", "/areas"], ["Learn", "/learn"], ["Workplace", "/one-dsd/workplace"], ["Leadership", "/learn/leadership"], ["Library", "/library"], ["Topics A–Z", "/topics"], ["Communities", "/minnesota-communities"]];
function navigation(short: string) {
  return SECTIONS.map(([label, href]) => {
    if (short === "One DSD" && href === "/areas") return ["Begin with equity", "/start"];
    if (short !== "One DSD" && href === "/minnesota-communities") return [label, "/library?collection=minnesota-communities"];
    return [label, href];
  });
}

export function SiteHeader({ owner, short = "One DHS", name = "One DHS People, Access and Culture" }: { owner?: string; short?: string; name?: string }) {
  const pathname = usePathname();
  return <><header className="site-header">
    <a className="skip" href="#main">Skip to main content</a>
    <div className="agency-strip"><div className="shell"><span>Minnesota Department of Human Services</span><span>Staff learning and practice resource</span></div></div>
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
      <ul className="shell">{navigation(short).map(([label, href]) => <li key={label}><Link href={href} aria-current={pathname === href ? "page" : undefined}>{label}</Link></li>)}</ul>
    </nav>
  </header><Suspense fallback={null}><LearningReturn /></Suspense></>;
}
