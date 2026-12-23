/**
 * Where a program's window opens, and what is remembered of it. Both programs use this (shell.ts).
 */
import type { WindowPlace } from "./settings";

export type Area = { x: number; y: number; width: number; height: number };
export type Asked = { x?: number; y?: number; width: number; height: number };

/** The size of the window the first time a program is opened. */
const FIRST = { width: 1280, height: 860 };
/** Windows may move a window's edge by this much when it draws a place on a screen whose scale is not a whole number. */
const ROUNDING = 2;

/**
 * The place to ask for: the one that was kept, while enough of the window is on a screen to take hold of it, and a size
 * no larger than that screen. Without such a place the system chooses one, on the main screen.
 */
export function placeToAsk(kept: WindowPlace | undefined, screens: readonly Area[], main: Area): Asked {
  const { x, y } = kept ?? {}, size = { width: kept?.width ?? FIRST.width, height: kept?.height ?? FIRST.height };
  const there = x === undefined || y === undefined ? undefined
    : screens.find(area => x < area.x + area.width - 80 && x + size.width > area.x + 80 && y >= area.y - 10 && y < area.y + area.height - 80);
  const screen = there ?? main, width = Math.min(size.width, screen.width), height = Math.min(size.height, screen.height);
  if (!there) return { width, height };
  // A window as wide or as high as its screen starts at that screen's edge.
  return { x: width < screen.width ? x : screen.x, y: height < screen.height ? y : screen.y, width, height };
}

/**
 * The place to keep: the window's own, with each number the person has not changed kept as it was asked for. Where the
 * screen's scale is not a whole number, Windows makes a window a few points larger than it was asked to be (3 to 5 at
 * 225 percent), and a window kept as it was made was that much larger each time the program was opened.
 */
export function placeToKeep(asked: Asked, made: Area, now: Area): Area {
  const same = (key: keyof Area) => Math.abs(now[key] - made[key]) <= ROUNDING ? asked[key] ?? now[key] : now[key];
  return { x: same("x"), y: same("y"), width: same("width"), height: same("height") };
}
