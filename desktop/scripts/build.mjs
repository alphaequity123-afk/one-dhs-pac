// Builds the desktop application into desktop/dist/:
//   dist/main.cjs, dist/preload.cjs   the main process and the preload script, from main/ and preload/ (TypeScript)
//   dist/app/                         the payload: every file the window shows, served at course-builder://app/
//     index.html, builder.js, builder.css   the builder's page: the same components the tests draw, bundled
//     self-check.html, self-check.js        the page the application's check of itself runs (--self-check)
//     preview.html                          the preview, made from the course player's own page (lib/courses/builder/preview.ts)
//     preview-before.js, preview-after.js, preview.css   the two scripts and the style the preview adds, as files
//     slide-canvas.html, slide-canvas.css   the page the slide builder's canvas draws a slide in (lib/slides/preview.ts)
//     slide-preview.html, slide-preview.js  the slide builder's preview, made from the slide player's own page
//     media.json, toolkit-course.json       the program's own media, listed, and the Equity Analysis Toolkit course
//     equity-toolkit-player/, equity-toolkit-additions/, course-copy/   the player's fixed files and the media the
//                                           builder offers, at the addresses they have in the websites, so packages
//                                           are made from the same files the command line uses. Only what the
//                                           application reads is brought: the websites' other pages and their media
//                                           (the briefs, the readings, the people) are not part of it.
//     slide-player/                         the slide player, as its folder is found, with the fixed files a published
//                                           slide course holds (scripts/slide-kit.ts)
//   dist/dictionaries/, dist/icon.png, dist/icon.ico   the spell check dictionary and the application's icon
//   dist/package.json                 the application's name, version and starting file, for an installed copy
// There is no server inside: the payload is static files. dist/ is what an installed copy runs from (scripts/package.mjs).
// Usage: node desktop/scripts/build.mjs
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { bringFiles, slideKit, writeSlidePages } from "./slide-kit.ts";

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
// The self-check's page: the builder's own store, changes and publishing, with no screen (renderer/self-check.ts).
await build({
  entryPoints: [join(desktop, "renderer/self-check.ts")], outfile: join(app, "self-check.js"), bundle: true, platform: "browser", format: "esm", target: "chrome140",
  alias, minify: true, legalComments: "none", logLevel: "warning", define: { "process.env.NODE_ENV": '"production"' },
});

// The pages. The preview is made from the player's own page by the same function the tests check.
const helpers = join(dist, "build-helpers.mjs");
await build({
  stdin: { contents: 'export { previewDocument, previewFiles } from "@/lib/courses/builder/preview"; export { readMedia } from "@/lib/courses/builder/media"; export { courseFiles, KIT } from "@/lib/courses/engine/packages"; export { castAddress } from "@/lib/courses/schema"; export { openFile, toFile } from "@/lib/courses/builder/draft";', resolveDir: root, loader: "ts" },
  outfile: helpers, bundle: true, platform: "node", format: "esm", alias, logLevel: "warning",
});
const { previewDocument, previewFiles, readMedia, courseFiles, KIT, castAddress, openFile, toFile } = await import(pathToFileURL(helpers).href);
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
writeFileSync(join(app, "self-check.html"), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Course Builder self-check</title>
</head>
<body>
<p>This page is the application's check of itself. It is opened only by Course Builder, with --self-check, in a window that is not shown.</p>
<script type="module" src="/self-check.js"></script>
</body>
</html>
`);
writeFileSync(join(app, "preview.html"), previewDocument(readFileSync(join(root, "public/equity-toolkit-player/index.html"), "utf8")));
// The preview's two scripts and its style are files beside it, so the page is served with a policy that runs no script written into a page.
for (const [name, words] of Object.entries(previewFiles())) writeFileSync(join(app, name), words);
// The slide builder's two framed pages, made from the slide player's own page in the same way: nothing written inside them.
writeSlidePages(app);
const media = readMedia(root);
writeFileSync(join(app, "media.json"), JSON.stringify(media));
const toolkit = readFileSync(join(root, "data/courses/equity-analysis-toolkit.json"), "utf8");
writeFileSync(join(app, "toolkit-course.json"), toolkit);

// The files the application reads, each at its own address: the player's fixed files that every package is made from
// (the kit), every photograph, recording, portrait and document the builder offers (media.json), whatever else the
// Toolkit course names, so that course can be published from here, and the slide player with the fixed files a
// published slide course holds. The build stops here, naming each one, when a file it needs is not in public/.
const opened = openFile(JSON.parse(toolkit));
if (!opened.ok) throw new Error(`The Toolkit course could not be read: ${opened.problem}`);
const photographs = readdirSync(join(root, "public/equity-toolkit-player/photos"));
const wanted = new Set([
  ...Object.values(KIT),
  ...media.photos.flatMap(photo => photographs.filter(name => name.startsWith(`${photo.base.split("/").pop()}-`)).map(name => `/equity-toolkit-player/photos/${name}`)),
  ...media.recordings.map(recording => recording.src),
  ...media.portraits.map(castAddress),
  ...media.downloads,
  ...courseFiles(toFile(opened.draft).course),
  ...slideKit(join(root, "public")),
]);
bringFiles(join(root, "public"), app, wanted);

cpSync(join(desktop, "assets/dictionaries"), join(dist, "dictionaries"), { recursive: true });
for (const icon of ["icon.png", "icon.ico"]) cpSync(join(desktop, "assets", icon), join(dist, icon));
// What an installed copy starts from: the name the application goes by, its version, and its main file. Nothing else
// of desktop/package.json (its scripts, the tools it is built with) belongs in an installed copy.
const { name, productName, version, description, devDependencies } = JSON.parse(readFileSync(join(desktop, "package.json"), "utf8"));
// The one Electron this copy was built for and tested on. The Windows installer installs exactly that one, and checks here.
const electronVersion = devDependencies.electron;
if (!/^\d+\.\d+\.\d+$/.test(electronVersion)) throw new Error(`desktop/package.json must name one exact Electron version, not "${electronVersion}".`);
writeFileSync(join(dist, "package.json"), `${JSON.stringify({ name, productName, version, description, main: "main.cjs", electronVersion }, null, 2)}\n`);
console.log(`Built ${dist}`);
