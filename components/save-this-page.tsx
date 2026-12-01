"use client";

import { useEffect } from "react";

/**
 * Printed pages (owner, 2026-12-01): folded sections open while the page prints, and close again after.
 * It adds nothing to the page on screen; the owner asked for text and headings only, with no new controls.
 */
export function PageCopy() {
  useEffect(() => {
    let opened: HTMLDetailsElement[] = [];
    const before = () => { opened = [...document.querySelectorAll<HTMLDetailsElement>("main details:not([open])")]; opened.forEach(d => { d.open = true; }); };
    const after = () => { opened.forEach(d => { d.open = false; }); opened = []; };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => { window.removeEventListener("beforeprint", before); window.removeEventListener("afterprint", after); };
  }, []);
  return null;
}
