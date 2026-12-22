import { unitId, type UnitId } from "./unit";

type Redirect = { source: string; destination: string; permanent: boolean };

/** The One DHS address of the department's equity analysis toolkit. */
export const DHS_EQUITY_TOOLKIT = "/r/dhs-equity-analysis-toolkit";

/**
 * The finished web copy of the course "DHS Equity Analysis Toolkit", served as files from public/equity-analysis-toolkit
 * on One DSD only. It is in no menu, site map or search: staff open it from a link they are sent
 * (docs/EQUITY-ANALYSIS-TOOLKIT-WEB-COPY.md).
 */
export const TOOLKIT_WEB_COPY = "/equity-analysis-toolkit";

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
  // The web copy of the course is for One DSD only, and public/ is shared by both builds. A redirect is applied before
  // a file in public/ is served, so wherever this code is built as One DHS the address and every file under it open
  // One DHS's own toolkit (proxy.ts does the same for the address written with percent signs; see inToolkitWebCopy
  // below). One DHS's own release branch holds neither the folder nor this rule; the folder must not go there without it.
  [`${TOOLKIT_WEB_COPY}/:path*`, "/learn/equity-toolkit"],
];

/**
 * One DSD only (2026-12-22): the short address of the course's web copy opens the course. Next.js does not serve
 * index.html for a folder in public/, and the course loads its files by relative addresses, which only work when the
 * page's own address is inside the folder. Temporary, like every rule here, so a browser never remembers it.
 */
const DSD_ONLY: Array<[string, string]> = [
  [TOOLKIT_WEB_COPY, `${TOOLKIT_WEB_COPY}/index.html`],
];

/**
 * Whether an address is the course's web copy or a file in it, however it is spelled. A redirect reads an address as
 * it is written. The file server also reads one written with percent signs ("%2D" for a hyphen, "%2F" for a slash),
 * so on One DHS proxy.ts asks this as well and sends such an address to the same toolkit page.
 */
export function inToolkitWebCopy(pathname: string): boolean {
  let path = pathname;
  try { path = decodeURIComponent(pathname); } catch { /* not a valid spelling: read it as written */ }
  const parts: string[] = [];
  for (const part of path.toLowerCase().split(/[\\/]+/)) {
    if (part === "..") parts.pop();
    else if (part && part !== ".") parts.push(part);
  }
  return `/${parts[0]}` === TOOLKIT_WEB_COPY;
}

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
  return "/learn/equity-toolkit";
}
