"use client";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { sectionMenu } from "@/lib/dhs-style/section-menu";

/** The page with its section menu beside it, as on the DHS page (lib/dhs-style/section-menu.ts). */
export function SectionFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname() || "/";
  // An address that points inside a closed plus-sign section opens it.
  useEffect(() => {
    const open = () => {
      let id = "";
      try { id = decodeURIComponent(window.location.hash.slice(1)); } catch { return; }
      const target = id ? document.getElementById(id) : null;
      if (!target) return;
      let closed = false;
      for (let node: Element | null = target; node; node = node.parentElement) if (node instanceof HTMLDetailsElement && !node.open) { node.open = true; closed = true; }
      if (closed) target.scrollIntoView({ block: "start" });
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, [pathname]);
  const menu = sectionMenu(pathname);
  if (!menu) return <>{children}</>;
  return <div className="dhs-frame">
    <div className="dhs-frame-body">{children}</div>
    {/* Hubs are documents of their own, so the menu uses ordinary links. */}
    <nav className="dhs-menu" aria-label={`${menu.title} pages`}>
      <p className="dhs-menu-title"><a href={menu.href}>{menu.title}</a></p>
      <ul>{menu.links.map(([label, href]) => <li key={href}><a href={href} aria-current={href === pathname ? "page" : undefined}>{label}</a></li>)}</ul>
    </nav>
  </div>;
}
