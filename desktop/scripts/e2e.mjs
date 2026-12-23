/**
 * The end-to-end run: builds a program, then drives the real thing from an empty courses folder to a published
 * course. With no program named: Course Builder (tests/e2e/journey.ts). Slide Builder's is tests/e2e/slides-journey.ts.
 * On Linux with no screen, it gives the application one (xvfb-run).
 *
 *   npm run test:e2e                      the whole run
 *   SHOTS=/folder npm run test:e2e        also keeps a picture of each screen
 *   KEEP=/folder npm run test:e2e         also keeps the three files the run published
 *   SKIP_BUILD=1 npm run test:e2e         uses the program's dist as it is
 *
 * A file of tests/e2e named after the program is run in place of its whole run: `slide-builder slides-main.ts` runs
 * the main process's side of Slide Builder's by itself.
 *
 * Usage: node desktop/scripts/e2e.mjs [course-builder|slide-builder] [a file of tests/e2e]
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join, relative } from "node:path";
import { asked, desktop, root } from "./programs.ts";

const { program, rest } = asked(process.argv.slice(2));
const part = rest[0] ? join(desktop, "tests/e2e", rest[0]) : program.journey;
const run = (command, args) => spawnSync(command, args, { cwd: desktop, stdio: "inherit", env: process.env }).status ?? 1;

if (!existsSync(part)) { console.error(rest[0] ? `There is no ${relative(root, part)}.` : `${program.name} has no end-to-end run yet: ${relative(root, part)} is not written.`); process.exit(1); }
if (!process.env.SKIP_BUILD) { const built = run(process.execPath, [join(desktop, "scripts/build.mjs"), program.key]); if (built) process.exit(built); }
const journey = [part];
const noScreen = process.platform === "linux" && !process.env.DISPLAY && !process.env.WAYLAND_DISPLAY;
// A screen large enough for the window the run asks for, and for 200% text in it.
const failed = noScreen ? run("xvfb-run", ["-a", "-s", "-screen 0 1600x1200x24", process.execPath, ...journey]) : run(process.execPath, journey);
if (failed) process.exit(failed);
