"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const FORMATS = [["pdf", "PDF"], ["docx", "Word"]] as const;
/** Pages that are tools or sign-ins, not reading, have no copy. */
const SKIP = /^\/(?:$|ask|search|manage|login|owner|share|embedded-tools)(?:\/|$)/;

/**
 * "Save this page" on every reading page (owner rule, 2026-12-01): a clean PDF or Word copy of the
 * page's own content. A page that already offers its own downloads keeps only those.
 */
export function PageCopy() {
  const path = usePathname() ?? "/";
  const [own, setOwn] = useState(true);
  useEffect(() => {
    const check = () => setOwn(Boolean(document.querySelector("main .downloads, main [aria-label^='Download or share'], main [aria-label^='Download this'], main [data-resource-download]")));
    check();
    const timer = window.setTimeout(check, 800);
    return () => window.clearTimeout(timer);
  }, [path]);
  // Printed pages show folded sections open, and return them as they were afterwards.
  useEffect(() => {
    let opened: HTMLDetailsElement[] = [];
    const before = () => { opened = [...document.querySelectorAll<HTMLDetailsElement>("main details:not([open])")]; opened.forEach(d => { d.open = true; }); };
    const after = () => { opened.forEach(d => { d.open = false; }); opened = []; };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => { window.removeEventListener("beforeprint", before); window.removeEventListener("afterprint", after); };
  }, []);
  if (SKIP.test(path) || own) return null;
  const href = (format: string) => `/api/downloads/page?path=${encodeURIComponent(path)}&format=${format}`;
  return <p className="shell page-copy" role="group" aria-label="Save a copy of this page">
    <span className="downloads-label">Save this page:</span>
    {FORMATS.map(([format, label]) => <a key={format} className="chip-button" href={href(format)} download>{label}</a>)}
  </p>;
}
