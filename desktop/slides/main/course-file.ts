/**
 * Opening a course file in Slide Builder: a slide course file (.slide-course.zip), or a course on its own
 * (.slides.json), becomes a new course in the courses folder. It is used by the page's button and the File menu
 * (bridge.ts), and by the command that adds a course with no window.
 *
 * All of the reading is done here, in the main process; the page is told only what became of it. The file is read a
 * piece at a time and never changed. It is checked whole before anything is written, by the rules every application
 * opens a course file by (lib/slides/open-course-file.ts); a course may name the program's own kit files (the font,
 * the logo, the player's files) and no other file that is not in it.
 *
 * What it holds is then written as a new course's: its files first, each under the SHA-256 of its bytes, then the
 * course. The course keeps its own id when no course here has it, listed or deleted; otherwise it is given a new one.
 * So nothing that is kept is ever replaced, and the same file opened twice is two courses.
 *
 * The sentences given back can quote a course a stranger wrote. They are text, and are to be shown as text.
 */
import { join } from "node:path";
import { courseIds, fileText } from "../../../lib/slides/draft";
import { newId } from "../../../lib/slides/ids";
import { openCourseFile, openCourseText, UNREADABLE, type NotOpened, type OpenedMedia } from "../../../lib/slides/open-course-file";
import type { SlideCourse } from "../../../lib/slides/schema";
import { NODE_UNZIP } from "../../../scripts/courses/package/node-tools";
import { SLIDE_KIT } from "../../../scripts/courses/package/slides";
import type { ByteSource } from "../../../scripts/courses/package/unzip";
import { disk, WAITS, writeAtomic, type Files } from "../../main/atomic";
import { text } from "../../main/store";
import type { SlideFileOpened } from "../shared/bridge";
import { aboutFile } from "./slide-files";
import type { SlideFolder } from "./slide-store";
import { slideFile } from "./validate";

export type Added = Exclude<SlideFileOpened, { why: "canceled" }>;

const CANNOT = "This course file cannot be opened.";
const CHANGED = `${CANNOT} It was changed, or could not be read, while it was being opened. Try again, or copy the file to this computer first.`;
const NO_ROOM = "There is not enough room on this computer's disk for this course. Make room on it, then try again.";
/** The program's own files a course may name. */
const KIT = new Set<string>(Object.values(SLIDE_KIT));
/** How many ids are tried for a course before it is given up on. There are so many that the first new one is free. */
const TRIES = 5;

const refused = (problem: string): Added => ({ opened: false, why: "refused", problem });
/** A refusal as one piece of text: what it lists follows its colon, with a comma between names and a full stop at the end. */
function sentence({ problem, details }: NotOpened): string {
  return [problem, ...details.map((line, at) => /[.…]$/.test(line) ? line : `${line}${details[at + 1] === undefined || /^And [\d,]+ more\.$/.test(details[at + 1]) ? "." : ","}`)].join(" ");
}
/** What is said when a course on its own names files that did not come with it. */
const without = (files: number) => files === 0 ? [] : [files === 1
  ? "One file this course uses did not come with it: a .slides.json file holds only the words and the layout. Add that file again in the course, or open the course's .slide-course.zip file, which holds everything."
  : `${files.toLocaleString("en-US")} files this course uses did not come with it: a .slides.json file holds only the words and the layout. Add each one again in the course, or open the course's .slide-course.zip file, which holds everything.`];

/** A file changed, or could not be read, after it was checked. */
class ChangedSince extends Error {}

/** A file on this computer as the openers read one: pieces of it, each whole or a failure. Nothing when it is not a file, or cannot be opened. */
async function fileSource(path: string, fs: Files): Promise<ByteSource & { close(): Promise<void> } | undefined> {
  let handle: Awaited<ReturnType<Files["open"]>>, size: number;
  try {
    const found = await fs.stat(path);
    if (!found.isFile()) return undefined;
    size = found.size;
    handle = await fs.open(path, "r");
  } catch { return undefined; }
  return {
    size,
    async read(at, length) {
      const piece = new Uint8Array(length);
      for (let filled = 0; filled < length;) {
        const { bytesRead } = await handle.read(piece, filled, length - filled, at + filled);
        if (!bytesRead) throw new Error("The file ends before it should.");
        filled += bytesRead;
      }
      return piece;
    },
    close: () => handle.close().catch(() => undefined),
  };
}

/** Whether a file is a course on its own rather than a zip: by what it begins with, and by its name when that does not say. */
async function isText(path: string, source: ByteSource): Promise<boolean> {
  let start: Uint8Array = new Uint8Array();
  // A file that cannot be read says nothing here: opening it, whichever way, says that it could not be read.
  try { start = await source.read(0, Math.min(2, source.size)); } catch { /* Said by the opener. */ }
  if (start[0] === 0x50 && start[1] === 0x4b) return false;
  return start[0] === 0x7b || path.toLowerCase().endsWith(".json");
}

/**
 * Adds the course a file holds to the courses folder as a new course, and answers with it as a list shows it; or says
 * in a sentence why the file was not opened. Nothing is left behind when it is refused, and nothing of a course is
 * listed until all of it is there. It fails, with the system's own error, only when the courses folder cannot be
 * written.
 */
export async function addCourseFile(path: string, store: SlideFolder, fs: Files = disk, waits: number[] = WAITS): Promise<Added> {
  const source = await fileSource(path, fs);
  if (!source) return refused(UNREADABLE);
  try {
    let course: SlideCourse, media: OpenedMedia[] = [], notes: string[] = [];
    if (await isText(path, source)) {
      const opened = await openCourseText(source, { applicationFiles: KIT });
      if (!opened.ok) return refused(sentence(opened));
      course = opened.file.course;
      notes = without(opened.missing.length);
    } else {
      const opened = await openCourseFile(source, NODE_UNZIP, { applicationFiles: KIT });
      if (!opened.ok) return refused(sentence(opened));
      course = opened.file.course;
      media = opened.media;
    }
    const words = Buffer.byteLength(fileText(course));
    if (words + media.reduce((sum, file) => sum + file.bytes, 0) > (await store.room()).free) return refused(NO_ROOM);

    const titles = new Map(course.media.flatMap(item => item.src && item.title ? [[item.src, item.title]] : []));
    /** Writes the course's files in its folder: each read again, and checked again against its name as it is. */
    const files = async (folder: string) => {
      for (const file of media) {
        const data = await file.read().catch(() => { throw new ChangedSince(); });
        await writeAtomic(join(folder, "files", file.name), data, fs, waits);
        await writeAtomic(join(folder, "about", `${file.name}.json`), text(aboutFile(file.kind, file.type, data, titles.get(file.src))), fs, waits);
      }
    };
    const used = courseIds(course);
    for (let tries = 0; tries < TRIES; tries++) {
      try {
        const made = await store.start(slideFile(fileText(course)), media.length ? files : undefined);
        if (made.started) return { opened: true, course: made.course, notes };
      } catch (error) {
        if (error instanceof ChangedSince) return refused(CHANGED);
        throw error;
      }
      const id = newId(used);
      used.add(id);
      course = { ...course, id };
    }
    throw new Error("No id was free for the course.");
  } finally { await source.close(); }
}
