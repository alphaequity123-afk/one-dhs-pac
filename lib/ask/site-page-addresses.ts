/**
 * Pages of this application that Ask reads as sources (lib/ask/site-pages.ts), by the slug their passage carries.
 * Kept apart from the passages themselves so the Ask box in the browser can open a source without loading them.
 */
export const SITE_PAGE_ADDRESSES: Readonly<Record<string, string>> = {
  "site-adsa-equity-goals": "/learn/equity-toolkit/goals",
  "site-team-discussion-kits": "/learn/leadership/team-kits",
};

/** Where a source that is one of the application's own pages opens. */
export function sitePageHref(slug: string): string | undefined {
  return Object.hasOwn(SITE_PAGE_ADDRESSES, slug) ? SITE_PAGE_ADDRESSES[slug] : undefined;
}
