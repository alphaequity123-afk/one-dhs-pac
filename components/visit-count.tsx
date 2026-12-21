"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Adds one to the monthly visit total of the page being shown (owner decision, 2026-12-21). Only the page address is
 * sent. Automated browsers (our own checks) are not counted.
 */
export function VisitCount() {
  const pathname = usePathname();
  useEffect(() => {
    if (!pathname || (navigator as Navigator & { webdriver?: boolean }).webdriver) return;
    void fetch("/api/visits", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ target: pathname }), keepalive: true }).catch(() => undefined);
  }, [pathname]);
  return null;
}
