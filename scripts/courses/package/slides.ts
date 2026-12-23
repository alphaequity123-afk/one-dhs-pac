/**
 * The two packages a slide course is made into, through the course engine's one packager: a web copy anyone can open by
 * double-clicking index.html, and a SCORM 1.2 file for TrainLink. The zips are written by package/zip.ts, the manifest
 * by package/manifest.ts with the same three definition files, and the SCORM runtime is browser/course-copy/scorm.ts,
 * unchanged. See docs/COURSE-ENGINE.md ("A second kind of course") and docs/SLIDE-BUILDER.md.
 *
 * Nothing here needs Node: whoever calls it hands over the course file, the bytes of each media file (by media id) and
 * the fixed files every package holds. `slidePackageSources` makes the same two lists with each media file read only
 * when the zip writer reaches it, for courses too large to hold whole (lib/slides/publish.ts). The command line (scripts/courses/export.ts) compiles the player from browser/
 * and reads media from public/, a folder or the media bucket; the application (lib/slides/server/publish.ts) reads the
 * same files from public/ and the bucket. So both places make the same packages, byte for byte.
 *
 * - Author notes and "say as" words are left out (lib/slides/learner.ts), so no author note reaches a package.
 * - Captions kept in files travel inside the course data as cues, so they work from a folder.
 * - The manifest's identifier is "course-<permanent id>", so it stays the same when slides are added or moved.
 *
 * Imports here are relative, so scripts can load this file with Node as it is.
 */
import { siteOf } from "../../../lib/slides/applications.ts";
import { readVtt } from "../../../lib/slides/captions.ts";
import { fileNameOf, learnerCourse, type LearnerCourse } from "../../../lib/slides/learner.ts";
import type { MediaItem, SlideCourse, SlideCourseFile } from "../../../lib/slides/schema.ts";
import { escapeXml as esc, manifest, SCORM_DEFINITIONS } from "./manifest.ts";
import type { CourseSite } from "./page.ts";
import type { ZipEntry, ZipSource } from "./zip.ts";

export type { ZipEntry, ZipSource } from "./zip.ts";

/** The player's scripts, in the order the page loads them. The SCORM runtime comes before them in a package. */
export const PLAYER_SCRIPTS = ["slide-player/wording.js", "slide-player/engine.js", "slide-player/saving.js", "slide-player/media.js", "slide-player/app.js"] as const;

/**
 * The files every slide package holds beside the course, by their name in the package, with the address the
 * application serves each one at. The scripts are compiled from browser/ (scripts/browser/build.mjs); the rest are kept
 * in public/.
 */
export const SLIDE_KIT = {
  "slide-player/wording.js": "/slide-player/wording.js",
  "slide-player/engine.js": "/slide-player/engine.js",
  "slide-player/saving.js": "/slide-player/saving.js",
  "slide-player/media.js": "/slide-player/media.js",
  "slide-player/app.js": "/slide-player/app.js",
  "slide-player/style.css": "/slide-player/style.css",
  "course-copy/copy.css": "/course-copy/copy.css",
  "course-copy/scorm.js": "/course-copy/scorm.js",
  "equity-toolkit-player/sans.woff2": "/equity-toolkit-player/sans.woff2",
  "equity-toolkit-player/logo-3x.webp": "/equity-toolkit-player/logo-3x.webp",
  ...Object.fromEntries(SCORM_DEFINITIONS.map(name => [name, `/course-copy/scorm12/${name}`])) as Record<(typeof SCORM_DEFINITIONS)[number], string>,
} as const;
export type SlideKitName = keyof typeof SLIDE_KIT;
export type SlideKit = Record<SlideKitName, Uint8Array>;

/** A file's ending, from its address or bucket name: ".mp3". */
export const ending = (src: string) => /\.[a-z0-9]{1,5}$/i.exec(src)?.[0].toLowerCase() ?? "";

/** Letters that do not come apart into a plain one and its mark. */
const PLAIN_LETTERS: Record<string, string> = { đ: "d", Đ: "D", ø: "o", Ø: "O", ł: "l", Ł: "L", ß: "ss", æ: "ae", Æ: "AE", œ: "oe", Œ: "OE" };
/** A name in letters every learning system and computer takes: "Guía (Español)" becomes "Guia-Espanol". */
const plainName = (name: string) => name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[đĐøØłŁßæÆœŒ]/g, letter => PLAIN_LETTERS[letter])
  .replace(/[^A-Za-z0-9]+/g, "-").replace(/^-/, "").slice(0, 60).replace(/-$/, "");

/**
 * Where each file of a course is in a package: media/<id>.<ext>. A file learners take away goes by a name of its own,
 * downloads/Planning-Sheet.docx, because a copy opened from a folder saves a file under the name it has there.
 */
export function packagedNames(course: SlideCourse): (item: MediaItem) => string {
  const names = new Map<string, string>(), taken = new Set<string>();
  for (const entry of course.downloads) {
    const src = course.media.find(item => item.id === entry.media)?.src;
    if (!src || names.has(entry.media)) continue;
    const end = ending(src), words = plainName(fileNameOf(entry.title, src).slice(0, -end.length || undefined)) || "Download";
    let name = `downloads/${words}${end}`;
    for (let n = 2; taken.has(name.toLowerCase()); n++) name = `downloads/${words}-${n}${end}`;
    taken.add(name.toLowerCase());
    names.set(entry.media, name);
  }
  return item => names.get(item.id) ?? `media/${item.id}${ending(item.src ?? "")}`;
}

/** Every media item that has a file, in the course's order. */
export const mediaWithFiles = (course: SlideCourse) => course.media.filter(item => item.src);

const decoder = new TextDecoder();

/**
 * The learner's copy of a course: author notes left out, each file at `src(item)`, and the cues of captions kept in a
 * file read from that file's bytes.
 *
 * A package must hold every caption, so a missing or unreadable captions file stops it. The pages the application
 * serves pass `missing: "leave-out"`: those captions are left out and the course still opens (the Check lists
 * captions that are missing).
 */
export function learnerCopy(course: SlideCourse, bytes: (item: MediaItem) => Uint8Array | undefined, src: (item: MediaItem) => string = packagedNames(course), missing: "stop" | "leave-out" = "stop"): LearnerCourse {
  return learnerCourse(course, {
    src,
    cues: item => {
      const data = bytes(item);
      if (!data) {
        if (missing === "leave-out") return undefined;
        throw new Error(`The captions file ${item.src} for ${item.id} is not there.`);
      }
      try {
        return readVtt(decoder.decode(data));
      } catch (error) {
        if (missing === "leave-out") return undefined;
        throw new Error(`The captions file ${item.src} for ${item.id} could not be read. ${(error as Error).message}`);
      }
    },
  });
}

/** window.SLIDE_COURSE, as a plain script's text. */
export function courseData(course: LearnerCourse): string {
  return `window.SLIDE_COURSE = ${JSON.stringify(course).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029")};\n`;
}

export type PageOptions = {
  course: Pick<LearnerCourse, "id" | "title">;
  /** Whose course it is, and where its site addresses ("/learn") open: the site's own address, or '' inside it. */
  site: CourseSite;
  scorm: boolean;
  /** Where the fixed files are: '' beside the page in a package, '/' in the application. */
  assets?: string;
  /** The course data as a script of its own beside the page (a package), or written into the page (the application). */
  data?: { inline: string };
  /** The owner's preview: the player keeps nothing, and opens at a slide in a view. */
  preview?: { start?: string; view?: "slide" | "reading" };
};

/** The player's page. */
export function playerPage({ course, site, scorm, assets = "", data, preview }: PageOptions): string {
  const at = (name: string) => `${assets}${name}`;
  // Ordinary scripts in order, not modules: a browser refuses modules when a page is opened by double-clicking it.
  const scripts = [
    data ? `<script>${data.inline}</script>` : `<script src="${at("slide-player/course-data.js")}"></script>`,
    ...(scorm ? [`<script src="${at("course-copy/scorm.js")}"></script>`] : []),
    ...PLAYER_SCRIPTS.map(src => `<script src="${at(src)}"></script>`),
  ];
  const previewAttributes = preview
    ? ` data-preview=""${preview.start ? ` data-start="${esc(preview.start)}"` : ""}${preview.view ? ` data-view="${preview.view}"` : ""}`
    : "";
  return `<!doctype html>
<html lang="en" data-course="${esc(course.id)}" data-site="${esc(site.address)}"${previewAttributes}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#003865">
<title>${esc(course.title)}</title>
<link rel="icon" href="data:,">
<link rel="stylesheet" href="${at("slide-player/style.css")}">
<link rel="stylesheet" href="${at("course-copy/copy.css")}">
</head>
<body data-slide-player>
<a href="#main" class="skip">Skip to the slide</a>
<header class="dhs-header"><div class="dhs-header__row"><img class="dhs-header__logo" src="${at("equity-toolkit-player/logo-3x.webp")}" width="340" height="72" alt="Minnesota Department of Human Services"><p class="dhs-header__name"><strong>${esc(site.name)}</strong> ${esc(site.organization)}</p>${scorm ? '<button id="exit-course" class="button" hidden>Exit course</button>' : ""}</div></header>
<p id="copy-notice" role="alert" hidden></p>
<main id="main" tabindex="-1"><noscript>Please turn on JavaScript to open the course.</noscript></main>
${scripts.join("\n")}
</body>
</html>
`;
}

export type SlidePackageInput = {
  file: SlideCourseFile;
  /** The bytes of each media item's file, by media id. */
  media: ReadonlyMap<string, Uint8Array>;
  kit: SlideKit;
  /** Whose course the packages say it is. Left out, it is the application the course names, or One DSD when it names none. */
  site?: CourseSite;
};

const encoder = new TextEncoder();
const bytes = (text: string) => encoder.encode(text);

/** The media a course names whose files were not handed over, as their addresses. */
export function missingMedia(course: SlideCourse, media: ReadonlyMap<string, Uint8Array>): string[] {
  return mediaWithFiles(course).filter(item => !media.has(item.id)).map(item => item.src!);
}

/**
 * The files of both packages, in the order they are zipped. `held` gives what stands for each media file's bytes: the
 * bytes themselves, or a way to read them later. Every other file is made here.
 */
function packageFiles<D>(file: SlideCourseFile, learner: LearnerCourse, kit: SlideKit, site: CourseSite, held: (item: MediaItem) => D): Record<"web" | "scorm", { name: string; data: Uint8Array | D }[]> {
  type Entry = { name: string; data: Uint8Array | D };
  const course = file.course;
  const fixed = (name: SlideKitName): Entry => ({ name, data: kit[name] });
  const page = (scorm: boolean): Entry => ({ name: "index.html", data: bytes(playerPage({ course: learner, site, scorm })) });
  const player: Entry[] = [
    ...PLAYER_SCRIPTS.map(fixed),
    fixed("slide-player/style.css"),
    fixed("course-copy/copy.css"),
    fixed("equity-toolkit-player/sans.woff2"),
    fixed("equity-toolkit-player/logo-3x.webp"),
  ];
  const nameOf = packagedNames(course);
  const files: Entry[] = mediaWithFiles(course).map(item => ({ name: nameOf(item), data: held(item) }));
  const data: Entry = { name: "slide-player/course-data.js", data: bytes(courseData(learner)) };
  const scorm: Entry[] = [page(true), data, fixed("course-copy/scorm.js"), ...player, ...files, ...SCORM_DEFINITIONS.map(fixed)];
  return {
    web: [page(false), data, ...player, ...files],
    scorm: [{ name: "imsmanifest.xml", data: bytes(manifest({ id: course.id, title: course.title, files: scorm.map(entry => entry.name) })) }, ...scorm],
  };
}

/** Both packages, as the files each one holds, in the order they are zipped. */
export function slidePackages({ file, media, kit, site = siteOf(file.course) }: SlidePackageInput): { web: ZipEntry[]; scorm: ZipEntry[] } {
  const course = file.course;
  const missing = missingMedia(course, media);
  if (missing.length) throw new Error(`The course names ${missing.length === 1 ? "a file that is" : "files that are"} not there:\n${missing.map(src => `  ${src}`).join("\n")}`);
  return packageFiles(file, learnerCopy(course, item => media.get(item.id)), kit, site, item => media.get(item.id)!);
}

export type SlideSourceInput = {
  file: SlideCourseFile;
  /**
   * The bytes of a captions file. Asked for every captions file while the lists are made, because captions travel
   * inside the course data as cues; the bytes are not kept afterwards.
   */
  captions: (item: MediaItem) => Uint8Array | undefined;
  /** The bytes of one media item's file. Asked each time a zip writer reaches the file, and not before. */
  read: (item: MediaItem) => Uint8Array | Promise<Uint8Array>;
  kit: SlideKit;
  /** Whose course the packages say it is. Left out, it is the application the course names, or One DSD when it names none. */
  site?: CourseSite;
};

/**
 * Both packages, as `slidePackages` gives them, for `zipStream`: the same files in the same order, with each media
 * file read when the writer reaches it rather than held from the start. Zipped, they are the same bytes
 * (tests/slides-desktop-publish.test.ts).
 */
export function slidePackageSources({ file, captions, read, kit, site = siteOf(file.course) }: SlideSourceInput): { web: ZipSource[]; scorm: ZipSource[] } {
  return packageFiles(file, learnerCopy(file.course, captions), kit, site, item => () => read(item));
}

/** The packages' names: "<short name>-web.zip" and "<short name>-scorm12.zip". */
export const packageNames = (course: Pick<SlideCourse, "slug">) => ({ web: `${course.slug}-web.zip`, scorm: `${course.slug}-scorm12.zip` });
