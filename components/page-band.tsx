import Image from "next/image";
import type { ReactNode } from "react";

/**
 * The photo header shared by the inner pages (owner design B, 2026-11-29): navy band, title and one short line beside
 * a picture, green line underneath. The fuller introduction stays available under "Read more". No words go on the picture.
 */
export function PageBand({ title, lead, image, children }: { title: ReactNode; lead: string; image: string; children?: ReactNode }) {
  return <>
    <header className="pac-band">
      <div className="pac-band-text">
        <h1>{title}</h1>
        <p>{lead}</p>
      </div>
      <Image className="pac-band-picture" src={image} alt="" width={1600} height={1000} sizes="(max-width: 800px) 100vw, 50vw" priority />
    </header>
    {children ? <details className="pac-more"><summary>Read more</summary>{children}</details> : null}
  </>;
}

const PICTURES = ["/images/home/learn.jpg", "/images/home/research.jpg", "/images/home/communities.jpg", "/images/home/apply-a-tool.jpg", "/images/home/water-we-swim-in.jpg", "/images/water/01.webp", "/images/water/02.webp"];

/** A steady picture for a page with none of its own: the same page always gets the same picture. */
export function bandPicture(seed: string) {
  let n = 0;
  for (const c of seed) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return PICTURES[n % PICTURES.length];
}

/** One short line for under the title; the rest of the introduction goes under "Read more". */
export function splitLead(text: string | null | undefined): { lead: string; rest: string } {
  const clean = (text || "").replace(/\s+/g, " ").trim();
  if (clean.length <= 170) return { lead: clean, rest: "" };
  const m = clean.match(/^(.{25,170}?[.!?])\s+(.+)$/);
  if (m) return { lead: m[1], rest: m[2] };
  const cut = clean.slice(0, 150).replace(/\s+\S*$/, "");
  return { lead: cut + "…", rest: clean };
}
