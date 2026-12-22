/**
 * What the application remembers between runs, in one small file in its own data folder (not the courses folder):
 * where courses are kept when that is not the usual place, the window's size and place, and the size of the text.
 */
import { join } from "node:path";
import { readJson, writeAtomic, type Files, disk } from "./atomic";

export type WindowPlace = { x?: number; y?: number; width: number; height: number; maximized?: boolean };
export type Settings = { coursesFolder?: string; window?: WindowPlace; zoom?: number };

const num = (value: unknown, least: number, most: number) => typeof value === "number" && Number.isFinite(value) && value >= least && value <= most ? value : undefined;

/** The settings a file holds, with anything that is not as expected left out. */
export function readSettings(value: unknown): Settings {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const raw = value as Record<string, unknown>, out: Settings = {};
  if (typeof raw.coursesFolder === "string" && raw.coursesFolder && raw.coursesFolder.length < 1000 && !raw.coursesFolder.includes("\0")) out.coursesFolder = raw.coursesFolder;
  const place = raw.window as Record<string, unknown> | undefined;
  if (place && typeof place === "object") {
    const width = num(place.width, 480, 10000), height = num(place.height, 360, 10000);
    if (width && height) out.window = { width: Math.round(width), height: Math.round(height), ...(num(place.x, -20000, 20000) !== undefined && num(place.y, -20000, 20000) !== undefined ? { x: Math.round(place.x as number), y: Math.round(place.y as number) } : {}), ...(place.maximized === true ? { maximized: true } : {}) };
  }
  const zoom = num(raw.zoom, -3, 5);
  if (zoom !== undefined) out.zoom = zoom;
  return out;
}

export function settingsFile(folder: string, fs: Files = disk) {
  const path = join(folder, "settings.json");
  let now: Settings = {};
  let line: Promise<unknown> = Promise.resolve();
  return {
    async load(): Promise<Settings> { now = readSettings(await readJson(path, fs).catch(() => undefined)); return now; },
    get: (): Settings => now,
    /** Keeps a change. Writes follow one another, each put in place in one step. */
    set(change: Partial<Settings>): Promise<void> {
      now = readSettings({ ...now, ...change });
      for (const key of Object.keys(change) as (keyof Settings)[]) if (change[key] === undefined) delete now[key];
      const snapshot = `${JSON.stringify(now, null, 2)}\n`;
      const next = line.then(() => writeAtomic(path, snapshot, fs), () => writeAtomic(path, snapshot, fs));
      line = next.catch(() => undefined);
      return next;
    },
  };
}
