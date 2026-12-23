// Which files each application serves from public/ (docs/ONE-CODEBASE.md, section 7).
//
// public/ holds the shared files and One DSD's. One DHS differs in two ways, and only these two places say so:
//   - ONE_DSD_ONLY below lists the files One DHS does not serve. They stay in public/, and the build leaves them out of
//     One DHS's copy, so their addresses answer there exactly as an address that never had a file.
//   - public-dhs/ holds the files One DHS serves in its own version, or that only One DHS serves, at the same path they
//     have under public/. They are copied over the shared ones when One DHS is built.
// The served folder is a copy the build makes (scripts/postbuild.mjs and scripts/essentials/runtime.mjs). `next dev`
// serves public/ as it is, so it always shows One DSD's files.
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { unitId } from "../../lib/unit.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");

/** Files, or whole folders (ending in "/"), under public/ that One DSD serves and One DHS does not. */
export const ONE_DSD_ONLY = [
  // The community stories page, /learn/community-stories.
  "equity-analysis/",
  // The Rise copy of the Equity Analysis Toolkit course.
  "equity-toolkit-player/audio/",
  "equity-toolkit-player/downloads/",
  "equity-toolkit-player/photos/",
  "equity-toolkit-player/course-data-rise.js",
  "equity-toolkit-player/rise.css",
  "equity-toolkit-player/rise.js",
  "equity-toolkit-player/images/rise-cover-960.avif",
  "equity-toolkit-player/images/rise-cover-960.webp",
  "equity-toolkit-player/images/rise-cover-1600.avif",
  "equity-toolkit-player/images/rise-cover-1600.webp",
  "equity-toolkit-player/images/rise-cover-2100.avif",
  "equity-toolkit-player/images/rise-cover-2100.webp",
  // Single files.
  "brief-video/booking.mp4",
  "captions/one-dsd-welcome.vtt",
  "dsd-equity-practice.html",
  "favicon.ico",
];

/** The slide courses are on both applications, so One DHS keeps the pictures and recordings they name (scripts/slides/list.mjs). */
const SLIDE_COURSE_MEDIA = new Set(JSON.parse(readFileSync(join(root, "data/slide-courses.json"), "utf8")).media);
const holdsSlideMedia = path => [...SLIDE_COURSE_MEDIA].some(file => file.startsWith(`${path}/`));

const oneDsdOnly = path => !SLIDE_COURSE_MEDIA.has(path) && !holdsSlideMedia(path) && ONE_DSD_ONLY.some(entry => entry.endsWith("/") ? path === entry.slice(0, -1) || path.startsWith(entry) : path === entry);

/** The file an application serves at an address ("essentials/style.css"), or null when it serves none there. */
export function publicFile(path, unit = unitId(), base = root) {
  const own = join(base, "public-dhs", path);
  if (unit === "dhs" && existsSync(own)) return own;
  const shared = join(base, "public", path);
  return existsSync(shared) && !(unit === "dhs" && oneDsdOnly(path)) ? shared : null;
}

/** Writes the folder one application serves. Anything already there is removed first, so nothing extra is left behind. */
export function stagePublic(target, unit = unitId(), base = root) {
  const source = join(base, "public");
  rmSync(target, { recursive: true, force: true });
  mkdirSync(target, { recursive: true });
  cpSync(source, target, {
    recursive: true,
    verbatimSymlinks: true,
    filter: path => {
      const local = relative(source, path).split(sep).join("/");
      if (local.split("/").some(segment => segment.startsWith(".env"))) return false;
      return !(unit === "dhs" && oneDsdOnly(local));
    },
  });
  if (unit === "dhs") cpSync(join(base, "public-dhs"), target, { recursive: true });
}
