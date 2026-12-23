// Starts a program from its dist/ folder (build it first: npm run desktop:build, or npm run slide-builder:build).
// With no program named: Course Builder, from desktop/dist/.
// Usage: node desktop/scripts/start.mjs [course-builder|slide-builder] [arguments for Electron]
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { asked } from "./programs.ts";

const { program, rest } = asked(process.argv.slice(2));
if (!existsSync(join(program.dist, "main.cjs"))) throw new Error(`Build the application first: npm run ${program.npm}:build`);
const electron = createRequire(import.meta.url)("electron");
// Electron is started on the program's own folder: its package.json names the program and its starting file.
const child = spawn(electron, [...rest, program.folder], { stdio: "inherit" });
child.on("exit", code => process.exit(code ?? 0));
