/**
 * Brings files from the repository's public/ folder into a program's payload, each at the address it has in the
 * websites. Both programs' builds use it (scripts/build.mjs).
 *
 * This file is loaded by plain Node and by the tests alike: its imports are Node's own.
 */
import { cpSync, mkdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";

/**
 * Copies each wanted address from public/ to the same address in the application's files. Stops when any is not
 * there, naming every one that is missing. Gives the number of files brought.
 */
export function bringFiles(publicFolder: string, app: string, wanted: Iterable<string>): number {
  const missing: string[] = [];
  let brought = 0;
  for (const address of new Set(wanted)) {
    const from = join(publicFolder, address), to = join(app, address);
    if (!statSync(from, { throwIfNoEntry: false })?.isFile()) { missing.push(address); continue; }
    mkdirSync(dirname(to), { recursive: true });
    cpSync(from, to);
    brought++;
  }
  if (missing.length) throw new Error(`The application needs files that are not in public/:\n${missing.join("\n")}`);
  return brought;
}
