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
