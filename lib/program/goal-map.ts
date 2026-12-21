/**
 * The quiet goal map (BLUEPRINT.md, "The quiet goal map"). It ties each part of the application to the Aging and
 * Disability Services Administration goal(s) it serves, so the owner can see use goal by goal. It is internal: staff
 * never see goal labels on content. The goal titles live in data/equity-toolkit/equity-goals.json; this file adds only
 * the tags and a short "in your work" line for the landing band.
 *
 * Relative imports only: scripts/essentials/preview.ts runs the landing page under plain Node.
 */
import map from "../../data/program/goal-map.json" with { type: "json" };
import goalModel from "../../data/equity-toolkit/equity-goals.json" with { type: "json" };

export type Unit = "dsd" | "dhs";
export type GoalId = `equity-goal-${1 | 2 | 3 | 4 | 5 | 6}`;
/** "growth" is learning, teamwork, intercultural understanding and celebration; "general" serves the whole application. */
export type Tag = GoalId | "growth" | "general";
export type RouteEntry = {
  path: string;
  units: Unit[];
  kind: string;
  goals: Tag[];
  basis: "stated" | "inferred";
  evidence?: string;
  /** Matches only this address, never the pages under it. */
  exact?: boolean;
};

export const goalMap = map as unknown as {
  version: number;
  goals: Array<{ id: GoalId; inYourWork: string; adsaActions: string[] }>;
  extraTags: Array<{ id: "growth" | "general"; title: string }>;
  routes: RouteEntry[];
  sections: Array<{ name: string; units: Unit[]; goals: Tag[] }>;
  hubs: Record<string, Tag[]>;
  libraryPatterns: Array<{ match: string; goals: Tag[] }>;
  evalQuestions: { source: string; goals: Record<string, Tag[]> };
};

export const GOAL_IDS = goalModel.goals.map((goal) => goal.id) as GoalId[];
export const TAGS: Tag[] = [...GOAL_IDS, "growth", "general"];

/** The six goals in order, with their exact titles from equity-goals.json and the map's "in your work" line. */
export function sixGoals(): Array<{ id: GoalId; number: number; title: string; inYourWork: string }> {
  return goalModel.goals.map((goal) => ({
    id: goal.id as GoalId,
    number: goal.number,
    title: goal.title,
    inYourWork: goalMap.goals.find((entry) => entry.id === goal.id)?.inYourWork ?? "",
  }));
}

/** A tag's display name for the owner report. */
export function tagTitle(tag: Tag): string {
  return goalModel.goals.find((goal) => goal.id === tag)?.title ?? goalMap.extraTags.find((entry) => entry.id === tag)?.title ?? tag;
}

/** An address reduced to what the map keys on: no fragment, no trailing slash, lower case. The query is kept. */
function clean(path: string): string {
  const [beforeHash] = path.split("#", 1);
  const [pathname, query] = beforeHash.split("?", 2);
  const base = pathname.toLowerCase().replace(/\/+$/, "") || "/";
  return query ? `${base}?${query}` : base;
}

const fits = (entry: { units: Unit[] }, unit?: Unit) => !unit || entry.units.includes(unit);

/** Goals for a library or resource slug, from the first matching pattern. */
export function goalsForSlug(slug: string): Tag[] {
  const lower = slug.toLowerCase();
  return goalMap.libraryPatterns.find((pattern) => new RegExp(pattern.match).test(lower))?.goals ?? [];
}

/**
 * The goals an address serves: its own entry, else the nearest listed page above it, else (for a resource or library
 * item) the slug patterns. An address the map does not know returns an empty list.
 */
export function goalsFor(path: string, unit?: Unit): Tag[] {
  const full = clean(path);
  const routes = goalMap.routes.filter((entry) => fits(entry, unit));
  const exact = routes.find((entry) => entry.path === full) ?? routes.find((entry) => entry.path === full.split("?", 1)[0]);
  if (exact) return exact.goals;
  const bare = full.split("?", 1)[0];
  const item = /^\/(?:r|library)\/([a-z0-9][a-z0-9-]*)$/.exec(bare);
  if (item) {
    const fromSlug = goalsForSlug(item[1]);
    if (fromSlug.length) return fromSlug;
  }
  const parent = routes
    .filter((entry) => !entry.exact && entry.path !== "/" && !entry.path.includes("?") && bare.startsWith(entry.path + "/"))
    .sort((a, b) => b.path.length - a.path.length)[0];
  return parent?.goals ?? [];
}

/** Listed addresses that serve a goal. */
export function routesFor(tag: Tag, unit?: Unit): string[] {
  return goalMap.routes.filter((entry) => fits(entry, unit) && entry.goals.includes(tag)).map((entry) => entry.path);
}

/** Goals for a featured section by its name (lib/essentials/featured.ts). */
export function goalsForSection(name: string, unit?: Unit): Tag[] {
  return goalMap.sections.find((entry) => entry.name === name && fits(entry, unit))?.goals ?? [];
}

/** Goals for a landing hub by its view key (lib/essentials/content.ts). */
export function goalsForHub(view: string): Tag[] {
  return goalMap.hubs[view] ?? [];
}

/** Goals for a staff-feedback row: a page, a resource slug, or Ask. */
export function goalsForFeedback(context: string, target: string, unit?: Unit): Tag[] {
  if (context === "resource") return goalsForSlug(target);
  if (context === "ask") return goalsFor("/ask", unit);
  return goalsFor(target, unit);
}

export type GoalTotals = { tag: Tag | "unmapped"; thisMonth: number; lastMonth: number; helpful: number };

/**
 * Sums page totals and helpful-feedback submissions by goal for the owner report. A page tied to two goals counts
 * toward each, so the rows do not add up to the overall total. Pages the map does not know are summed as "unmapped".
 * Totals only: the caller shows any number under 10 as "Fewer than 10".
 */
export function totalsByGoal(
  visits: ReadonlyArray<{ unit: string; target: string; this_month: number; last_month: number }>,
  feedback: ReadonlyArray<{ unit: string; context: string; target: string; category: string; submissions: number }>,
): GoalTotals[] {
  const rows = new Map<Tag | "unmapped", GoalTotals>(
    [...TAGS, "unmapped" as const].map((tag) => [tag, { tag, thisMonth: 0, lastMonth: 0, helpful: 0 }]),
  );
  const unitOf = (value: string): Unit | undefined => (value === "dsd" || value === "dhs" ? value : undefined);
  for (const row of visits) {
    const tags = goalsFor(row.target, unitOf(row.unit));
    for (const tag of tags.length ? tags : ["unmapped" as const]) {
      const total = rows.get(tag)!;
      total.thisMonth += Number(row.this_month) || 0;
      total.lastMonth += Number(row.last_month) || 0;
    }
  }
  for (const row of feedback) {
    if (row.category !== "helpful") continue;
    const tags = goalsForFeedback(row.context, row.target, unitOf(row.unit));
    for (const tag of tags.length ? tags : ["unmapped" as const]) rows.get(tag)!.helpful += Number(row.submissions) || 0;
  }
  return [...rows.values()];
}
