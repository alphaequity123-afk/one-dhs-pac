/**
 * Reading order: the one order in which the keyboard, screen readers, reading view, "Slide text" and the export meet
 * a slide's objects. The player draws objects in this order in the page, so tab order, screen-reader order and visual
 * order stay matched.
 *
 * The automatic order runs top to bottom, then left to right, treating objects whose tops are within 24 units as one
 * row. The objects of each panel come directly after the first button whose actions show that panel. Skipped objects
 * (decorative shapes and pictures, and anything marked "skip") are left out.
 *
 * An author may set their own order (`slide.readingOrder`). It must list every reachable object exactly once,
 * including the objects in panels; `checkReadingOrder` says what is missing, extra or repeated.
 *
 * Imports here are relative, so scripts can load this file with Node as it is.
 */
import type { ActionRule, Panel, Slide, SlideObject } from "./schema.ts";

/** Tops within this many units count as one row. */
export const ROW_TOLERANCE = 24;

/** Whether a picture's media item says it is decorative, for a picture that does not say so itself. */
export type MediaLookup = (mediaId: string) => { decorative?: true; alt?: string } | undefined;

/** Whether the keyboard and screen readers reach an object. */
export function isReachable(object: SlideObject, media?: MediaLookup): boolean {
  if (object.reading === "skip") return false;
  if (object.kind === "shape") return Boolean(object.description || object.paragraphs?.length);
  if (object.kind === "picture") {
    if (object.decorative) return false;
    if (object.alt) return true;
    return !media?.(object.media)?.decorative;
  }
  return true;
}

/** Objects sorted top to bottom, then left to right within a row. */
export function byPosition<T extends { box: { x: number; y: number } }>(objects: T[]): T[] {
  const sorted = [...objects].sort((a, b) => a.box.y - b.box.y || a.box.x - b.box.x);
  const rows: T[][] = [];
  for (const object of sorted) {
    const row = rows.at(-1);
    if (row && object.box.y - row[0].box.y <= ROW_TOLERANCE) row.push(object);
    else rows.push([object]);
  }
  return rows.flatMap(row => row.sort((a, b) => a.box.x - b.box.x || a.box.y - b.box.y));
}

/** The panels a button's actions show, in the order its actions name them. */
export function panelsOpenedBy(object: SlideObject): string[] {
  if (object.kind !== "button") return [];
  const ids: string[] = [];
  const add = (rules: ActionRule[]) => {
    for (const rule of rules) for (const action of [...rule.then, ...(rule.otherwise ?? [])]) if (action.do === "show-panel" && !ids.includes(action.panel)) ids.push(action.panel);
  };
  add(object.when);
  return ids;
}

/** The automatic reading order of a slide: the ids of every reachable object. */
export function automaticOrder(slide: Pick<Slide, "objects" | "panels">, media?: MediaLookup): string[] {
  const order: string[] = [];
  const placed = new Set<string>();
  const panels = new Map(slide.panels.map(panel => [panel.id, panel]));
  const place = (objects: SlideObject[]) => {
    for (const object of byPosition(objects)) {
      if (!isReachable(object, media)) continue;
      order.push(object.id);
      for (const id of panelsOpenedBy(object)) {
        const panel = panels.get(id);
        if (panel && !placed.has(id)) {
          placed.add(id);
          place(panel.objects);
        }
      }
    }
  };
  place(slide.objects);
  // A panel no button opens still has a place: after everything else. The checks list such a panel.
  for (const panel of slide.panels) {
    if (placed.has(panel.id)) continue;
    placed.add(panel.id);
    place(panel.objects);
  }
  return order;
}

export type OrderProblems = { missing: string[]; extra: string[]; repeated: string[] };

/** What is wrong with an author's own order: reachable objects it leaves out, ids it should not hold, and repeats. */
export function checkReadingOrder(slide: Pick<Slide, "objects" | "panels">, order: string[], media?: MediaLookup): OrderProblems {
  const reachable = new Set(automaticOrder(slide, media));
  const seen = new Set<string>();
  const problems: OrderProblems = { missing: [], extra: [], repeated: [] };
  for (const id of order) {
    if (seen.has(id)) { if (!problems.repeated.includes(id)) problems.repeated.push(id); continue; }
    seen.add(id);
    if (!reachable.has(id)) problems.extra.push(id);
  }
  for (const id of reachable) if (!seen.has(id)) problems.missing.push(id);
  return problems;
}

export const orderIsComplete = (problems: OrderProblems) => !problems.missing.length && !problems.extra.length && !problems.repeated.length;

/** The order a slide is read in: the author's own when it is complete, otherwise the automatic order. */
export function effectiveOrder(slide: Pick<Slide, "objects" | "panels" | "readingOrder">, media?: MediaLookup): string[] {
  if (slide.readingOrder && orderIsComplete(checkReadingOrder(slide, slide.readingOrder, media))) return [...slide.readingOrder];
  return automaticOrder(slide, media);
}

/** Every object on a slide, in its panel or on the base, with where it sits. */
export function slideObjects(slide: Pick<Slide, "objects" | "panels">): { object: SlideObject; panel: Panel | null }[] {
  return [...slide.objects.map(object => ({ object, panel: null })), ...slide.panels.flatMap(panel => panel.objects.map(object => ({ object, panel })))];
}

/**
 * How far an author's order is from the automatic one: the sum of how many places each object moved, divided by the
 * most it could be. 0 is the same order; 1 is fully reversed. The checks use it to suggest a second look.
 */
export function orderDistance(order: string[], automatic: string[]): number {
  const rank = new Map(automatic.map((id, i) => [id, i]));
  const n = order.length;
  if (n < 2) return 0;
  let moved = 0;
  order.forEach((id, i) => { moved += Math.abs(i - (rank.get(id) ?? i)); });
  const most = Math.floor(n * n / 2);
  return Math.round(moved / most * 100) / 100;
}
