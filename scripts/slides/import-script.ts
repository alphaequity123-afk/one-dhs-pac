/**
 * The slide-script importer with the two things that need Node around it: reading lesson files from disk, and looking
 * for the recordings a script names in a folder of files (public/, unless another folder is given). The importer
 * itself is lib/slides/import-script.ts, which needs no Node; the command line and the website's server use it
 * through this file, so both find recordings the same way.
 *
 * Usage: node scripts/slides/import-script.ts <lesson.json>... --out <course.slides.json> [--report <report.md>]
 *          [--title "Course title"] [--slug course-slug] [--id courseid1] [--summary "A sentence for the start slide."]
 *
 * Imports here are relative, so Node can run this file as it is.
 */
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { mp3Seconds } from "../../lib/courses/builder/in-file.ts";
import { importChecked as importCheckedWith, importScript as importScriptWith, reportText, type ImportOptions as CoreOptions, type RecordingLookup, type ScriptLesson } from "../../lib/slides/import-script.ts";

export { isScriptLesson, KIND_DESIGNS, namedChoice, recordingsNamed, reportText } from "../../lib/slides/import-script.ts";
export type { FoundRecording, ImportNote, ImportReport, RecordingLookup, ScriptLesson, ScriptPractice, ScriptSlide } from "../../lib/slides/import-script.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");

export type ImportOptions = CoreOptions & {
  /**
   * The folder reuse_audio paths are looked for in, when no lookup of the caller's own is given: public/ unless
   * another is named. Each found file becomes the slide's recording, at "/" + its place in the folder.
   */
  publicFolder?: string;
};

/**
 * Finds recordings in a folder of files: an MP3 inside the folder, kept at "/" + its place in it.
 *
 * The importer also runs on the website's server (the Slide builder's "Start from a slide script"); the comments keep
 * the build from tracing the whole project because of these reads in the folder.
 */
export function folderRecordings(folder: string): RecordingLookup {
  const base = resolve(/*turbopackIgnore: true*/ folder);
  return name => {
    const found = join(/*turbopackIgnore: true*/ base, name);
    if (!found.startsWith(base + sep) || !existsSync(/*turbopackIgnore: true*/ found) || !/\.mp3$/i.test(found)) return null;
    const data = readFileSync(/*turbopackIgnore: true*/ found);
    return {
      src: `/${relative(base, found).split(sep).join("/")}`,
      type: "audio/mpeg",
      bytes: statSync(/*turbopackIgnore: true*/ found).size,
      seconds: Math.round(mp3Seconds(data) * 1000) / 1000,
    };
  };
}

const inFolder = ({ publicFolder, ...options }: ImportOptions): CoreOptions => ({ ...options, recording: options.recording ?? folderRecordings(publicFolder ?? join(root, "public")) });

/** The importer, looking for named recordings in a folder of files. */
export const importScript = (lessons: ScriptLesson[], options: ImportOptions = {}) => importScriptWith(lessons, inFolder(options));

/** Imports, counts and checks: the result always passes the slide course checks, or this throws with the problems. */
export const importChecked = (lessons: ScriptLesson[], options: ImportOptions = {}) => importCheckedWith(lessons, inFolder(options));

/** Reads lesson files: each is one lesson, or a list of lessons. */
export function readScript(paths: string[]): ScriptLesson[] {
  return paths.flatMap(path => {
    const value = JSON.parse(readFileSync(path, "utf8")) as ScriptLesson | ScriptLesson[];
    return Array.isArray(value) ? value : [value];
  }).sort((a, b) => a.lesson - b.lesson);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const option = (name: string) => { const at = args.indexOf(`--${name}`); return at >= 0 ? args.splice(at, 2)[1] : undefined; };
  const out = option("out"), reportFile = option("report");
  const options: ImportOptions = { title: option("title"), slug: option("slug"), id: option("id"), summary: option("summary") };
  if (!out || !args.length) throw new Error("Usage: node scripts/slides/import-script.ts <lesson.json>... --out <course.slides.json> [--report <report.md>]");
  const { file, report } = importChecked(readScript(args), options);
  writeFileSync(out, `${JSON.stringify(file, null, 2)}\n`);
  if (reportFile) writeFileSync(reportFile, reportText(report, file.course.title));
  console.log(`${report.slides} slides in ${report.sections} sections written to ${out}. ${report.notes.length} notes${reportFile ? ` in ${reportFile}` : ""}.`);
}
