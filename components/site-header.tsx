"use client";
import "@/lib/ask/screen-context";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { LearningReturn } from "./learning-return";
import { currentUnit } from "@/lib/unit";
import { MENU, MORE_PLACES } from "@/lib/menu";

export function SiteHeader({ owner, short = "One DHS", name = "One DHS People, Access and Culture" }: { owner?: string; short?: string; name?: string }) {
  // Load each application's own hubs as documents so Next does not substitute the long-form RSC view.
  const HubLink = short === currentUnit().short ? "a" : Link;
  const pathname = usePathname();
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
  return <><header ref={header} className="site-header">
    <a className="skip" href="#main">Skip to main content</a>
    <div className="shell brand-row">
      <HubLink href="/" className="brand">
        <Image className="agency-logo" src="/images/dhs-logo.png" width={319} height={68} alt="Minnesota Department of Human Services" priority />
        <span className="brand-name"><strong>{short}</strong><span>People, Access and Culture</span></span>
      </HubLink>
      <div className="utilities">
        <Link className="tool tool-primary" href="/ask" aria-current={pathname === "/ask" ? "page" : undefined}>Ask</Link>
        <HubLink className="tool" href="/library" aria-current={pathname === "/library" ? "page" : undefined}>Search</HubLink>
        {owner ? <Link className="tool" href="/manage">Manage</Link> : null}
        <button ref={menuButton} type="button" className="tool menu-button" aria-expanded={open} aria-controls="site-nav" onClick={() => { openedByPerson.current = !open; setOpenOn(open ? null : pathname); }}>Menu</button>
      </div>
    </div>
    {/* The nine places are always in view, on every page and in both applications. Menu adds the rest. */}
    <nav className="main-menu" aria-label="Main navigation"><ul className="shell">{MENU.map(([key, label, href]) => <li key={key}><HubLink href={href} aria-current={pathname === href ? "page" : undefined}>{label}</HubLink></li>)}</ul></nav>
    <nav id="site-nav" aria-label="More places" className={open ? "nav is-open" : "nav"}>
      <ul className="shell">{MORE_PLACES.map(([label, href]) => <li key={href}><HubLink href={href} aria-current={pathname === href ? "page" : undefined}>{label}</HubLink></li>)}</ul>
    </nav>
  </header><Suspense fallback={null}><LearningReturn /></Suspense></>;
}
