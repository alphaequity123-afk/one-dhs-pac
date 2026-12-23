// Builds one of the two desktop programs (scripts/programs.ts). With no program named it builds Course Builder,
// exactly as before there were two.
//
// Course Builder, into desktop/dist/:
//   dist/main.cjs, dist/preload.cjs   the main process and the preload script, from main/ and preload/ (TypeScript)
//   dist/app/                         the payload: every file the window shows, served at course-builder://app/
//     index.html, builder.js, builder.css   the builder's page: the same components the tests draw, bundled
//     self-check.html, self-check.js        the page the application's check of itself runs (--self-check)
//     preview.html                          the preview, made from the course player's own page (lib/courses/builder/preview.ts)
//     preview-before.js, preview-after.js, preview.css   the two scripts and the style the preview adds, as files
//     media.json, toolkit-course.json       the program's own media, listed, and the Equity Analysis Toolkit course
//     equity-toolkit-player/, equity-toolkit-additions/, course-copy/   the player's fixed files and the media the
//                                           builder offers, at the addresses they have in the websites, so packages
//                                           are made from the same files the command line uses. Only what the
//                                           application reads is brought: the websites' other pages and their media
//                                           (the briefs, the readings, the people) are not part of it.
//   dist/dictionaries/, dist/icon.png, dist/icon.ico   the spell check dictionary and the application's icon
//   dist/package.json                 the application's name, version and starting file, for an installed copy
//
// Slide Builder, into desktop/slides/dist/, in the same shape:
//   dist/main.cjs, dist/preload.cjs   from slides/main/main.ts and slides/preload/preload.ts
//   dist/app/                         the payload, served at slide-builder://app/
//     index.html, slide-builder.js, slide-builder.css   the slide builder's screens on the desktop host (slides/renderer/)
//     self-check.html, self-check.js        the page its check of itself runs, when slides/renderer/self-check.ts is there
//     slide-canvas.html, slide-canvas.css   the page the editor's canvas draws a slide in (lib/slides/preview.ts)
//     slide-preview.html, slide-preview.js  the preview, made from the slide player's own page
//     slide-player/                         the slide player, as its folder is found, and with it the fixed files a
//     course-copy/, equity-toolkit-player/  published slide course holds, each at its own address (scripts/slide-kit.ts)
//   dist/dictionaries/, dist/icon.png, dist/icon.ico, dist/package.json   as for Course Builder, with its own icon and name
//
// There is no server inside: a payload is static files. dist/ is what an installed copy runs from (scripts/package.mjs).
// The build stops, naming each one, when a file a program needs is not in public/.
// Usage: node desktop/scripts/build.mjs [course-builder|slide-builder]
//   PAYLOAD_ONLY=1   Slide Builder only: builds dist/app and stops there, for a check of the pages by themselves.
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { bringFiles } from "./bring.ts";
import { about, asked, desktop, root } from "./programs.ts";

const { program } = asked(process.argv.slice(2));
const dist = program.dist, app = join(dist, "app");
const alias = { "@": root };
const publicFolder = join(root, "public");

rmSync(dist, { recursive: true, force: true });
mkdirSync(app, { recursive: true });

// The scripts the players run are compiled from browser/ exactly as the websites' build compiles them.
execFileSync(process.execPath, [join(root, "scripts/browser/build.mjs")], { cwd: root, stdio: "inherit" });

const node = { bundle: true, platform: "node", format: "cjs", target: "node22", external: ["electron"], alias, logLevel: "warning", legalComments: "none" };
const page = { bundle: true, platform: "browser", format: "esm", target: "chrome140", alias, minify: true, legalComments: "none", logLevel: "warning", define: { "process.env.NODE_ENV": '"production"' } };
/** The main process and the preload script, from the program's own main/ and preload/. */
const mainAndPreload = async () => {
  await build({ ...node, entryPoints: [join(program.folder, "main/main.ts")], outfile: join(dist, "main.cjs") });
  await build({ ...node, entryPoints: [join(program.folder, "preload/preload.ts")], outfile: join(dist, "preload.cjs") });
};

async function courseBuilder() {
  await mainAndPreload();
  await build({ ...page, entryPoints: [join(desktop, "renderer/index.tsx")], outfile: join(app, "builder.js"), jsx: "automatic", loader: { ".woff2": "empty" }, external: ["/equity-toolkit-player/*"] });
  // The self-check's page: the builder's own store, changes and publishing, with no screen (renderer/self-check.ts).
  await build({ ...page, entryPoints: [join(desktop, "renderer/self-check.ts")], outfile: join(app, "self-check.js") });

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
  const media = readMedia(root);
  writeFileSync(join(app, "media.json"), JSON.stringify(media));
  const toolkit = readFileSync(join(root, "data/courses/equity-analysis-toolkit.json"), "utf8");
  writeFileSync(join(app, "toolkit-course.json"), toolkit);

  // The files the application reads, each at its own address: the player's fixed files that every package is made from
  // (the kit), every photograph, recording, portrait and document the builder offers (media.json), and whatever else the
  // Toolkit course names, so that course can be published from here.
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
  ]);
  bringFiles(publicFolder, app, wanted);
}

async function slideBuilder() {
  // The two framed pages, made from the slide player's own page with nothing written inside them, and then the player
  // and the fixed files a published slide course holds. This comes first: when one of those files is missing the build
  // stops here and names it, before anything else is made.
  const { slideKit, writeSlidePages } = await import("./slide-kit.ts");
  writeSlidePages(app);
  bringFiles(publicFolder, app, slideKit(publicFolder));

  // The window's page: the slide builder's own screens, the list of courses first, on the desktop host.
  await build({ ...page, entryPoints: [join(program.folder, "renderer/index.tsx")], outfile: join(app, "slide-builder.js"), jsx: "automatic", loader: { ".woff2": "empty" }, external: ["/equity-toolkit-player/*"] });
  writeFileSync(join(app, "index.html"), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Slide Builder</title>
<link rel="stylesheet" href="/slide-builder.css">
</head>
<body>
<main id="root"><p class="opening">Opening…</p></main>
<script type="module" src="/slide-builder.js"></script>
</body>
</html>
`);
  // The page its check of itself runs, once that check is written (slides/renderer/self-check.ts).
  if (existsSync(join(program.folder, "renderer/self-check.ts"))) {
    await build({ ...page, entryPoints: [join(program.folder, "renderer/self-check.ts")], outfile: join(app, "self-check.js") });
    writeFileSync(join(app, "self-check.html"), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Slide Builder self-check</title>
</head>
<body>
<p>This page is the application's check of itself. It is opened only by Slide Builder, with --self-check, in a window that is not shown.</p>
<script type="module" src="/self-check.js"></script>
</body>
</html>
`);
  }
  if (process.env.PAYLOAD_ONLY) return;
  for (const entry of ["main/main.ts", "preload/preload.ts"]) {
    if (!existsSync(join(program.folder, entry))) throw new Error(`Slide Builder's ${entry.startsWith("main") ? "main process" : "preload script"} is not written yet: ${relative(root, join(program.folder, entry))}. Its pages were built (${relative(root, app)}); the program cannot start without it.`);
  }
  await mainAndPreload();
}

if (program.key === "slide-builder") await slideBuilder(); else await courseBuilder();
if (program.key === "slide-builder" && process.env.PAYLOAD_ONLY) { console.log(`Built the pages only: ${app}`); process.exit(0); }

// The dictionary is one file for both programs; the icon is each program's own.
cpSync(join(desktop, "assets/dictionaries"), join(dist, "dictionaries"), { recursive: true });
for (const icon of ["icon.png", "icon.ico"]) cpSync(join(program.assets, icon), join(dist, icon));
// What an installed copy starts from: the name the application goes by, its version, and its main file. Nothing else
// of its package.json (its scripts, the tools it is built with) belongs in an installed copy. electronVersion is the one
// Electron this copy was built for and tested on: the Windows installer installs exactly that one, and checks here.
const { name, productName, version, description, electronVersion } = about(program);
writeFileSync(join(dist, "package.json"), `${JSON.stringify({ name, productName, version, description, main: "main.cjs", electronVersion }, null, 2)}\n`);
console.log(`Built ${dist}`);
