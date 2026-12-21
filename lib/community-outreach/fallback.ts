/**
 * Addresses the Community Outreach and Engagement pages link to that the original application still answers through
 * the fallback (lib/dsd-zone.ts), checked on both sites on 2026-12-21. They are plain links, not client-side
 * navigation, because their pages come from the other application. Remove an address when its own step moves it.
 */
export const FALLBACK_ADDRESSES: ReadonlySet<string> = new Set([
  "/equity-review/analyze",
  "/learn/cultural-intelligence",
  "/learn/community-connections",
  "/learn/tribal-referral",
  "/learn/water-we-swim-in",
  "/support/right-person",
  // One DSD's equity review hub; One DHS forwards it to /learn/equity-toolkit (next.config.ts).
  "/equity-review",
  "/documents/community-outreach/organizations-connected-with-the-disability-services-division.pdf",
  "/videos/practice/community-follow-up.mp4",
  "/videos/practice/community-follow-up.jpg",
]);

/** True when the address (without query or fragment) is answered by the original application. */
export function servedByFallback(href: string): boolean {
  const path = href.split(/[?#]/)[0];
  return FALLBACK_ADDRESSES.has(path) || /^\/community-outreach\/policies\/[^/]+$/.test(path);
}
