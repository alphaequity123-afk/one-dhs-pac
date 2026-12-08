import { unitId, type UnitId } from "./unit";

type Redirect = { source: string; destination: string; permanent: boolean };

/** The One DHS address of the department's equity analysis toolkit. */
export const DHS_EQUITY_TOOLKIT = "/r/dhs-equity-analysis-toolkit";

/**
 * One DHS only (2026-12-07): these addresses have no page in this application, so they used to fall through to the
 * One DSD program (lib/dsd-zone.ts `fallback`), which shows One DSD branding. On One DHS they open the matching
 * One DHS page instead. One DSD keeps the program's pages. /minnesota-communities/prepare and /assumptions are pages
 * of this application and are not listed, so they keep working on both sites.
 */
const DHS_ONLY: Array<[string, string]> = [
  ["/learn/equity-toolkit/goals", "/r/putting-three-adsa-equity-goals-into-practice"],
  ["/learn/equity-toolkit", DHS_EQUITY_TOOLKIT],
  ["/learn/equity-toolkit/:path*", DHS_EQUITY_TOOLKIT],
  ["/equity-review", DHS_EQUITY_TOOLKIT],
  ["/equity-review/toolkit", DHS_EQUITY_TOOLKIT],
  ["/equity-policy", "/r/department-of-human-services-equity-policy-policy-summary"],
  ["/minnesota-communities", "/library?collection=minnesota-communities"],
  ["/minnesota-communities/calendar", "/calendar"],
  ["/about", "/user-guide"],
  ["/program-foundation", "/user-guide"],
  ["/site-map", "/user-guide"],
];

/** Addresses that open another page on both sites. */
const BOTH: Array<[string, string]> = [
  // /trainings has no page of its own; each training (/trainings/<id>) still opens directly.
  ["/trainings", "/learn"],
];

export function unitRedirects(unit: UnitId = unitId()): Redirect[] {
  const pairs = [...BOTH, ...(unit === "dhs" ? DHS_ONLY : [])];
  return pairs.map(([source, destination]) => ({ source, destination, permanent: false }));
}

/** Where each site's Equity Analysis Toolkit link opens: the One DSD program's toolkit, or the department's toolkit on One DHS. */
export function equityToolkitHref(unit: UnitId = unitId()) {
  return unit === "dsd" ? "/learn/equity-toolkit" : DHS_EQUITY_TOOLKIT;
}
