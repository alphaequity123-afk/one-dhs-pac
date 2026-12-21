import { REVIEW_TOOL_FILES } from "../equity-review/review-hub";
import type { UnitId } from "../unit";

type Redirect = { source: string; destination: string; permanent: boolean };

/**
 * Addresses of plan step 11 (docs/ONE-CODEBASE-PLAN.md) that the original application answered by forwarding, kept
 * so they open the same place now that the original no longer supplies them.
 *
 * - /equity-review/general and /hcbs open the two self-contained review tools, as the original did.
 * - /equity-review/toolkit opens the Equity Analysis Toolkit on both sites (One DHS already did, lib/unit-redirects.ts
 *   until now). The original's page there was the document-analysis workspace, which stays switched off (owner
 *   decision, plan question 4).
 * - /equity-review/data opened the consultant's data page; it still does (plan step 13 decides that page).
 * - One DHS: the original's "Learning for your work" and "Move your work" pages open Your work, as every other
 *   former My work address already does on One DSD (next.config.ts). Plans and notes stay in the same browser, so
 *   there is nothing to move.
 */
export function planningRedirects(unit: UnitId): Redirect[] {
  return [
    { source: "/equity-review/general", destination: REVIEW_TOOL_FILES.general, permanent: false },
    { source: "/equity-review/hcbs", destination: REVIEW_TOOL_FILES.hcbs, permanent: false },
    { source: "/equity-review/toolkit", destination: "/learn/equity-toolkit", permanent: false },
    { source: "/equity-review/data", destination: "/consultant/data", permanent: false },
    ...(unit === "dhs" ? ["/my-work/explore", "/my-work/transfer"].map(source => ({ source, destination: "/work", permanent: false })) : []),
  ];
}
