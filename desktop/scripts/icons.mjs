// Draws a program's icon. Course Builder's is a navy tile with the letters CB in white. Slide Builder's is the same navy
// tile with a white slide on it, a green title bar across the slide's top: the same family, and another program at a
// glance, down to 16 pixels. Writes icon.png (512 pixels) and icon.ico (16 to 256 pixels) into the program's assets
// folder (desktop/assets, desktop/slides/assets). The files are kept in the repository; run this only to draw them again.
// Usage: node desktop/scripts/icons.mjs [program]   (on Linux without a screen: xvfb-run -a node desktop/scripts/icons.mjs [program])
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { asked } from "./programs.ts";

const here = dirname(fileURLToPath(import.meta.url));
const { program } = asked(process.argv.slice(2));
const electron = createRequire(import.meta.url)("electron");
const data = join(program.dist, "icon-drawing");
mkdirSync(program.assets, { recursive: true });
// What Electron keeps while it draws is put in the program's dist and taken away again, so it is never part of a payload.
try {
  execFileSync(electron, [...(process.getuid?.() === 0 ? ["--no-sandbox"] : []), `--user-data-dir=${data}`, join(here, "icons-main.cjs")], { stdio: "inherit", env: { ...process.env, ICON_OF: program.key, ICON_INTO: program.assets } });
} finally {
  rmSync(data, { recursive: true, force: true });
}
