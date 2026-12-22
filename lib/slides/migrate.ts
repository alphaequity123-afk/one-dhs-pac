/**
 * Opening a slide course file saved by any version of the format. Version 1 is the first and current version, so it
 * opens as it is. When a later version changes the format in a way older files do not fit, it raises VERSION in
 * schema.ts and adds one step here that turns a file of the version before into the new one. Files are upgraded on
 * open, one step at a time, and then checked.
 *
 * Imports here are relative, so scripts can load this file with Node as it is.
 */
import { checkSlideFile, FORMAT, VERSION, type SlideCourseFile } from "./schema.ts";

type Upgrade = (file: Record<string, unknown>) => Record<string, unknown>;

/** Step n turns a file of version n into version n + 1. None yet: version 1 is current. */
export const UPGRADES: Record<number, Upgrade> = {};

export type Opened =
  | { ok: true; file: SlideCourseFile; upgradedFrom?: number }
  | { ok: false; problems: string[] };

/** A file brought up to the current version, without checking the course. */
export function upgradeSlideFile(value: unknown, upgrades: Record<number, Upgrade> = UPGRADES, current = VERSION): { ok: true; value: Record<string, unknown>; from: number } | { ok: false; problem: string } {
  if (!value || typeof value !== "object" || Array.isArray(value)) return { ok: false, problem: "This file does not hold a slide course." };
  let file = value as Record<string, unknown>;
  if (file.format !== FORMAT) return { ok: false, problem: typeof file.format === "string" ? `This file holds "${file.format}", not a slide course.` : "This file does not hold a slide course: it has no format." };
  const from = file.version;
  if (typeof from !== "number" || !Number.isInteger(from) || from < 1) return { ok: false, problem: "This slide course file has no version number." };
  if (from > current) return { ok: false, problem: `This file was saved by a newer version of the Slide builder (format version ${from}). This one opens version ${current} and earlier.` };
  for (let version = from; version < current; version++) {
    const step = upgrades[version];
    if (!step) return { ok: false, problem: `There is no way yet to bring a version ${version} file up to version ${version + 1}.` };
    file = { ...step(file), version: version + 1 };
  }
  return { ok: true, value: file, from };
}

/** A file, upgraded and checked. */
export function openSlideFile(value: unknown): Opened {
  const upgraded = upgradeSlideFile(value);
  if (!upgraded.ok) return { ok: false, problems: [upgraded.problem] };
  const checked = checkSlideFile(upgraded.value);
  if (!checked.ok) return checked;
  return upgraded.from < VERSION ? { ok: true, file: checked.file, upgradedFrom: upgraded.from } : { ok: true, file: checked.file };
}
