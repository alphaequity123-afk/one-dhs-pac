/** Approved replacement images follow the original module identity, including its imported reading sections. */
export function resourceImage(legacyHref: string | null) {
  if (legacyHref === "/learn/water-we-swim-in/module-1") return {
    src: "/images/water/01.webp",
    alt: "Four colleagues of different backgrounds listen and talk around a meeting table in a daylight-filled office.",
  };
  if (legacyHref === "/learn/water-we-swim-in/module-2") return {
    src: "/images/water/02.webp",
    alt: "Three coworkers of different backgrounds share a thoughtful conversation beside a desk inside an office.",
  };
  return null;
}
