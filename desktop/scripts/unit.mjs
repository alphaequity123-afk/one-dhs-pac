// Runs the desktop application's unit tests (tests/unit) with the repository's own Vitest.
// Usage: node desktop/scripts/unit.mjs [arguments for Vitest]
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const desktop = join(dirname(fileURLToPath(import.meta.url)), "..");
const vitest = join(dirname(createRequire(join(desktop, "../package.json")).resolve("vitest/package.json")), "vitest.mjs");
const done = spawnSync(process.execPath, [vitest, "run", "--config", join(desktop, "vitest.config.mts"), ...process.argv.slice(2)], { cwd: desktop, stdio: "inherit" });
if (done.status) process.exit(done.status);
