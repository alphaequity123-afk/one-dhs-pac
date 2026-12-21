/**
 * The addresses the original One DSD application still supplies, one line per migration step of
 * docs/ONE-CODEBASE-PLAN.md (section 4). Until 2026-12-21 the fallback sent every address this application did not
 * have to the original application; now only these do, and any other unknown address gets this application's own
 * "page not found".
 *
 * How to use it:
 * - A step that has moved its pages deletes its own line. Nothing else needs changing: a page this application has
 *   answers before the fallback is consulted, so a moved page takes over its address on its own.
 * - Rollback is the reverse: put the line back and redeploy.
 * - Each prefix covers the address itself and everything under it (`/courses` covers `/courses/x/y`), whole path
 *   segments only (`/program` does not cover `/program-foundation`).
 * - Lines may overlap; an address stays with the original application while any line still covers it. Where a
 *   broader line covers part of another step's ground, the comment says so.
 * - Before removing a line, run the address checklist and then
 *   `node scripts/one-codebase/address-checklist.mjs --uncovered <receipt.json>`: it lists every address the original
 *   application answers today that the remaining lines would no longer send it.
 *
 * Steps 1 and 3 have no line: step 1 is this list, and the media step 3 moves answers from this application first
 * once moved, whatever the list says. The last line (media and files shared by every original page) goes at the
 * switch-off, step 14.
 *
 * Two server-to-server calls reach the original application directly through DHS_DSD_ZONE_ORIGIN, not through this
 * list, and keep working whatever it holds: the community brief download (lib/downloads/community-brief.ts, its
 * /api/downloads/brief/<id>) and the large equity recordings (lib/media/protected-recordings.ts). They go at the
 * steps the plan names for them (section 3, Downloads; step 3).
 */
export const ORIGINAL_APPLICATION_GROUPS: ReadonlyArray<{ step: number; group: string; prefixes: readonly string[] }> = [
  { step: 2, group: "Ask's voice", prefixes: ["/api/ask/read-aloud", "/api/ask/voice", "/api/ask/transcribe", "/api/ask/export"] },
  { step: 4, group: "Old course, lesson, reading, library, resource, policy, share, podcast and search addresses", prefixes: ["/courses", "/c", "/ci", "/learn/readings", "/library", "/resources", "/community-outreach/policies", "/share", "/podcasts", "/source-reading", "/search"] },
  { step: 5, group: "One DHS follows One DSD (on One DSD most of these already forward)", prefixes: ["/leading", "/learn/leadership-styles", "/learn/sources", "/operationalizing-equity", "/explore", "/practice-guides", "/minnesota-agencies", "/administrations", "/collections", "/one-dsd/leadership", "/one-dsd/planning", "/one-dsd/programs", "/one-dsd/scenarios", "/one-dsd/plan", "/one-dsd/evidence"] },
  { step: 6, group: "Small reference pages", prefixes: ["/understanding-dhs", "/approaches-to-equity", "/equity-framework", "/equity-policy", "/program", "/data/equity-baseline", "/employee-resource-groups", "/team-kits", "/learn/tribal-referral", "/support/right-person", "/support/directory", "/support/share-result", "/support/request", "/support/track"] },
  // The CLAS and intercultural hubs (/learn/clas, /learn/intercultural) are step 7's; their lessons, job aids and the
  // CLAS collection moved at step 9 and answer from this application first.
  { step: 7, group: "Learn hub pages, learning paths and growth areas", prefixes: ["/learn/collections", "/learn/paths", "/learn/cultural-intelligence", "/learn/emotions-and-values", "/learn/diversity", "/learn/collaboration", "/learn/community-connections", "/learn/core-15", "/learn/engagement-resources", "/learn/clas", "/learn/intercultural", "/paths", "/growth", "/domains", "/areas/work"] },
  // Also covers /community-outreach/policies (step 4) until this line goes.
  { step: 8, group: "Community outreach", prefixes: ["/community-outreach"] },
  // The recordings themselves are under /learning, in the last line.
  { step: 10, group: "Self-directed player", prefixes: ["/learn/self-directed", "/learning/self-directed"] },
  // /practice/clas, /practice/requirements and three Amplify pages are sent first (beforeFiles, below) and also go at step 11.
  { step: 11, group: "Planning tools that keep drafts in the browser, and the assistant tools behind them", prefixes: ["/my-work", "/equity-review", "/api/analyze", "/api/tutor", "/api/ltss", "/api/practice"] },
  { step: 12, group: "Old bookmarks the original application forwards", prefixes: ["/blueprint", "/communities", "/contribute", "/guided-start", "/journeys", "/learn/introduction", "/learn/foundation", "/learn/systems", "/learn/application", "/learn/foundations", "/learn/intercultural-practice", "/learn/leadership-continuity", "/learn/orientation", "/learn/systems-practice", "/my-view", "/one-dsd-team", "/orientation", "/professional-support", "/program-foundation/legacy-resources", "/toolkit-studio"] },
  { step: 13, group: "Owner, team and contributor tools, and internal handlers", prefixes: ["/consultant", "/api/consultant", "/api/contribute", "/api/owner", "/api/page-edits", "/api/page-text", "/api/media", "/api/course-media", "/equity-workspace", "/api/equity-workspace", "/team-space", "/api/team-space", "/one-dsd/team", "/api/one-dsd", "/embedded-tools", "/api/leaders", "/api/offline", "/api/cron", "/api/connected", "/api/equity-analysis", "/api/program", "/api/intake", "/api/sp-clone-request", "/ask/study", "/home"] },
  { step: 14, group: "Media, downloads and page files every remaining original page uses", prefixes: ["/images", "/videos", "/audio", "/learning", "/learning-media", "/learning-pilots", "/legacy-one-dhs-media", "/documents", "/fonts", "/pdfjs", "/data/ltss", "/toolkit-work", "/api/downloads", "/api/learn", "/audio-player.html", "/internal-standalone.css", "/program-chrome.css", "/source-link-map.json", "/standalone-shell.css", "/standalone-shell.js", "/favicon.ico"] },
];

/** Every prefix still sent to the original application, without repeats. */
export function originalApplicationPrefixes(): string[] {
  return [...new Set(ORIGINAL_APPLICATION_GROUPS.flatMap(group => group.prefixes))];
}

/** Whether the fallback sends this path to the original application. Same rule as the rewrites below. */
export function suppliedByOriginal(pathname: string): boolean {
  return originalApplicationPrefixes().some(prefix => pathname === prefix || pathname.startsWith(prefix + "/"));
}

/** The agency app owns these routes; the original division program supplies the addresses listed above. */
export function dsdZoneRewrites(origin?: string) {
  if (!origin) return { beforeFiles: [], afterFiles: [], fallback: [] };
  const url = new URL(origin);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('DHS_DSD_ZONE_ORIGIN must be an HTTP(S) origin without credentials or a path.');
  }
  const base = url.origin;
  return {
    beforeFiles: [
      // These Amplify Equity pages live in the division program; without this the agency's Amplify route answers "not found".
      ...['ideas', 'co-leads', 'well-being'].map(page => ({ source: `/one-dsd/amplify/${page}`, destination: `${base}/one-dsd/amplify/${page}` })),
      { source: '/dsd-static/:path*', destination: `${base}/dsd-static/:path*` },
      { source: '/dsd-api/ask', destination: `${base}/api/ask` },
      // The Equity Analysis Toolkit links to these two planning tools, which the original app supplies; this app's own
      // /practice/[id] route would otherwise answer them with page not found (site health check 2026-11-22).
      ...['clas', 'requirements'].flatMap(id => [{ source: `/practice/${id}`, destination: `${base}/practice/${id}` }, { source: `/practice/${id}/:path*`, destination: `${base}/practice/${id}/:path*` }]),
    ],
    afterFiles: [],
    // `/x/:path*` matches `/x` itself and everything under it.
    fallback: originalApplicationPrefixes().map(prefix => ({ source: `${prefix}/:path*`, destination: `${base}${prefix}/:path*` })),
  };
}
