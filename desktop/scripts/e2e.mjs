/**
 * The end-to-end run: builds the application, then drives the real thing from an empty courses folder to a published
 * course (tests/e2e/journey.ts). On Linux with no screen, it gives the application one (xvfb-run).
 *
 *   npm run test:e2e                      the whole run
 *   SHOTS=/folder npm run test:e2e        also keeps a picture of each screen
 *   KEEP=/folder npm run test:e2e         also keeps the three files the run published
 *   SKIP_BUILD=1 npm run test:e2e         uses desktop/dist as it is
 */
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const desktop = join(dirname(fileURLToPath(import.meta.url)), "..");
const run = (command, args) => spawnSync(command, args, { cwd: desktop, stdio: "inherit", env: process.env }).status ?? 1;

if (!process.env.SKIP_BUILD) { const built = run(process.execPath, [join(desktop, "scripts/build.mjs")]); if (built) process.exit(built); }
const journey = [join(desktop, "tests/e2e/journey.ts")];
const noScreen = process.platform === "linux" && !process.env.DISPLAY && !process.env.WAYLAND_DISPLAY;
// A screen large enough for the window the run asks for, and for 200% text in it.
const failed = noScreen ? run("xvfb-run", ["-a", "-s", "-screen 0 1600x1200x24", process.execPath, ...journey]) : run(process.execPath, journey);
if (failed) process.exit(failed);
