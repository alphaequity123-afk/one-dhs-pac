"use client";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { currentLink, sectionFor } from "@/lib/essentials/sections";

/**
 * The hybrid page frame (owner, 2026-12-15): the app's lesson page blended with the OCDR
 * (Office of Collaboration and Dispute Resolution) layout. Inner pages get a white sidebar of the
 * section's pages beside the content and a "Back to top" link. Home and pages that already carry
 * their own side navigation keep the original layout.
 */
export function SectionFrame({ unit, children }: { unit: string; children: ReactNode }) {
  const path = usePathname() || "/";
  const section = sectionFor(path);
  if (!section) return <>{children}</>;
  const current = currentLink(section, path);
  return <div className="pac-frame" data-unit={unit}>
    <aside className="pac-side" aria-labelledby="pac-side-title">
      <details open>
        <summary id="pac-side-title">{section.title}</summary>
        <nav aria-label={`${section.title} pages`}>
          <ul>{section.links.map(([label, href]) =>
            <li key={href + label}><a href={href} aria-current={!href.includes("?") && href.split("#")[0].replace(/\/$/, "") === current ? "page" : undefined}>{label}</a></li>)}</ul>
        </nav>
      </details>
    </aside>
    <div className="pac-body">
      {children}
      <p className="pac-top"><a href="#main">Back to top</a></p>
    </div>
  </div>;
}
