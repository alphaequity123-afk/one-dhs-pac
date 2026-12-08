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
 *   themselves are still served by the original app until phase 2 part B.
 * - /library/self-directed-<n> and /resources/self-directed-<n> open the self-directed course player, which the
 *   original app still serves.
 * - /resources opens the Library; /learn/readings/reading-068 (withdrawn) opens the readings list.
 *
 * Specific items come before the general /resources rule, which sends any other /resources/<id> to /library/<id>.
 */
export function zoneRedirects(): Redirect[] {
  const items = Object.entries(LIBRARY_ITEMS).flatMap(([id, slug]) => [
    { source: `/library/${id}`, destination: `/r/${slug}`, permanent: false },
    { source: `/resources/${id}`, destination: `/r/${slug}`, permanent: false },
  ]);
  return [
    ...items,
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
