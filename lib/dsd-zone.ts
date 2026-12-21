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
 * once moved, whatever the list says. Steps 5 and 12 removed theirs on 2026-12-21: their addresses are redirects of this
 * application (lib/old-addresses.ts and the /one-dsd rule in proxy.ts). The last line (media and files shared by every
 * original page) goes at the switch-off, step 14.
 *
 * Two server-to-server calls reach the original application directly through DHS_DSD_ZONE_ORIGIN, not through this
 * list, and keep working whatever it holds: the community brief download (lib/downloads/community-brief.ts, its
 * /api/downloads/brief/<id>) and the large equity recordings (lib/media/protected-recordings.ts). They go at the
 * steps the plan names for them (section 3, Downloads; step 3).
 */
export const ORIGINAL_APPLICATION_GROUPS: ReadonlyArray<{ step: number; group: string; prefixes: readonly string[] }> = [
  { step: 2, group: "Ask's voice", prefixes: ["/api/ask/read-aloud", "/api/ask/voice", "/api/ask/transcribe", "/api/ask/export"] },
  { step: 6, group: "Small reference pages", prefixes: ["/understanding-dhs", "/approaches-to-equity", "/equity-framework", "/equity-policy", "/program", "/data/equity-baseline", "/employee-resource-groups", "/team-kits", "/learn/tribal-referral", "/support/right-person", "/support/directory", "/support/share-result", "/support/request", "/support/track"] },
  { step: 7, group: "Learn hub pages, learning paths and growth areas", prefixes: ["/learn/collections", "/learn/paths", "/learn/cultural-intelligence", "/learn/emotions-and-values", "/learn/diversity", "/learn/collaboration", "/learn/community-connections", "/learn/core-15", "/learn/engagement-resources", "/paths", "/growth", "/domains", "/areas/work"] },
  // /community-outreach/policies/<id> is answered by this application (step 4) before this line is consulted.
  { step: 8, group: "Community outreach", prefixes: ["/community-outreach"] },
  { step: 9, group: "CLAS and intercultural lessons", prefixes: ["/learn/clas", "/learn/intercultural"] },
  // The recordings themselves are under /learning, in the last line.
  { step: 10, group: "Self-directed player", prefixes: ["/learn/self-directed", "/learning/self-directed"] },
  // /practice/clas, /practice/requirements and three Amplify pages are sent first (beforeFiles, below) and also go at step 11.
  { step: 11, group: "Planning tools that keep drafts in the browser, and the assistant tools behind them", prefixes: ["/my-work", "/equity-review", "/api/analyze", "/api/tutor", "/api/ltss", "/api/practice"] },
  { step: 13, group: "Owner, team and contributor tools, and internal handlers", prefixes: ["/consultant", "/one-dsd-team", "/api/consultant", "/api/contribute", "/api/owner", "/api/page-edits", "/api/page-text", "/api/media", "/api/course-media", "/equity-workspace", "/api/equity-workspace", "/team-space", "/api/team-space", "/one-dsd/team", "/api/one-dsd", "/embedded-tools", "/api/leaders", "/api/offline", "/api/cron", "/api/connected", "/api/equity-analysis", "/api/program", "/api/intake", "/api/sp-clone-request", "/ask/study", "/home"] },
  { step: 14, group: "Media, downloads and page files every remaining original page uses", prefixes: ["/images", "/videos", "/audio", "/learning", "/learning-media", "/learning-pilots", "/legacy-one-dhs-media", "/documents", "/fonts", "/pdfjs", "/data/ltss", "/toolkit-work", "/api/downloads", "/api/learn", "/audio-player.html", "/internal-standalone.css", "/program-chrome.css", "/source-link-map.json", "/standalone-shell.css", "/standalone-shell.js", "/favicon.ico"] },
];

/**
 * Courses the original application publishes that this application does not hold yet: they were written after the
 * export the library was built from (data/kb/source/one-dsd-export.jsonl.gz). Step 4 sends every other old course
 * address to the course's library record (lib/legacy-addresses.ts); these 56 stay with the original application, sent
 * first (`beforeFiles`, below) so the step 4 routes do not answer them, until they are imported. The leadership
 * style pages link to the sixteen style courses (lib/leadership/styles/equity.ts). Checked on the live site on
 * 2026-12-21: each answers with its course page.
 */
export const COURSES_NOT_YET_IMPORTED: readonly string[] = [
  // Leadership styles and equity, one video course per style.
  "ls-01-authoritarian", "ls-02-laissez-faire", "ls-03-directive", "ls-04-transactional", "ls-05-procedural", "ls-06-charismatic",
  "ls-07-participative", "ls-08-transformational", "ls-09-adaptive-situational", "ls-10-empowering", "ls-11-shared", "ls-12-servant",
  "ls-13-coaching", "ls-14-ethical", "ls-15-transformative", "ls-16-inclusive",
  // Cultural navigation.
  "cn-building-a-navigator-role", "cn-culture-in-informed-choice", "cn-navigating-disability-services-with-a-family", "cn-navigators-and-system-change",
  "cn-sustaining-the-navigator", "cn-what-a-navigator-does", "cn-working-alongside-a-navigator",
  // Culture and well-being at work.
  "cw-everyday-norms", "cw-learning-organization", "cw-pace-pressure-decisions", "cw-sustainable-pace", "cw-trauma-informed-teams", "cw-workload-burnout",
  // Working through conflict.
  "bf-01-most-things-can-be-worked-out", "bf-02-the-first-conversation", "bf-03-say-what-happened", "bf-04-name-the-conflict-not-the-person",
  "bf-05-conflict-across-difference", "bf-06-asking-for-help", "bf-07-when-to-stop-and-route-it",
  // Culture, power and belonging in the organization.
  "cpn-01-understanding-organizational-culture", "cpn-02-how-culture-shapes-systems", "cpn-03-okun-framework-reflective-tool",
  "cpn-04-accessibility-disability-justice-culture", "cpn-05-building-cultures-of-belonging", "cpn-06-awareness-to-action",
  // Policy and law in practice.
  "gc-accessibility-barrier-remediation", "gc-accessibility-program-governance", "gc-affirmative-action-workforce-goals",
  "gc-civil-rights-federally-funded-programs", "gc-classification-pay-equity", "gc-disability-employment-goals", "gc-guardianship-supported-decisions",
  "gc-integration-mandate-practice", "gc-mhra-public-services", "gc-role-design-qualifications", "gc-workforce-change-equity", "gc-workforce-data-life-cycle",
  // The framework introduction.
  "wsc-01-what-this-framework-is",
  // Rebuilt in the original application after the export (every lesson's wording differs; wording check of
  // 2026-12-21): this application holds the earlier version, so the old address keeps the current one.
  "dc-s3-equity-vs-equality",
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
      // Courses this application does not hold yet (above); every other old course address is answered here (step 4).
      { source: `/courses/:course(${COURSES_NOT_YET_IMPORTED.join('|')})`, destination: `${base}/courses/:course` },
      { source: `/courses/:course(${COURSES_NOT_YET_IMPORTED.join('|')})/:path*`, destination: `${base}/courses/:course/:path*` },
    ],
    afterFiles: [],
    // `/x/:path*` matches `/x` itself and everything under it.
    fallback: originalApplicationPrefixes().map(prefix => ({ source: `${prefix}/:path*`, destination: `${base}${prefix}/:path*` })),
  };
}
