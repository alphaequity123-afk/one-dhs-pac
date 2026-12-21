/**
 * Page visit totals (owner decision, 2026-12-21, reversing the ruling of 2026-12-09). The program counts how often each
 * page is opened, by month, so the owner and the One DSD Team can see which resources staff turn to. It counts pages,
 * never people: a count carries a page address and nothing else. No name, account, address, cookie, device, search
 * word or visit time is kept.
 */

/** The fewest visits the owner report shows for one page. Smaller counts are grouped, never listed. */
export const SMALLEST_SHOWN = 10;

/** Personal pages are never counted. */
const NOT_COUNTED = /^\/(?:api|manage|login|owner|journal|personal-settings|embedded-tools)(?:\/|$)/;

/** A published page address: lower-case words joined by hyphens, no query, no repeated slashes. */
export function tallyTarget(target: unknown): target is string {
  return typeof target === "string" && target.length <= 240 && /^\/(?:[a-z0-9][a-z0-9-]*(?:\/[a-z0-9][a-z0-9-]*)*)?$/.test(target) && !NOT_COUNTED.test(target);
}

/** A page address as the browser reports it, reduced to what may be counted: no query, no fragment, no trailing slash. */
export function countedTarget(pathname: unknown): string | null {
  if (typeof pathname !== "string" || !pathname.startsWith("/")) return null;
  const path = pathname.split(/[?#]/, 1)[0].toLowerCase().replace(/\/+$/, "") || "/";
  return tallyTarget(path) ? path : null;
}
