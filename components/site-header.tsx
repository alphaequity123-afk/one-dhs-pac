"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { LearningReturn } from "./learning-return";
import "@/lib/ask/screen-context";
export function SiteHeader({ owner, short = "One DHS", name = "One DHS People, Access and Culture" }: { owner?: string; short?: string; name?: string }) {
  const path = usePathname();
  const links = [["Start", "/"], ["Ask", "/ask"], ["Learn", "/learn"], ["Library", "/library"]];
  return <><header className="decision-header"><a className="skip" href="#main">Skip to main content</a><div className="shell">
    <Link className="decision-brand" href="/" aria-label={name + " home"}><Image src="/images/dhs-logo.png" alt="Minnesota Department of Human Services" width={159} height={34} priority /><strong>{short}</strong></Link>
    <nav aria-label="Main navigation">{links.map(([label, href]) => <Link key={href} href={href} aria-current={(href === "/" ? path === href : path === href || path.startsWith(href + "/")) ? "page" : undefined}>{label}</Link>)}{owner && <Link href="/manage">Manage</Link>}</nav>
  </div></header><Suspense fallback={null}><LearningReturn /></Suspense></>;
}