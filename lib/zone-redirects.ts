import libraryItems from "../data/library/legacy-ids.json";

type Redirect = { source: string; destination: string; permanent: boolean };

/** The original One DSD app's library item ids and the published resource (/r/<slug>) that carries each one here. */
export const LIBRARY_ITEMS: Readonly<Record<string, string>> = libraryItems;

/** Where a former library item address opens, or undefined when the item has no published resource here. */
export function libraryItemHref(id: string): string | undefined {
  return Object.hasOwn(LIBRARY_ITEMS, id) ? `/r/${LIBRARY_ITEMS[id]}` : undefined;
}

/**
 * Zone retirement, phase 2 part A (2026-12-07), both sites. Addresses from the original One DSD app that this
 * application now answers with a redirect, so the links no longer depend on the original app:
 *
 * - /library/<id> and /resources/<id> open the published resource for that item (data/library/legacy-ids.json,
 *   written by scripts/zone/library-redirect-map.mjs). An id that is not in the file still falls through to the
 *   original app, as before.
 * - /library/course-<id> and /c/<id> (and /c/<id>/<lesson>) open /courses/<id>, as in the original app. Course pages
 *   are pages of this application since phase 2 part B (courseRedirects below).
 * - /library/self-directed-<n> and /resources/self-directed-<n> open the self-directed course player, which the
 *   original app still serves.
 * - /resources opens the Library; /learn/readings/reading-068 (withdrawn) opens the readings list.
 *
 * Specific items come before the general /resources rule, which sends any other /resources/<id> to /library/<id>.
 */
/** Tribal courses are not published (owner decision 2026-11-29); as in the original app, their addresses open the referral page. */
export const TRIBAL_REFERRAL_COURSES = ["dc-l27-geographic-equity-rural-suburban-urban-and-triba", "dc-l41-government-to-government-relations-with-tribal-n", "dc-l42-leading-timely-and-meaningful-tribal-consultatio", "dc-s41-the-11-tribal-nations-in-minnesota", "dc-s49-tribal-data-sovereignty", "dc-s50-partnering-with-tribal-service-providers", "dc-t84-collaborating-with-tribal-nations-as-partners"];
/** The retired cultural intelligence workshop addresses open the cultural values course, as in the original app. */
export const RETIRED_WORKSHOP_COURSES = ["drive-cultural-intelligence-workshop", "cultural-intelligence-workshop", "cultural-intelligence-workshop-cohort-1", "verona-mitchell-training"];

/**
 * Zone retirement, phase 2 part B (2026-12-07), both sites: course addresses the original app answered with a redirect.
 * Course and lesson pages themselves are app/courses/[courseId] and app/courses/[courseId]/[lessonId], which also
 * send courses already published here to their /r/ page (lib/courses/catalog.ts).
 */
export function courseRedirects(): Redirect[] {
  return [
    ...TRIBAL_REFERRAL_COURSES.flatMap(id => [
      { source: `/courses/${id}`, destination: "/learn/tribal-referral", permanent: false },
      { source: `/library/course-${id}`, destination: "/learn/tribal-referral", permanent: false },
    ]),
    ...["dc-l94-equity-and-ethics-in-ai-and-automation", "dc-s99-responsible-use-of-ai-tools-at-work"].flatMap(id => [
      { source: `/courses/${id}`, destination: "/learn", permanent: false },
      { source: `/library/course-${id}`, destination: "/learn", permanent: false },
    ]),
    ...RETIRED_WORKSHOP_COURSES.map(id => ({ source: `/courses/${id}`, destination: "/courses/cv-understanding-your-lens", permanent: false })),
    { source: "/courses/self-directed-:number([FIA][0-2][0-9])", destination: "/learning/self-directed/index.html?course=:number", permanent: false },
    { source: "/courses", destination: "/learn?browse=all", permanent: false },
    { source: "/ci/:id", destination: "/courses/cultural-intelligence-:id", permanent: false },
  ];
}

export function zoneRedirects(): Redirect[] {
  const items = Object.entries(LIBRARY_ITEMS).flatMap(([id, slug]) => [
    { source: `/library/${id}`, destination: `/r/${slug}`, permanent: false },
    { source: `/resources/${id}`, destination: `/r/${slug}`, permanent: false },
  ]);
  return [
    ...items,
    ...courseRedirects(),
    { source: "/library/course-:id", destination: "/courses/:id", permanent: false },
    { source: "/library/self-directed-:number", destination: "/learning/self-directed/index.html?course=:number", permanent: false },
    { source: "/resources/self-directed-:number", destination: "/learning/self-directed/index.html?course=:number", permanent: false },
    { source: "/resources", destination: "/library", permanent: false },
    { source: "/resources/:path*", destination: "/library/:path*", permanent: false },
    { source: "/c/:id", destination: "/courses/:id", permanent: false },
    { source: "/c/:id/:lesson", destination: "/courses/:id/:lesson", permanent: false },
    { source: "/learn/readings/reading-068", destination: "/learn/readings", permanent: false },
  ];
}
