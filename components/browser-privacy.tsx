"use client";

import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { isShared, onProfileChange } from "@/public/profile.js";

/** Drop in-memory editors and Ask messages on a shared-device switch, including other tabs. */
export function BrowserPrivacy({ children }: { children: ReactNode }) {
  const [cycle, setCycle] = useState(0);
  const path = usePathname();
  const first = useRef<string | null>(null);
  useEffect(() => {
    if (first.current !== null && first.current !== path && isShared()) setCycle(n => n + 1);
    first.current = path;
  }, [path]);
  useEffect(() => {
    let shared = isShared();
    const stop = onProfileChange(() => {
      if (shared !== isShared()) {
        shared = isShared();
        setCycle(n => n + 1);
      }
    });
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted && isShared()) setCycle(n => n + 1);
    };
    window.addEventListener("pageshow", restore);
    return () => { stop(); window.removeEventListener("pageshow", restore); };
  }, []);
  return <Fragment key={cycle}>{children}</Fragment>;
}
