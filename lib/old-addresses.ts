import { leadershipStyles } from "./leadership/styles";
import { byUnit, type UnitId } from "./unit";

/**
 * Old addresses that open a page of this application on both sites (docs/ONE-CODEBASE-PLAN.md, steps 5 and 12).
 * Before 2026-12-21 the original application answered them: on One DHS with its old pages, and on both sites with the
 * redirect rules in its own next.config.ts. Each list below now answers first, from next.config.ts.
 */

type Redirect = { source: string; destination: string; permanent: boolean };

/** Where a former course, path or collection hub opens. One DSD lists collections and paths under "Find courses" on
 * Learn; One DHS lists its learning pathways on Learn and its collections in the Library. */
function hubs(unit: UnitId) {
  return {
    paths: byUnit({ dsd: "/learn#find-courses", dhs: "/learn#tasks" }, unit),
    collections: byUnit({ dsd: "/learn#find-courses", dhs: "/library" }, unit),
    courses: "/learn?browse=all",
    // One DHS's practice home is Tools for your work (app/practice/page.tsx); One DSD chose Learn (2026-11-22).
    practiceGuides: byUnit({ dsd: "/learn", dhs: "/learn/tools" }, unit),
  };
}

/** The address and everything under it. */
const withChildren = (from: string, to: string): Redirect[] => [
  { source: from, destination: to, permanent: false },
  { source: `${from}/:path*`, destination: to, permanent: false },
];

/** The six styles the original leadership styles module had, each a page of this application's styles guide. */
const ORIGINAL_STYLES = ["adaptive-situational", "directive", "procedural", "servant", "transactional", "transformative"];

/**
 * Step 5, One DHS follows One DSD (owner, question 2: yes). One DSD decided these on 2026-11-22 ("one place for each
 * kind of thing; old addresses open that place"); both sites now do the same, with a One DHS page where One DSD's is
 * not the right one there. The former /one-dsd program sections open Begin with equity from proxy.ts.
 */
export function oneDsdConsolidation(unit: UnitId): Redirect[] {
  const home = hubs(unit);
  const styles = ORIGINAL_STYLES.filter(slug => leadershipStyles.some(style => style.slug === slug));
  return [
    // The former One DSD front page. Both sites still handed it out, One DHS under the wrong name.
    { source: "/home", destination: "/", permanent: false },
    ...withChildren("/leading", "/learn/leadership"),
    // Each style the original described opens its page in the styles guide; the module's other pages open the guide.
    { source: `/learn/leadership-styles/:style(${styles.join("|")})`, destination: "/learn/leadership/styles/:style", permanent: false },
    ...withChildren("/learn/leadership-styles", "/learn/leadership/styles"),
    ...withChildren("/learn/sources", "/library"),
    ...withChildren("/operationalizing-equity", "/learn"),
    ...withChildren("/explore", "/learn"),
    ...withChildren("/practice-guides", home.practiceGuides),
    ...withChildren("/minnesota-agencies", "/library"),
    ...withChildren("/administrations", "/library"),
    ...withChildren("/communities", "/minnesota-communities"),
    // Learn is the one home for courses: the hub pages move; each course, path and collection page stays.
    { source: "/learn/paths", destination: home.paths, permanent: false },
    { source: "/learn/collections", destination: home.collections, permanent: false },
    { source: "/collections", destination: home.collections, permanent: false },
    { source: "/courses", destination: home.courses, permanent: false },
    // My work is a duplicate of Your work. Its two plan tools are not duplicates: course pages and the program
    // charter link to them (smoke report 2026-12-20, bug 8), so they are this application's own pages since step 11
    // (app/my-work/plan, app/my-work/action-plan). Everything else opens Your work on both sites; drafts people kept
    // on the original reflection and decision-record pages are offered to the journal (lib/legacy-notes.ts).
    { source: "/my-work", destination: "/work", permanent: false },
    { source: "/my-work/:path((?!plan(?:/|$)|action-plan(?:/|$)).*)", destination: "/work", permanent: false },
  ];
}

/**
 * Step 12, old bookmarks: the redirect rules of the original application's next.config.ts whose destinations this
 * application has. Left out: the rule that guards the original address, the ten owner-workspace rules (retired with
 * step 13; /practice/* is this application's own route), the old course, lesson, library, resource and reading
 * addresses (step 4), and the self-directed data files (lib/media/self-directed.ts). Destinations that were themselves
 * redirected open the final page directly.
 */
export function oldBookmarks(unit: UnitId): Redirect[] {
  const home = hubs(unit);
  const pairs: Array<[string, string]> = [
    ["/blueprint", "/about"],
    ["/contribute", "/support"],
    ["/contribute/:path*", "/support"],
    ["/professional-support", "/support"],
    ["/guided-start", "/start"],
    ["/toolkit-studio", "/learn/equity-toolkit"],
    ["/toolkit-studio/:path*", "/learn/equity-toolkit"],
    ["/one-dsd/team/learning-lab", "/one-dsd/team"],
    ["/my-view", "/work"],
    ["/program-foundation/legacy-resources", "/library"],
    ["/program/foundation", "/program/what-informs"],
    // Orientation is the "New to DSD" opening of Begin with equity.
    ["/orientation", "/start#new-to-dsd"],
    ["/learn/orientation", "/start#new-to-dsd"],
    ["/learn/introduction", "/start#new-to-dsd"],
    // The six learning stages, retired for levels on the original Learning paths page, open the learning paths.
    ...["/learn/foundation", "/learn/foundations", "/learn/intercultural-practice", "/learn/application", "/learn/systems",
      "/learn/systems-practice", "/learn/leadership-continuity", "/paths", "/journeys"].map(from => [from, home.paths] as [string, string]),
    ["/journeys/:journeyId", "/learn/paths/:journeyId"],
    ["/paths/:id", "/practice/:id"],
    // The Water We Swim In opens its practical reflection replacement (owner, 2026-11-26), media addresses included.
    ["/learning/water-we-swim-in/:path*", "/one-dsd/workplace/water-we-swim-in"],
    ["/videos/water-foundation/:path*", "/one-dsd/workplace/water-we-swim-in"],
  ];
  return pairs.map(([source, destination]) => ({ source, destination, permanent: false }));
}

/**
 * Step 4: the retired three-year plan's documents open the program's logic model, as the original application did.
 * Its other planning documents under /library are served as files (lib/media/original-files.ts); every other old
 * course, lesson, reading, library, policy and share address is answered by the routes of lib/legacy-addresses.ts.
 */
export function oldLibraryFiles(): Redirect[] {
  return [{ source: "/library/one-dsd-planning/One_DSD_Three_Year_Implementation_Plan.:ext(html|docx|pdf|txt)", destination: "/program/model", permanent: false }];
}
