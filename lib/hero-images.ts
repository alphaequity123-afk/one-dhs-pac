import image4k from "./image-4k-map.json";
/** Larger derivatives of the approved images. The originals remain available. */
const HERO_4K: Record<string, string> = image4k;

export function heroImage4k(src: string): string {
  return HERO_4K[src] ?? src;
}
