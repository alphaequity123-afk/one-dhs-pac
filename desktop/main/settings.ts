/**
 * What the application remembers between runs, in one small file in its own data folder (not the courses folder):
 * where courses are kept when that is not the usual place, the window's size and place, and the size of the text.
 */
import { join } from "node:path";
import { readJson, writeAtomic, type Files, disk } from "./atomic";

export type WindowPlace = { x?: number; y?: number; width: number; height: number; maximized?: boolean };
/** `coursesFolder` is set only when courses are kept somewhere other than the usual place; `lastFolder` is the folder last opened, wherever it was. */
export type Settings = { coursesFolder?: string; lastFolder?: string; window?: WindowPlace; zoom?: number };

const num = (value: unknown, least: number, most: number) => typeof value === "number" && Number.isFinite(value) && value >= least && value <= most ? value : undefined;

/** The settings a file holds, with anything that is not as expected left out. */
export function readSettings(value: unknown): Settings {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const raw = value as Record<string, unknown>, out: Settings = {};
  for (const name of ["coursesFolder", "lastFolder"] as const) { const path = raw[name]; if (typeof path === "string" && path && path.length < 1000 && !path.includes("\0")) out[name] = path; }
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
    /**
     * Keeps a change. Writes follow one another, each put in place in one step. What the application goes by (`get`)
     * changes only once the file holds it: a write that fails leaves both as they were.
     */
    set(change: Partial<Settings>): Promise<void> {
      const write = async () => {
        const next = readSettings({ ...now, ...change });
        for (const key of Object.keys(change) as (keyof Settings)[]) if (change[key] === undefined) delete next[key];
        await writeAtomic(path, `${JSON.stringify(next, null, 2)}\n`, fs);
        now = next;
      };
      const next = line.then(write, write);
      line = next.catch(() => undefined);
      return next;
    },
  };
}
