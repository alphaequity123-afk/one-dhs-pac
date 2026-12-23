// Type-checks a program's own code (main, preload, renderer, tests) against its own tsconfig.json. The builder's
// shared code is checked with it, as the page uses it. With no program named: Course Builder (desktop/tsconfig.json).
// Usage: node desktop/scripts/typecheck.mjs [course-builder|slide-builder]
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { join } from "node:path";
import { asked, desktop } from "./programs.ts";

const { program } = asked(process.argv.slice(2));
const tsc = createRequire(join(desktop, "../package.json")).resolve("typescript/bin/tsc");
try { execFileSync(process.execPath, [tsc, "--noEmit", "-p", program.tsconfig], { stdio: "inherit" }); } catch { process.exit(1); }
