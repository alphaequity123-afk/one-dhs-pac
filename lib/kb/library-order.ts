import { matchAcronyms, searchKeywordQuery } from "../search/acronyms";
import { keywordQuery } from "./text";

/**
 * What the Library searches for, and the order of its results (usability re-measure, 2026-12-21). Plain functions with
 * no database imports, so tests can use them directly.
 */

/**
 * The words the Library searches for. A program acronym also finds its full name (data/search/acronyms.json), so
 * "CADI" finds passages that say "Community Access for Disability Inclusion". Without an acronym the query is as before.
 */
export function libraryKeywordQuery(question: string): string {
  return matchAcronyms(question).length ? searchKeywordQuery(question, "any") : keywordQuery(question);
}
type Hit = { resourceId: string; parentId?: string | null };

/**
 * The program records an acronym names ("CADI" → the CADI waiver policy summary) come first, in the map's order, then
 * the ranked matches without repeating them.
 */
export function pinnedFirst<T extends Hit>(pinned: T[], ranked: T[], limit = 20): T[] {
  const seen = new Set(pinned.map(hit => hit.resourceId));
  return [...pinned, ...ranked.filter(hit => !seen.has(hit.resourceId))].slice(0, limit);
}

/**
 * A course comes before its own lessons. When a course and some of its lessons both match, a lesson can outrank the
 * course; the course is moved up to just before its first lesson, so a person opens the course and can start it.
 * Everything else keeps its rank.
 */
export function coursesBeforeLessons<T extends Hit>(hits: T[]): T[] {
  const byId = new Map(hits.map(hit => [hit.resourceId, hit]));
  const placed = new Set<string>();
  const ordered: T[] = [];
  for (const hit of hits) {
    const parent = hit.parentId ? byId.get(hit.parentId) : undefined;
    if (parent && !placed.has(parent.resourceId)) { placed.add(parent.resourceId); ordered.push(parent); }
    if (!placed.has(hit.resourceId)) { placed.add(hit.resourceId); ordered.push(hit); }
  }
  return ordered;
}

/** How many ranked matches the Library reads, so that folding lessons under their course still leaves a full list. */
export const LIBRARY_CANDIDATES = 60;
/** How many entries the Library lists, counting a course and its lessons as one. */
export const LIBRARY_LISTED = 20;

export type HitGroup<T> = { lead: T; parts: T[] };

/**
 * One entry for a course and its lessons (or a brief and its sections, or a guide and its pages), at the place its
 * best match earned. A course and its lessons could fill seven of the first ten places and push other answers below
 * them (search walk, 2026-12-22). A part whose parent is not among the matches leads its own entry, and later parts of
 * the same parent join it.
 */
export function groupParts<T extends Hit>(hits: T[], limit = LIBRARY_LISTED): HitGroup<T>[] {
  const groups = new Map<string, HitGroup<T>>();
  for (const hit of coursesBeforeLessons(hits)) {
    const key = hit.parentId ?? hit.resourceId;
    const group = groups.get(key);
    if (group) group.parts.push(hit); else groups.set(key, { lead: hit, parts: [] });
  }
  return [...groups.values()].slice(0, limit);
}
