import Image from "next/image";
import type { ReactNode } from "react";
import { heroImage4k } from "@/lib/hero-images";

/**
 * The photo header shared by the inner pages (owner design B, 2026-11-29): navy band, title and one short line beside
 * a picture chosen for that page, green line underneath. Without a page-specific picture, the header is text only. The fuller introduction stays available under "Read more". No words go on the picture.
 */
export function PageBand({ title, lead, image, children }: { title: ReactNode; lead: string; image?: string | null; children?: ReactNode }) {
  return <>
    <header className={image ? "pac-band" : "pac-band pac-band--text-only"}>
      <div className="pac-band-text">
        <h1>{title}</h1>
        {lead ? <p>{lead}</p> : null}
      </div>
      {image ? <Image className="pac-band-picture" src={heroImage4k(image)} alt="" width={1600} height={1000} sizes="(max-width: 800px) 100vw, 50vw" priority /> : null}
    </header>
    {children ? <details className="pac-more"><summary>Read more</summary>{children}</details> : null}
  </>;
}

/*
 * Owner rule, December 1, 2026: a photo that shows people must match the page's subject and the group it names.
 * Pages without a photo chosen for their own subject show the header without a picture. There is deliberately no
 * shared pool of stock photos to fall back on: rotating the same group photos across thousands of pages put
 * people of other backgrounds on pages about a specific community.
 */

/** One short line for under the title; the rest of the introduction goes under "Read more". */
export function splitLead(text: string | null | undefined): { lead: string; rest: string } {
  const clean = (text || "").replace(/\s+/g, " ").trim();
  if (clean.length <= 170) return { lead: clean, rest: "" };
  const m = clean.match(/^(.{25,170}?[.!?])\s+(.+)$/);
  if (m) return { lead: m[1], rest: m[2] };
  const cut = clean.slice(0, 150).replace(/\s+\S*$/, "");
  return { lead: cut + "…", rest: clean };
}
