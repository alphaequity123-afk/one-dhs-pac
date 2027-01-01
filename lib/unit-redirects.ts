import { unitId, type UnitId } from "./unit";

type Redirect = { source: string; destination: string; permanent: boolean };

/** The One DHS address of the department's equity analysis toolkit. */
export const DHS_EQUITY_TOOLKIT = "/r/dhs-equity-analysis-toolkit";

/**
 * One DHS only (2026-12-07): these addresses have no One DHS page in this application, so they used to fall through to
 * the original One DSD app (lib/dsd-zone.ts `fallback`), which shows One DSD branding. On One DHS they open the matching
 * One DHS page instead. One DSD keeps its pages.
 *
 * Phase 1 of retiring the original app (2026-12-07) moved the Equity Analysis Toolkit pages, the full culture calendar,
 * About and Site map into this application for both sites, so their redirects were removed. What remains is either
 * the One DSD equity review hub (/equity-review), which One DHS meets as the Equity Analysis Toolkit, or a One DSD page
 * whose One DHS counterpart is genuinely another page (/minnesota-communities, /program-foundation). /equity-policy has
 * had a page in this application since step 6 (2026-12-21); One DHS keeps opening the department's policy summary, as
 * before. /equity-review/toolkit opens the toolkit on both sites since step 11 (lib/planning/redirects.ts).
 */
const DHS_ONLY: Array<[string, string]> = [
  ["/equity-review", "/learn/equity-toolkit"],
  ["/equity-policy", "/r/department-of-human-services-equity-policy-policy-summary"],
  ["/minnesota-communities", "/library?collection=minnesota-communities"],
  ["/program-foundation", "/user-guide"],
];

/**
 * One DSD only (2027-01-01): the community briefs index is /minnesota-communities there. /community-briefs is the
 * One DHS address; on One DSD it returned "not found", which broke "Minnesota Communities" and "Find another
 * community brief" on every brief page. Those links now name the right page, and the old address still opens it.
 */
const DSD_ONLY: Array<[string, string]> = [
  ["/community-briefs", "/minnesota-communities"],
];

/** Addresses that open another page on both sites. */
const BOTH: Array<[string, string]> = [
  // /trainings has no page of its own; each training (/trainings/<id>) still opens directly.
  ["/trainings", "/learn"],
];

export function unitRedirects(unit: UnitId = unitId()): Redirect[] {
  const pairs = [...BOTH, ...(unit === "dhs" ? DHS_ONLY : DSD_ONLY)];
  return pairs.map(([source, destination]) => ({ source, destination, permanent: false }));
}

/** Where each site's Equity Analysis Toolkit link opens. Since phase 1 (2026-12-08) both sites have their own toolkit page. */
export function equityToolkitHref(_unit: UnitId = unitId()) {
  return "/learn/equity-toolkit/resources";
}
