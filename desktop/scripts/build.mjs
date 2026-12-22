// Builds the desktop application into desktop/dist/:
//   dist/main.cjs, dist/preload.cjs   the main process and the preload script, from main/ and preload/ (TypeScript)
//   dist/app/                         the payload: every file the window shows, served at course-builder://app/
//     index.html, builder.js, builder.css   the builder's page: the same components the tests draw, bundled
//     preview.html                          the preview, made from the course player's own page (lib/courses/builder/preview.ts)
//     media.json, toolkit-course.json       the program's own media, listed, and the Equity Analysis Toolkit course
//     equity-toolkit-player/, equity-toolkit-additions/, course-copy/   the player's fixed files and the program's
//                                           media, at the addresses they have in the websites, so packages are made
//                                           from the same files the command line uses
//   dist/dictionaries/, dist/icon.png  the spell check dictionary and the window's icon
// There is no server inside: the payload is static files. Usage: node desktop/scripts/build.mjs
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const desktop = join(dirname(fileURLToPath(import.meta.url)), "..");
const root = join(desktop, "..");
const dist = join(desktop, "dist"), app = join(dist, "app");
const alias = { "@": root };

rmSync(dist, { recursive: true, force: true });
mkdirSync(app, { recursive: true });

// The scripts the player runs are compiled from browser/ exactly as the websites' build compiles them.
execFileSync(process.execPath, [join(root, "scripts/browser/build.mjs")], { cwd: root, stdio: "inherit" });

const node = { bundle: true, platform: "node", format: "cjs", target: "node22", external: ["electron"], alias, logLevel: "warning", legalComments: "none" };
await build({ ...node, entryPoints: [join(desktop, "main/main.ts")], outfile: join(dist, "main.cjs") });
await build({ ...node, entryPoints: [join(desktop, "preload/preload.ts")], outfile: join(dist, "preload.cjs") });
await build({
  entryPoints: [join(desktop, "renderer/index.tsx")], outfile: join(app, "builder.js"), bundle: true, platform: "browser", format: "esm", target: "chrome140",
  jsx: "automatic", alias, minify: true, legalComments: "none", logLevel: "warning", define: { "process.env.NODE_ENV": '"production"' },
  loader: { ".woff2": "empty" }, external: ["/equity-toolkit-player/*"],
});

// The pages. The preview is made from the player's own page by the same function the tests check.
const helpers = join(dist, "build-helpers.mjs");
await build({
  stdin: { contents: 'export { previewDocument } from "@/lib/courses/builder/preview"; export { readMedia } from "@/lib/courses/builder/media"; export { courseFiles } from "@/lib/courses/engine/packages"; export { openFile, toFile } from "@/lib/courses/builder/draft";', resolveDir: root, loader: "ts" },
  outfile: helpers, bundle: true, platform: "node", format: "esm", alias, logLevel: "warning",
});
const { previewDocument, readMedia, courseFiles, openFile, toFile } = await import(pathToFileURL(helpers).href);
rmSync(helpers);
writeFileSync(join(app, "index.html"), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Course Builder</title>
<link rel="stylesheet" href="/builder.css">
</head>
<body>
<main id="root"><p style="margin:24px">Opening…</p></main>
<script type="module" src="/builder.js"></script>
</body>
</html>
`);
writeFileSync(join(app, "preview.html"), previewDocument(readFileSync(join(root, "public/equity-toolkit-player/index.html"), "utf8")));
writeFileSync(join(app, "media.json"), JSON.stringify(readMedia(root)));
const toolkit = readFileSync(join(root, "data/courses/equity-analysis-toolkit.json"), "utf8");
writeFileSync(join(app, "toolkit-course.json"), toolkit);

// The player's fixed files and the program's media, at their own addresses.
for (const area of ["equity-toolkit-player", "equity-toolkit-additions", "course-copy"]) cpSync(join(root, "public", area), join(app, area), { recursive: true });
// Anything else the Toolkit course names is brought along too, so the course can be published from here.
const opened = openFile(JSON.parse(toolkit));
if (!opened.ok) throw new Error(`The Toolkit course could not be read: ${opened.problem}`);
const missing = [];
for (const address of courseFiles(toFile(opened.draft).course)) {
  const to = join(app, address);
  if (existsSync(to)) continue;
  const from = join(root, "public", address);
  if (!existsSync(from)) { missing.push(address); continue; }
  mkdirSync(dirname(to), { recursive: true });
  cpSync(from, to);
}
if (missing.length) throw new Error(`The Toolkit course names files that are not in public/:\n${missing.join("\n")}`);

cpSync(join(desktop, "assets/dictionaries"), join(dist, "dictionaries"), { recursive: true });
cpSync(join(desktop, "assets/icon.png"), join(dist, "icon.png"));
console.log(`Built ${dist}`);
