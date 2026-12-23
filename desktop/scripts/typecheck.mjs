// Type-checks the desktop application's own code (main, preload, renderer, tests) against its own tsconfig.json.
// The builder's shared code is checked with it, as the page uses it. Usage: node desktop/scripts/typecheck.mjs
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const desktop = join(dirname(fileURLToPath(import.meta.url)), "..");
const tsc = createRequire(join(desktop, "../package.json")).resolve("typescript/bin/tsc");
try { execFileSync(process.execPath, [tsc, "--noEmit", "-p", join(desktop, "tsconfig.json")], { stdio: "inherit" }); } catch { process.exit(1); }
