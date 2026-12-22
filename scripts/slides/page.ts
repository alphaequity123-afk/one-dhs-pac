/**
 * The player page for a slide course, and every file beside it: one list of files that the web copy, the SCORM 1.2
 * package and the tests all start from. A file holds no module scripts, so a web copy opened by double-clicking
 * index.html works, and its captions travel inside slide-player/course-data.js.
 *
 * Usage: node scripts/slides/page.ts <course.slides.json> <folder> [--scorm] [--stand-in]
 *   writes the page and its files into <folder>. With --stand-in (and --scorm), writes the SCORM stand-in learning
 *   system as <folder>/index.html and the package into <folder>/course/, as scripts/slides/check-player.mjs opens it.
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { readVtt } from "../../lib/slides/captions.ts";
import { learnerCourse, type LearnerCourse } from "../../lib/slides/learner.ts";
import { openSlideFile } from "../../lib/slides/migrate.ts";
import type { MediaItem, SlideCourseFile } from "../../lib/slides/schema.ts";
import { DSD_PUBLIC_ADDRESS } from "../../lib/site-origins.ts";
import { compileSource } from "../browser/build.mjs";
import { escapeXml as esc, manifest, SCORM_DEFINITIONS } from "../courses/package/manifest.ts";
import type { CourseSite } from "../courses/package/page.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");

/** Whose course it is: the words in the header and where its site addresses ("/learn") open. */
export const SITE: CourseSite = { name: "One DSD", organization: "Disability Services Division", address: DSD_PUBLIC_ADDRESS };

/** The player's scripts, in the order the page loads them. The SCORM runtime comes before them in a package. */
export const PLAYER_SCRIPTS = ["slide-player/wording.js", "slide-player/engine.js", "slide-player/saving.js", "slide-player/media.js", "slide-player/app.js"];

export type PageEntry = { name: string; data: Buffer };

/** Where a "/..." file named by a course is on disk: public/, then the slide fixtures' own files (for the tests). */
export function findFile(src: string, base = root): string | null {
  if (!src.startsWith("/") || src.includes("..")) return null;
  for (const folder of ["public", "tests/fixtures/slides/files"]) {
    const path = join(base, folder, src);
    if (existsSync(path)) return path;
  }
  return null;
}

/** The address a media item has in a package: media/<id>.<ext>. */
export const packagedName = (item: MediaItem) => `media/${item.id}${extname(item.src ?? "").toLowerCase()}`;

/** The learner's copy of a course whose files are packaged beside the page. */
export function packagedCourse(file: SlideCourseFile, find: (src: string) => string | null = findFile): LearnerCourse {
  return learnerCourse(file.course, {
    src: packagedName,
    cues: item => {
      const path = item.src ? find(item.src) : null;
      if (!path) throw new Error(`The captions file ${item.src} for ${item.id} is not in public/.`);
      return readVtt(readFileSync(path, "utf8"));
    },
  });
}

/** window.SLIDE_COURSE, as a plain script. */
export function courseData(course: LearnerCourse): string {
  return `window.SLIDE_COURSE = ${JSON.stringify(course).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029")};\n`;
}

/** The page. `site` is where site addresses open; inside the One DSD application it is ''. */
export function playerPage({ course, site = SITE, scorm }: { course: Pick<LearnerCourse, "id" | "title">; site?: CourseSite; scorm: boolean }): string {
  // Ordinary scripts in order, not modules: a browser refuses modules when a page is opened by double-clicking it.
  const scripts = ["slide-player/course-data.js", ...(scorm ? ["course-copy/scorm.js"] : []), ...PLAYER_SCRIPTS];
  return `<!doctype html>
<html lang="en" data-course="${esc(course.id)}" data-site="${esc(site.address)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#003865">
<title>${esc(course.title)}</title>
<link rel="icon" href="data:,">
<link rel="stylesheet" href="slide-player/style.css">
<link rel="stylesheet" href="course-copy/copy.css">
</head>
<body data-slide-player>
<a href="#main" class="skip">Skip to the slide</a>
<header class="dhs-header"><div class="dhs-header__row"><img class="dhs-header__logo" src="equity-toolkit-player/logo-3x.webp" width="340" height="72" alt="Minnesota Department of Human Services"><p class="dhs-header__name"><strong>${esc(site.name)}</strong> ${esc(site.organization)}</p>${scorm ? '<button id="exit-course" class="button" hidden>Exit course</button>' : ""}</div></header>
<p id="copy-notice" role="alert" hidden></p>
<main id="main" tabindex="-1"><noscript>Please turn on JavaScript to open the course.</noscript></main>
${scripts.map(src => `<script src="${src}"></script>`).join("\n")}
</body>
</html>
`;
}

const compiled = (source: string, base: string) => Buffer.from(compileSource(readFileSync(join(base, source), "utf8"), source));

/** Every file of a web copy (`scorm: false`) or a SCORM 1.2 package, with the page at the top as index.html. */
export function playerEntries(file: SlideCourseFile, { scorm, base = root, site = SITE }: { scorm: boolean; base?: string; site?: CourseSite }): PageEntry[] {
  const find = (src: string) => findFile(src, base);
  const course = packagedCourse(file, find);
  const entries: PageEntry[] = [
    { name: "index.html", data: Buffer.from(playerPage({ course, site, scorm })) },
    { name: "slide-player/course-data.js", data: Buffer.from(courseData(course)) },
    ...PLAYER_SCRIPTS.map(name => ({ name, data: compiled(`browser/${name.replace(/\.js$/, ".ts")}`, base) })),
    { name: "slide-player/style.css", data: readFileSync(join(base, "public/slide-player/style.css")) },
    { name: "course-copy/copy.css", data: readFileSync(join(base, "scripts/courses/package/copy.css")) },
    { name: "equity-toolkit-player/sans.woff2", data: readFileSync(join(base, "public/equity-toolkit-player/sans.woff2")) },
    { name: "equity-toolkit-player/logo-3x.webp", data: readFileSync(join(base, "public/equity-toolkit-player/logo-3x.webp")) },
  ];
  if (scorm) entries.splice(2, 0, { name: "course-copy/scorm.js", data: compiled("browser/course-copy/scorm.ts", base) });
  const missing: string[] = [];
  for (const item of file.course.media) {
    if (!item.src) continue;
    const path = find(item.src);
    if (!path) { missing.push(item.src); continue; }
    entries.push({ name: packagedName(item), data: readFileSync(path) });
  }
  if (missing.length) throw new Error(`The course names files that are not in public/:\n${missing.map(src => `  ${src}`).join("\n")}`);
  if (scorm) {
    const files = entries.map(entry => entry.name);
    entries.unshift({ name: "imsmanifest.xml", data: Buffer.from(manifest({ id: file.course.id, title: file.course.title, files })) });
    for (const name of SCORM_DEFINITIONS) entries.push({ name, data: readFileSync(join(base, "scripts/courses/package/scorm12", name)) });
  }
  return entries;
}

/** Writes entries into a folder, replacing what was there. */
export function writeEntries(entries: PageEntry[], folder: string): void {
  rmSync(folder, { recursive: true, force: true });
  for (const { name, data } of entries) {
    mkdirSync(dirname(join(folder, name)), { recursive: true });
    writeFileSync(join(folder, name), data);
  }
}

/** Reads and checks a slide course file, stopping with every problem it has. */
export function readSlideFile(path: string): SlideCourseFile {
  const opened = openSlideFile(JSON.parse(readFileSync(path, "utf8")));
  if (!opened.ok) throw new Error(`${path} is not a slide course that fits the format:\n${opened.problems.map(problem => `  ${problem}`).join("\n")}`);
  return opened.file;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [source, folder] = process.argv.slice(2).filter(arg => !arg.startsWith("--"));
  if (!source || !folder) throw new Error("Usage: node scripts/slides/page.ts <course.slides.json> <folder> [--scorm] [--stand-in]");
  const scorm = process.argv.includes("--scorm");
  const entries = playerEntries(readSlideFile(source), { scorm });
  if (scorm && process.argv.includes("--stand-in")) {
    writeEntries(entries, join(folder, "course"));
    writeFileSync(join(folder, "index.html"), readFileSync(join(root, "scripts/courses/package/stand-in.html")));
  } else writeEntries(entries, folder);
  console.log(`${folder}: ${entries.length} files`);
}
