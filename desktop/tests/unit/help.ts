/** What the desktop unit tests share: a folder of their own on the disk, and a file system that fails on request. */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll } from "vitest";
import { disk, type Files } from "../../main/atomic";

/** A new, empty folder, removed when the test file is done, and with it the program's own data kept beside it (slides-joined.ts). */
export function scratch(): () => string {
  const made: string[] = [];
  afterAll(() => { for (const folder of made) for (const each of [folder, `${folder}-own-data`]) rmSync(each, { recursive: true, force: true }); });
  return () => { const folder = mkdtempSync(join(tmpdir(), "course-builder-test-")); made.push(folder); return folder; };
}

export const failure = (code: string) => Object.assign(new Error(`${code}: made to fail`), { code });

/** The real file system, with any of its calls replaced. */
export const filesWith = (change: Partial<Files>): Files => ({ ...disk, ...change });

/** No waiting between polite tries, so a test of giving up is quick. */
export const NO_WAITS = [0, 0, 0];
