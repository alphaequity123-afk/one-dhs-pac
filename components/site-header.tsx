"use client";
import "@/lib/ask/screen-context";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { LearningReturn } from "./learning-return";

type StaffLink = [label: string, href: string];
const insideDsd: StaffLink = ["Inside DSD", "/one-dsd/amplify/inside-dsd"];

// These links cross between the full Next layout and compact, server-rendered hubs.
// A normal document request loads the hub and preserves its section fragment.
function staffLinks(division: boolean) {
  const main: StaffLink[] = [
    ["Home", "/"],
    ...(division ? [insideDsd] : []),
    ["Learn", "/learn"],
    ["Practice", "/one-dsd/workplace/practice"],
    ["Data and dashboards", "/work/equity-data"],
    ["Act", "/work"],
    ["Across DHS", division ? "/across-dhs" : "/areas"],
    ["Leadership", "/learn/leadership"],
    ["Workplace", "/one-dsd/workplace"],
    ["Communities", division ? "/minnesota-communities#directory" : "/community-briefs#directory"],
    ["Topics A–Z", "/topics"],
  ];
  const more: StaffLink[] = [
    ["Begin with equity", "/start"],
    ["Navigator", "/culture-navigator"],
    ["Library", "/library"],
    ["Audio library", "/audio-library"],
    ["Culture Calendar", "/calendar"],
    ["Support", "/support"],
    ["How to use this site", "/user-guide"],
  ];
  if (division) more.unshift(["One DSD Team", "/one-dsd/team"], ["Amplify Equity", "/one-dsd/amplify"]);
  return { main, more: division ? more.filter(([,url]) => !["/library","/audio-library"].includes(url)).map(([label,url]): StaffLink => [label === "Navigator" ? "Culture Navigator" : label,url]) : more };
}

export function SiteHeader({ owner, short = "One DHS", name = "One DHS People, Access and Culture" }: { owner?: string; short?: string; name?: string }) {
  const division = short === "One DSD";
  const { main, more } = staffLinks(division);
  const pathname = usePathname();
  const page = (href: string): "page" | undefined => pathname === href.split("#")[0] ? "page" : undefined;
  const item = ([label, href]: StaffLink, inRow = false) => (
    <li key={href} className={inRow && (division || href !== insideDsd[1]) ? "in-quick-row" : undefined}>
      <a href={href} aria-current={page(href)}>{label}</a>
    </li>
  );
  // The menu remembers the page it was opened on, so moving to another page closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const header = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const openedByPerson = useRef(false);
  // Opening the menu puts focus on its first link, so the next Tab continues inside the menu rather than through
  // whatever sits between the button and the menu. Escape closes it and returns focus to the Menu button, unless
  // the person has moved on to another part of the page.
  useEffect(() => {
    if (!open) return;
    if (openedByPerson.current) { openedByPerson.current = false; [...(header.current?.querySelectorAll<HTMLElement>("#site-nav a") ?? [])].find(link => link.offsetParent !== null)?.focus(); }
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpenOn(null);
      const active = document.activeElement;
      if (!active || active === document.body || header.current?.contains(active)) menuButton.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  return <><header ref={header} className="site-header staff-header" data-unit={division ? "dsd" : "dhs"}>
    <a className="skip" href="#main">Skip to main content</a>
    <div className="staff-wrap staff-row">
      <a href="/" className="staff-brand" aria-label={name + " home, Minnesota Department of Human Services"}>
        <Image className="staff-logo" src="/images/dhs-logo.png" width={319} height={68} alt="Minnesota Department of Human Services" priority />
        <span className="staff-name"><strong className="staff-title">{short}</strong><span>People, Access and Culture</span></span>
      </a>
      <div className="staff-tools">
        <a href="/audio-library" className="staff-listen" aria-current={page("/audio-library")}>Listen</a>
        <Link className="staff-ask" href="/ask" aria-current={page("/ask")}>Ask</Link>
        <a href="/library" aria-current={page("/library")}>Search</a>
        {owner ? <Link href="/manage">Manage</Link> : null}
        <button ref={menuButton} type="button" className="menu-button" aria-expanded={open} aria-controls="site-nav" onClick={() => { openedByPerson.current = !open; setOpenOn(open ? null : pathname); }}>Menu</button>
      </div>
    </div>
    <nav className="staff-primary" aria-label="Main navigation">
      <ul className="staff-wrap">{main.map(link => item(link))}</ul>
    </nav>
    <nav id="site-nav" aria-label="Program" className="staff-menu" hidden={!open}>
      <ul className="staff-wrap">{main.map(link => item(link, true))}{more.map(link => item(link))}</ul>
    </nav>
  </header><Suspense fallback={null}><LearningReturn /></Suspense></>;
}
