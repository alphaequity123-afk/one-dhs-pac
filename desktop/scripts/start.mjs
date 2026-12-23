// Starts the desktop application from desktop/dist/ (build it first: npm run desktop:build).
// Usage: node desktop/scripts/start.mjs [arguments for Electron]
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const desktop = join(dirname(fileURLToPath(import.meta.url)), "..");
if (!existsSync(join(desktop, "dist/main.cjs"))) throw new Error("Build the application first: npm run desktop:build");
const electron = createRequire(import.meta.url)("electron");
const child = spawn(electron, [...process.argv.slice(2), desktop], { stdio: "inherit" });
child.on("exit", code => process.exit(code ?? 0));
