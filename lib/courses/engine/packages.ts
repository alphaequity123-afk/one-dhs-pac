/**
 * The two packages a course is made into: a web copy anyone can open, and a SCORM 1.2 file for a learning system.
 *
 * One code for both places a package is made: the command line (scripts/courses/export.ts, which reads the files from
 * this repository) and the course builder's Publish dialog (lib/courses/builder/publish.ts, which fetches them from
 * the application). Nothing here needs Node: whoever calls it hands over the course, its look, the bytes of each file
 * the course names, and the fixed files every package holds. So both places make packages with the same files.
 * See docs/COURSE-ENGINE.md.
 *
 * Imports here are relative, so the export script can load this file with Node as it is.
 */
import { manifest, SCORM_DEFINITIONS } from "../../../scripts/courses/package/manifest.ts";
import { page, type CourseSite } from "../../../scripts/courses/package/page.ts";
import type { ZipEntry } from "../../../scripts/courses/package/zip.ts";
import { backgroundCss, hasBackgrounds, type Look } from "../builder/look.ts";
import { castAddress, PHOTO_WIDTHS, picturesOf, WEBP_WIDTHS, type Course } from "../schema.ts";

export type { ZipEntry } from "../../../scripts/courses/package/zip.ts";

/**
 * The applications a course can be for. Each gives the words in the header of every package and the public address
 * the package's links to the application open. One DSD says One DSD, Disability Services Division (owner choice); One
 * DHS says what that application's own header says, One DHS, People, Access and Culture. A course names its
 * application in `application`; one that names none is for One DSD.
 */
export const APPLICATIONS = {
  dsd: { name: "One DSD", organization: "Disability Services Division", address: "https://dsd.peopleaccessculture.com" },
  dhs: { name: "One DHS", organization: "People, Access and Culture", address: "https://dhs.peopleaccessculture.com" },
} as const;
export type Application = keyof typeof APPLICATIONS;
/** The application a course is for. */
export const applicationOf = (course: { application?: Application }): Application => course.application ?? "dsd";
/** The header words of a course for One DSD. */
export const SITE_NAME = { name: APPLICATIONS.dsd.name, organization: APPLICATIONS.dsd.organization } as const;

/** SCORM 1.2 keeps 4,096 characters for a course. Finished lessons may use this many; the rest is for places in recordings. */
export const FINISHED_LIMIT = 3900;
export const LESSON_ID_LIMIT = 255;

/**
 * The files every package holds beside the course, by their name in the package, with the address the application
 * serves each one at. The compiled scripts are served from public/ (scripts/browser/build.mjs); the rest are kept there.
 */
export const KIT = {
  "course-copy/copy.css": "/course-copy/copy.css",
  "course-copy/copy.js": "/course-copy/copy.js",
  "course-copy/scorm.js": "/course-copy/scorm.js",
  "equity-toolkit-additions/additions.css": "/equity-toolkit-additions/additions.css",
  "equity-toolkit-player/app.js": "/equity-toolkit-player/app.js",
  "equity-toolkit-player/logo-3x.webp": "/equity-toolkit-player/logo-3x.webp",
  "equity-toolkit-player/sans.woff2": "/equity-toolkit-player/sans.woff2",
  "equity-toolkit-player/style.css": "/equity-toolkit-player/style.css",
  ...Object.fromEntries(SCORM_DEFINITIONS.map(name => [name, `/course-copy/scorm12/${name}`])) as Record<(typeof SCORM_DEFINITIONS)[number], string>,
} as const;
export type KitName = keyof typeof KIT;
export type Kit = Record<KitName, Uint8Array>;

/** The address of every file the course shows, plays or offers, once each, in order. */
export function courseFiles(course: Course): string[] {
  const files = new Set<string>();
  // A cover laid out with no photograph shows none, so its picture is not carried.
  const cover = course.coverLayout === "none" ? undefined : course.cover;
  if (cover && "src" in cover) files.add(cover.src);
  if (cover && "base" in cover) for (const width of WEBP_WIDTHS) files.add(`${cover.base}-${width}.webp`);
  for (const lesson of course.lessons) {
    // A spoken introduction is optional.
    if (lesson.introduction) files.add(lesson.introduction.src);
    if (lesson.narration) files.add(lesson.narration.src);
    for (const block of lesson.blocks) {
      // Photographs, pictures and portraits: a picture in one size is one file, a photograph is kept in every size
      // the player offers, and a portrait from the application is one of its cast pictures.
      for (const { picture } of picturesOf(block)) {
        if ("cast" in picture) files.add(castAddress(picture.cast));
        else if ("src" in picture) files.add(picture.src);
        else {
          for (const width of PHOTO_WIDTHS) files.add(`${picture.base}-${width}.avif`);
          for (const width of WEBP_WIDTHS) files.add(`${picture.base}-${width}.webp`);
        }
      }
      if (block.kind === "recording") files.add(block.recording.src);
      if (block.kind === "downloads") for (const item of block.items) files.add(item.href);
      if (block.kind === "scenario") for (const line of block.lines) files.add(castAddress(line.cast));
    }
  }
  return [...files].sort();
}

/** What stops a course from being a package a learning system can keep: lesson ids that are too long. Empty when nothing does. */
export function lessonIdProblem(course: { lessons: readonly { id: string }[] }): string {
  const tooLong = course.lessons.find(lesson => lesson.id.length > LESSON_ID_LIMIT);
  if (tooLong) return `The lesson id "${tooLong.id.slice(0, 40)}..." is too long for a learning system. Use at most ${LESSON_ID_LIMIT} characters.`;
  const finished = JSON.stringify(course.lessons.map(lesson => lesson.id)).length;
  if (finished > FINISHED_LIMIT) return `The lesson ids add up to ${finished} characters, and a learning system can keep ${FINISHED_LIMIT}. Shorten the ids or split the course.`;
  return "";
}

export type PackageInput = {
  /** The packages' name: small letters, numbers and hyphens. */
  id: string;
  course: Course;
  look: Look;
  /** The page of the application the course is on, if it has one; its links to that page stay in the copy. */
  home: string;
  /** The address the copy's links to the application open, when it is not the public address of the course's application. */
  address?: string;
  /** The bytes of a file the course names (an address from courseFiles), or undefined when there is none. */
  file: (address: string) => Uint8Array | undefined;
  kit: Kit;
};

const encoder = new TextEncoder();
const bytes = (text: string) => encoder.encode(text);

/** Both packages, as the files each one holds, in the order they are zipped. */
export function packages({ id, course, look, home, address, file, kit }: PackageInput): { web: ZipEntry[]; scorm: ZipEntry[] } {
  const application = APPLICATIONS[applicationOf(course)];
  const site: CourseSite = { name: application.name, organization: application.organization, address: address ?? application.address };
  const addresses = courseFiles(course);
  const media = addresses.map(at => ({ name: at.slice(1), data: file(at) }));
  const missing = media.filter(entry => !entry.data).map(entry => `/${entry.name}`);
  if (missing.length) throw new Error(`The course names ${missing.length === 1 ? "a file that is" : "files that are"} not there:\n${missing.map(at => `  ${at}`).join("\n")}`);
  const problem = lessonIdProblem(course);
  if (problem) throw new Error(problem);

  // The look travels as the builder's preview gives it to the player: backgrounds beside the course, and their style.
  const styled = hasBackgrounds(look);
  const lookFiles: ZipEntry[] = styled ? [
    { name: "course-copy/look.css", data: bytes(backgroundCss() + "\n") },
    { name: "course-copy/look.js", data: bytes(`window.COURSE_LOOK = ${JSON.stringify(look)};\n`) },
  ] : [];
  const fixed = (name: KitName): ZipEntry => ({ name, data: kit[name] });
  const shared: ZipEntry[] = [
    fixed("course-copy/copy.css"),
    fixed("course-copy/copy.js"),
    { name: "course-copy/course-data.js", data: bytes(`window.COURSE = ${JSON.stringify(course)};\n`) },
    ...lookFiles,
    fixed("equity-toolkit-additions/additions.css"),
    fixed("equity-toolkit-player/app.js"),
    fixed("equity-toolkit-player/logo-3x.webp"),
    fixed("equity-toolkit-player/sans.woff2"),
    fixed("equity-toolkit-player/style.css"),
    ...media as ZipEntry[],
  ];
  const index = (scorm: boolean): ZipEntry => ({ name: "index.html", data: bytes(page({ id, course, site, home, scorm, look: styled })) });
  const scorm: ZipEntry[] = [
    index(true),
    ...SCORM_DEFINITIONS.map(name => fixed(name)),
    fixed("course-copy/scorm.js"),
    ...shared,
  ];
  return {
    web: [index(false), ...shared],
    scorm: [{ name: "imsmanifest.xml", data: bytes(manifest({ id, title: course.title, files: scorm.map(entry => entry.name) })) }, ...scorm],
  };
}
