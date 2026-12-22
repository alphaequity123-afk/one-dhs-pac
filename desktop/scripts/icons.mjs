// Draws the application's icon: a navy tile with the letters CB in white. Writes assets/icon.png (512 pixels) and
// assets/icon.ico (16 to 256 pixels). The two files are kept in the repository; run this only to draw them again.
// Usage: node desktop/scripts/icons.mjs   (on Linux without a screen: xvfb-run -a node desktop/scripts/icons.mjs)
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const electron = createRequire(import.meta.url)("electron");
const data = join(here, "../dist/icon-drawing");
execFileSync(electron, [...(process.getuid?.() === 0 ? ["--no-sandbox"] : []), `--user-data-dir=${data}`, join(here, "icons-main.cjs")], { stdio: "inherit" });
