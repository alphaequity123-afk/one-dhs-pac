// Runs a program's unit tests (tests/unit) with the repository's own Vitest. With no program named: Course Builder's,
// which are every test there but the files named slides-*. Those are Slide Builder's, and run when it is named.
// Usage: node desktop/scripts/unit.mjs [course-builder|slide-builder] [arguments for Vitest]
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { asked, desktop } from "./programs.ts";

const { program, rest } = asked(process.argv.slice(2));
const vitest = join(dirname(createRequire(join(desktop, "../package.json")).resolve("vitest/package.json")), "vitest.mjs");
const done = spawnSync(process.execPath, [vitest, "run", "--config", program.vitest, ...rest], { cwd: desktop, stdio: "inherit" });
if (done.status) process.exit(done.status);
