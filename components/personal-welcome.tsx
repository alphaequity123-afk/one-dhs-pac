"use client";

import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { isShared, onProfileChange, rememberPlace, welcome } from "@/public/profile.js";
import type { UnitId } from "@/lib/unit";

/** The welcome on the home page. It renders nothing on the server, so nothing personal is ever in the page's HTML. */
export function PersonalWelcome({ unit }: { unit: UnitId }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => root.current ? welcome(root.current, unit) : undefined, [unit]);
  return <div ref={root} data-private="" />;
}

/** On a personal device that chose it, remember the last page opened, by its address and title only. */
export function PlaceKeeper({ unit }: { unit: UnitId }) {
  const path = usePathname();
  useEffect(() => {
    // Wait for the new page's title.
    const timer = window.setTimeout(() => rememberPlace(unit, path, document.title), 600);
    return () => window.clearTimeout(timer);
  }, [path, unit]);
  return null;
}

/** Drop in-memory editors and Ask messages when this browser switches to shared use, including from other tabs. */
export function BrowserPrivacy({ unit, children }: { unit: UnitId; children: ReactNode }) {
  const [cycle, setCycle] = useState(0);
  const path = usePathname();
  const first = useRef<string | null>(null);
  useEffect(() => {
    if (first.current !== null && first.current !== path && isShared(unit)) setCycle(n => n + 1);
    first.current = path;
  }, [path, unit]);
  useEffect(() => {
    let shared = isShared(unit);
    const stop = onProfileChange(() => {
      const now = isShared(unit);
      // Only a switch to shared use drops what is open; nothing needs dropping on the way back.
      if (now && !shared) setCycle(n => n + 1);
      shared = now;
    }, unit);
    const restore = (event: PageTransitionEvent) => { if (event.persisted && isShared(unit)) setCycle(n => n + 1); };
    window.addEventListener("pageshow", restore);
    return () => { stop(); window.removeEventListener("pageshow", restore); };
  }, [unit]);
  return <Fragment key={cycle}>{children}</Fragment>;
}
