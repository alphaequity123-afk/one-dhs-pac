/**
 * Builds the plain page (./main.tsx) into a folder, and serves it. Test only: nothing here is part of an application.
 *
 *   index.html, plain.js, plain.css   the builder on the in-memory host, with only its own style sheet
 *   page.css                          what a page around the builder gives it: no margin, and where the typeface is
 *   slide-canvas.html, slide-canvas.css   the page the canvas draws in: the player's style and scripts, no course
 *   slide-preview.html, slide-preview.js  the player, taking its course from the builder page that frames it
 *
 * The player's own files, the typeface and the example course's pictures and recording are not copied: `servePlain`
 * answers for them from public/, at the addresses they have in the website. The player is compiled into public/ first,
 * so that it is always the one its source says.
 *
 * Usage, to look at the page yourself: node scripts/slides/plain/build.mjs   (it prints the address; Ctrl+C stops it)
 */
import { execFileSync } from "node:child_process";
import { createReadStream, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";

const here = dirname(fileURLToPath(import.meta.url));
export const root = join(here, "../../..");

const PLAYER = ["wording.js", "engine.js", "saving.js", "media.js", "app.js"];

/** The canvas page's own rules, as the website's canvas page has them written in (its route is the one copy). */
export function canvasStyle() {
  const route = readFileSync(join(root, "app/manage/slide-builder/api/canvas/route.ts"), "utf8");
  const style = /<style>([\s\S]*?)<\/style>/.exec(route);
  if (!style) throw new Error("The canvas page's style was not found in app/manage/slide-builder/api/canvas/route.ts.");
  return `${style[1].trim()}\n`;
}

const PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Slide builder</title>
<link rel="icon" href="data:,">
<link rel="stylesheet" href="page.css">
<link rel="stylesheet" href="plain.css">
</head>
<body>
<main id="root"></main>
<script type="module" src="plain.js"></script>
</body>
</html>
`;

// The website's pages declare the typeface (app/recovered-theme.css); a plain page declares it for itself.
const PAGE_STYLE = `@font-face { font-family: "Google Sans Flex"; font-style: normal; font-display: swap; font-weight: 100 1000; src: url("/fonts/google-sans-flex/google-sans-flex-latin-opsz-normal.woff2") format("woff2-variations"); }
html, body { margin: 0; }
`;

const CANVAS = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Slide drawing</title>
<link rel="stylesheet" href="/slide-player/style.css">
<link rel="stylesheet" href="slide-canvas.css">
</head><body><div class="frame" id="frame"></div>
${PLAYER.map(name => `<script src="/slide-player/${name}"></script>`).join("")}
</body></html>
`;

// The player's page as a package has it (scripts/courses/package/slides.ts, playerPage), with the course asked of
// the builder page in place of a course written into the page.
const PREVIEW = `<!doctype html>
<html lang="en" data-site="" data-preview="">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Preview</title>
<link rel="icon" href="data:,">
<link rel="stylesheet" href="/slide-player/style.css">
<link rel="stylesheet" href="/course-copy/copy.css">
</head>
<body data-slide-player>
<a href="#main" class="skip">Skip to the slide</a>
<p id="copy-notice" role="alert" hidden></p>
<main id="main" tabindex="-1"></main>
<script src="slide-preview.js"></script>
${PLAYER.map(name => `<script src="/slide-player/${name}"></script>`).join("\n")}
</body>
</html>
`;

// Runs before the player: the builder page that frames this one gives the learner's copy of the course, the slide to
// open at and the view (lib/slides/host.ts, PREVIEW_GIVE).
const PREVIEW_SCRIPT = `(function () {
  var give = null;
  try { give = window.parent && window.parent !== window ? window.parent.slideBuilderPreview : null; } catch (error) { give = null; }
  var given = typeof give === "function" ? give() : null;
  if (!given) { document.getElementById("copy-notice").hidden = false; document.getElementById("copy-notice").textContent = "Open the preview from the slide builder."; return; }
  var page = document.documentElement;
  page.dataset.course = given.course.id;
  if (given.start) page.dataset.start = given.start;
  page.dataset.view = given.view === "reading" ? "reading" : "slide";
  document.title = given.course.title;
  window.SLIDE_COURSE = given.course;
})();
`;

/** Builds the plain page into `out`. */
export async function buildPlain(out) {
  mkdirSync(out, { recursive: true });
  execFileSync(process.execPath, [join(root, "scripts/browser/build.mjs")], { cwd: root, stdio: ["ignore", "ignore", "inherit"] });
  await build({
    configFile: false, root, publicDir: false, logLevel: "error",
    resolve: { alias: { "@": root } },
    define: { "process.env.NODE_ENV": '"production"' },
    oxc: { jsx: { runtime: "automatic" } },
    build: {
      outDir: out, emptyOutDir: false, minify: false, cssCodeSplit: false, copyPublicDir: false, target: "chrome120",
      rolldownOptions: { input: join(here, "main.tsx"), output: { format: "es", entryFileNames: "plain.js", assetFileNames: "plain[extname]" } },
    },
  });
  for (const name of ["plain.js", "plain.css"]) if (!existsSync(join(out, name))) throw new Error(`The build did not write ${name}.`);
  writeFileSync(join(out, "index.html"), PAGE);
  writeFileSync(join(out, "page.css"), PAGE_STYLE);
  writeFileSync(join(out, "slide-canvas.html"), CANVAS);
  writeFileSync(join(out, "slide-canvas.css"), canvasStyle());
  writeFileSync(join(out, "slide-preview.html"), PREVIEW);
  writeFileSync(join(out, "slide-preview.js"), PREVIEW_SCRIPT);
  return out;
}

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".mp3": "audio/mpeg", ".vtt": "text/vtt; charset=utf-8", ".woff2": "font/woff2" };

// The example course names a captions file the website does not hold; the server answers for it here.
const CAPTIONS = "WEBVTT\n\n00:00.000 --> 00:04.000\nA recording made for this example.\n";

/**
 * Serves a built folder on a free port of this computer only; what the folder lacks is answered from public/.
 * A part of a file can be asked for (a recording is played that way).
 */
export async function servePlain(out) {
  const server = createServer((request, response) => {
    const path = normalize(decodeURIComponent(new URL(request.url, "http://x").pathname)).replace(/^([/\\])+/, "");
    if (path === join("slides-example", "narration.vtt")) return response.writeHead(200, { "Content-Type": TYPES[".vtt"] }).end(CAPTIONS);
    const file = [join(out, path || "index.html"), join(root, "public", path)].find(candidate => (candidate.startsWith(out + sep) || candidate.startsWith(join(root, "public") + sep)) && existsSync(candidate) && statSync(candidate).isFile());
    if (!file) return response.writeHead(404).end();
    const size = statSync(file).size;
    const headers = { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream", "Cache-Control": "no-store", "Accept-Ranges": "bytes" };
    const part = /^bytes=(\d*)-(\d*)$/.exec(request.headers.range ?? "");
    if (part && (part[1] || part[2])) {
      const start = part[1] ? Number(part[1]) : Math.max(0, size - Number(part[2]));
      const end = part[1] && part[2] ? Math.min(Number(part[2]), size - 1) : size - 1;
      if (start > end || start >= size) return response.writeHead(416, { "Content-Range": `bytes */${size}` }).end();
      response.writeHead(206, { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": end - start + 1 });
      return createReadStream(file, { start, end }).pipe(response);
    }
    response.writeHead(200, { ...headers, "Content-Length": size });
    createReadStream(file).pipe(response);
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  return { url: `http://127.0.0.1:${server.address().port}/`, stop: () => new Promise(resolve => { server.closeAllConnections?.(); server.close(resolve); }) };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const out = mkdtempSync(join(tmpdir(), "slide-builder-plain-"));
  await buildPlain(out);
  const served = await servePlain(out);
  console.log(`The slide builder in a plain page: ${served.url}`);
  process.on("SIGINT", () => { void served.stop().then(() => { rmSync(out, { recursive: true, force: true }); process.exit(0); }); });
}
