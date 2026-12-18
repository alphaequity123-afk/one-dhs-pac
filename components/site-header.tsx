"use client";
import "@/lib/ask/screen-context";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Suspense, useState, useRef } from "react";
import { LearningReturn } from "./learning-return";

import { currentSection, mainLinks, programLinks } from "@/lib/essentials/navigation";
import { recordings } from "@/lib/essentials/content";

import styles from "./dsd-navigation.module.css";

function DsdUtilitiesDialog({ id, label, items }: {
  id: string;
  label: string;
  items: readonly (readonly [string, string])[];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const media = id === "recordings";
  return <>
    <button className={media ? styles.media : styles.tool} type="button" aria-label={label}
      aria-haspopup="dialog" aria-controls={id} onClick={() => dialog.current?.showModal()}>
      {media && <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM10 8l6 4-6 4Z" /></svg>}
      <span>{label}</span>
    </button>
    <dialog ref={dialog} id={id} aria-labelledby={id + "-title"} className={styles.panel}
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        const box = event.currentTarget.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) event.currentTarget.close();
      }}>
      <div className={styles.heading}>
        <h2 id={id + "-title"}>{label}</h2>
        <button type="button" aria-label="Close" onClick={() => dialog.current?.close()}>×</button>
      </div>
      <nav aria-label={media ? "Recordings" : "Program"}>
        {items.map(([title, url]) => <a key={url} href={url}>{title}</a>)}
      </nav>
    </dialog>
  </>;
}

function DsdHeader({ owner, name, pathname }: { owner?: string; name: string; pathname: string }) {
  const active = currentSection(pathname);
  return <header className={styles.mast} data-unit="dsd">
    <a className={styles.skip} href="#main">Skip to main content</a>
    <div className={styles.top}>
      <a href="/" className={styles.brand} aria-label={name + " home"}>
        <Image unoptimized src="/essentials/logo.webp" width={340} height={72} alt="Minnesota Department of Human Services" priority />
        <span><b>One DSD</b>People, Access and Culture</span>
      </a>
      <div className={styles.tools}>
        <DsdUtilitiesDialog id="recordings" label="Watch and listen" items={recordings} />
        <a className={styles.tool} data-primary href="/ask" aria-current={pathname === "/ask" ? "page" : undefined}>Ask</a>
        <a className={styles.tool} href="/library" aria-label="Search One DSD" aria-current={pathname === "/library" ? "page" : undefined}>Search</a>
        {owner && <a className={styles.tool} href="/manage">Manage</a>}
        <DsdUtilitiesDialog id="program-menu" label="Menu" items={programLinks} />
      </div>
    </div>
    <nav aria-label="Main navigation" className={styles.navigation}>
      <div>{mainLinks.map(([label, url]) => <a key={url} href={url} aria-current={pathname === url ? "page" : active === url ? "true" : undefined}>{label}</a>)}</div>
    </nav>
  </header>;
}

const SECTIONS: Array<[string, string]> = [["Home", "/"], ["Your work", "/work"], ["Across DHS", "/areas"], ["Learn", "/learn"], ["Culture Navigator", "/culture-navigator"], ["Workplace", "/one-dsd/workplace"], ["Leadership", "/learn/leadership"], ["Library", "/library"], ["Topics A–Z", "/topics"], ["Communities", "/minnesota-communities"]];
function navigation(short: string) {
  return SECTIONS.map(([label, href]) => {
    if (short !== "One DSD" && href === "/minnesota-communities") return [label, "/library?collection=minnesota-communities"];
    return [label, href];
  });
}

export function SiteHeader({ owner, short = "One DHS", name = "One DHS People, Access and Culture" }: { owner?: string; short?: string; name?: string }) {
  // Use document navigation to enter the agency's lightweight pages.
  const HubLink = short === "One DHS" ? "a" : Link;
  const pathname = usePathname();
  // The menu remembers the page it was opened on, so moving to another page closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  if (short === "One DSD") return <><DsdHeader name={name} owner={owner} pathname={pathname} /><Suspense fallback={null}><LearningReturn /></Suspense></>;
  return <><header className="site-header" data-unit="dhs">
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

    <nav id="site-nav" aria-label="Program" className={open ? "nav is-open" : "nav"}>
      <ul className="shell">{navigation(short).map(([label, href]) => <li key={label}><HubLink href={href} aria-current={pathname === href ? "page" : undefined}>{label}</HubLink></li>)}</ul>
    </nav>
  </header><Suspense fallback={null}><LearningReturn /></Suspense></>;
}
