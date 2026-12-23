/**
 * One way in to the desktop programs' scripts, for the repository's own package.json (npm run desktop:build,
 * desktop:start, desktop:test, desktop:typecheck, desktop:package for Course Builder; the same five beginning
 * slide-builder: for Slide Builder). The programs' tools (Electron and the rest) are installed in desktop/ and nowhere
 * else; this says so in plain words when they are not there yet.
 * Usage: node desktop/scripts/run.mjs <build|start|typecheck|unit|e2e|test|package> [course-builder|slide-builder] [arguments]
 * With no program named, it is Course Builder (scripts/programs.ts).
 */
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const desktop = join(dirname(fileURLToPath(import.meta.url)), "..");
const TASKS = { build: ["build"], start: ["start"], typecheck: ["typecheck"], unit: ["unit"], e2e: ["e2e"], test: ["unit", "e2e"], package: ["package"] };
const task = process.argv[2];
if (!Object.hasOwn(TASKS, task)) {
  console.error(`Say what to do: ${Object.keys(TASKS).join(", ")}.`);
  process.exit(2);
}
if (!existsSync(join(desktop, "node_modules/electron")) || !existsSync(join(desktop, "node_modules/esbuild"))) {
  console.error("The desktop application's own tools are not installed yet. Install them once with:\n  npm ci --prefix desktop");
  process.exit(1);
}
process.argv.splice(2, 1);
// Each script ends the process itself when it fails, so the next one runs only after a pass. Each reads the program,
// and the arguments after it, for itself.
for (const script of TASKS[task]) await import(`./${script}.mjs`);
