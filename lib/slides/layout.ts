/**
 * The canvas's arithmetic for the mouse: snapping a dragged box to the 8-unit grid and to guides, and resizing a box
 * from one of its eight handles. Kept apart from the canvas so it can be tested without a browser.
 *
 * Guides are lines at the stage's edges and centre, and at other objects' edges and centres. A dragged box whose
 * left, centre or right (top, middle or bottom) comes within `SNAP_REACH` units of a guide jumps to it, and the guide
 * is shown. Otherwise the box's corner snaps to the grid. Holding Alt turns snapping off.
 *
 * Imports here are relative, so scripts can load this file with Node as it is.
 */
import { STAGE } from "./look.ts";

export type Box = { x: number; y: number; w: number; h: number };
export type Guide = { axis: "x" | "y"; at: number };
export type Handle = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";
export const HANDLES: Handle[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];

export const GRID = 8;
/** How near, in units, a box's edge or centre must come to a guide to jump to it. */
export const SNAP_REACH = 6;
/** The smallest a box is made by dragging a handle. */
export const LEAST = 8;

export const snapToGrid = (value: number, grid = GRID) => Math.round(value / grid) * grid;
const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), Math.max(low, high));

/** The lines a box can snap to: the stage's edges and centre, and each other box's edges and centre. */
export function guideLines(others: Box[], stage = { width: STAGE.width, height: STAGE.height }): { x: number[]; y: number[] } {
  const x = new Set([0, stage.width / 2, stage.width]);
  const y = new Set([0, stage.height / 2, stage.height]);
  for (const box of others) {
    x.add(box.x); x.add(box.x + box.w / 2); x.add(box.x + box.w);
    y.add(box.y); y.add(box.y + box.h / 2); y.add(box.y + box.h);
  }
  return { x: [...x], y: [...y] };
}

/** The nearest guide to any of a box's three lines on one axis, and how far to move to meet it. */
function nearest(start: number, size: number, lines: number[]): { shift: number; at: number } | null {
  let best: { shift: number; at: number } | null = null;
  for (const point of [start, start + size / 2, start + size]) {
    for (const line of lines) {
      const shift = line - point;
      if (Math.abs(shift) <= SNAP_REACH && (!best || Math.abs(shift) < Math.abs(best.shift))) best = { shift, at: line };
    }
  }
  return best;
}

/**
 * Where a dragged box lands: moved by (dx, dy) from where it started, snapped unless `free`, and kept inside `area`.
 * The guides it meets come back too, for the canvas to draw.
 */
export function snapMove(start: Box, dx: number, dy: number, others: Box[], area: Box, free = false): { box: Box; guides: Guide[] } {
  let x = start.x + dx, y = start.y + dy;
  const guides: Guide[] = [];
  if (!free) {
    const lines = guideLines(others);
    const nearX = nearest(x, start.w, lines.x), nearY = nearest(y, start.h, lines.y);
    if (nearX) { x += nearX.shift; guides.push({ axis: "x", at: nearX.at }); } else x = snapToGrid(x);
    if (nearY) { y += nearY.shift; guides.push({ axis: "y", at: nearY.at }); } else y = snapToGrid(y);
  }
  x = Math.round(clamp(x, area.x, area.x + area.w - start.w));
  y = Math.round(clamp(y, area.y, area.y + area.h - start.h));
  return { box: { x, y, w: start.w, h: start.h }, guides: guides.filter(guide => guide.axis === "x" ? [x, x + start.w / 2, x + start.w].includes(guide.at) : [y, y + start.h / 2, y + start.h].includes(guide.at)) };
}

/**
 * A box resized by dragging one handle by (dx, dy). Edges that move snap to the grid unless `free`. With `keepShape`,
 * a corner keeps the box's proportions (Shift, for pictures). The box stays inside `area` and at least `least` units.
 */
export function resizeFrom(start: Box, handle: Handle, dx: number, dy: number, area: Box, options: { free?: boolean; keepShape?: boolean; least?: number; leastHeight?: number } = {}): Box {
  const least = options.least ?? LEAST, leastHeight = Math.max(least, options.leastHeight ?? least);
  const snap = (value: number) => (options.free ? Math.round(value) : snapToGrid(value));
  let left = start.x, top = start.y, right = start.x + start.w, bottom = start.y + start.h;
  if (handle.includes("w")) left = clamp(snap(left + dx), area.x, right - least);
  if (handle.includes("e")) right = clamp(snap(right + dx), left + least, area.x + area.w);
  if (handle.includes("n")) top = clamp(snap(top + dy), area.y, bottom - leastHeight);
  if (handle.includes("s")) bottom = clamp(snap(bottom + dy), top + leastHeight, area.y + area.h);
  if (options.keepShape && handle.length === 2 && start.w > 0 && start.h > 0) {
    const ratio = start.w / start.h;
    const w = right - left;
    const h = Math.round(w / ratio);
    if (handle.includes("n")) top = Math.max(area.y, bottom - h); else bottom = Math.min(area.y + area.h, top + h);
    const fitted = Math.round((bottom - top) * ratio);
    if (handle.includes("w")) left = right - fitted; else right = left + fitted;
  }
  return { x: Math.round(left), y: Math.round(top), w: Math.round(right - left), h: Math.round(bottom - top) };
}
