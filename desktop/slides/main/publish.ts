/**
 * Publishing in Slide Builder, all of it in the main process: a course as it is kept becomes its next published
 * version, and that version's three files (the web copy, the TrainLink file and the course file) are written into the
 * course's folder under Published. The check, the slides' numbers and every byte of the files come from the one
 * publisher the applications share (lib/slides/publish.ts). This module gives it Node's own compression and a reader,
 * and puts what it makes on the disk. The page sends a course's id, and is told what became of it.
 *
 * - The version is kept first, so a file in the folder always belongs to a version that is kept. What can be found
 *   wrong is found before that: an item the check stops at, an earlier version or a file that cannot be read, a disk
 *   without room.
 * - Each file is written a piece at a time beside the place it goes (main/atomic.ts), and none takes its place until
 *   all of them are whole. One that cannot take its place is named, and what was there stays as it was.
 * - The reader keeps to two places: the course's own kept files, by the names they have there, and the program's own
 *   kit files (SLIDE_KIT) in the folder the program runs from. A link that leads out of either is not followed.
 *
 * The same means save one of a version's packages, or the course as a course file, where the person chooses.
 */
import { basename, join } from "node:path";
import { promisify } from "node:util";
import { crc32, deflateRaw } from "node:zlib";
import { courseFileName, tidy } from "../../../lib/slides/course-file";
import { openCourse, toFile } from "../../../lib/slides/draft";
import { courseFile, FileMoved, packageVersion, publishSlideCourse, type PackageFile, type ReadFile, type ReadFixed } from "../../../lib/slides/publish";
import type { SlideCourse } from "../../../lib/slides/schema";
import { mediaWithFiles, packageNames, SLIDE_KIT } from "../../../scripts/courses/package/slides";
import { sizesApart } from "../../../scripts/courses/package/unzip";
import { MOST_BYTES, TOO_LARGE, type AsyncZipTools } from "../../../scripts/courses/package/zip";
import { codeOf, disk, namesIn, readIfThere, WAITS, writer, type Files, type Writer } from "../../main/atomic";
import { refusalFor } from "../../main/folder";
import { within } from "../../main/scheme";
import { turns } from "../../main/store";
import { Refused } from "../../main/validate";
import { slideFileOf, type SlidePackageKind, type SlidePublishedNow, type SlideSaved } from "../shared/bridge";
import { SLIDE_BUILDER } from "./program";
import type { SlideFolder } from "./slide-store";
import { slideFile } from "./validate";
import { fileNames, inOne } from "./words";

type NotPublished = Extract<SlidePublishedNow, { published: false }>;
type Stage = Exclude<NotPublished["stage"], "not-written">;
/** What became of publishing, with the folder as the main process knows it: the page is told of it by a grant. */
export type Done = Omit<Extract<SlidePublishedNow, { published: true }>, "folder"> & { folder: string } | NotPublished;
/** Asks the person where a file goes, offering a name. Gives back the place, or nothing. */
export type Choose = (name: string) => Promise<string | undefined>;

export const GONE = "This course is not kept here any more.";
const changed = (nothing: string, then: string) => `The course kept on this computer has changed since it was opened here, so ${nothing}. Open it again from the list of courses, then ${then}.`;
const NO_ROOM = "There is not enough room on this computer's disk for this course's files. Make room on it, then try again.";
const ALSO = "Another version of this course was published at the same moment, so this one was not. Publish the course again.";
/** What to do about files that are not in the folder, once what stopped them is put right. */
const REMEDY = "Then publish again, which makes a new version, or download this version's web copy and TrainLink file under Published versions.";

const refusal = refusalFor(SLIDE_BUILDER.name);
/** The program's own files a course may name, and a published course holds. */
const KIT = new Set<string>(Object.values(SLIDE_KIT));
const pack = promisify(deflateRaw);
/** Node's own compression at the level the website packs at, so the same version gives the same bytes. */
const ZIP: AsyncZipTools = { deflate: data => pack(data, { level: 9 }), crc32: data => crc32(data) };

/** The program is closing: nothing more is written. */
class Closing extends Error {}

const failed = (problem: string): SlideSaved => ({ saved: false, why: "failed", problem });
/** Why a course is not a whole slide course, made safe to show: the lines quote what it holds. */
const unfit = (problems: readonly string[]) => problems.map(line => tidy(line, 400));

/** `app` is the folder of the program's own files. `most` is the most one zip can hold, when it is not what a zip can (a test). */
export function publisher({ app, fs = disk, waits = WAITS, most = MOST_BYTES }: { app: string; fs?: Files; waits?: number[]; most?: number }) {
  const inTurn = turns(), writers = new Set<Writer>();
  let closing = false;

  /** Reads a course's own files and the program's kit, and nothing else; `sizes` is how large each one read is, by the name it was asked for. */
  const reader = (store: SlideFolder, id: string): { read: ReadFile; fixed: ReadFixed; sizes: Map<string, number> } => {
    const sizes = new Map<string, number>();
    const take = async (name: string, folder: string, file: string | null) => {
      // A file that is held or kept online only is not one that is missing: it stops this, in words of its own.
      try {
        const path = file === null ? undefined : await within(folder, file), data = path === undefined ? undefined : await readIfThere(path, fs, waits);
        if (data) sizes.set(name, data.length);
        return data;
      } catch (error) { throw refusal(error); }
    };
    const fixed = async (address: string) => {
      const data = KIT.has(address) ? await take(address, app, address.slice(1)) : undefined;
      if (!data) throw new Refused(`${SLIDE_BUILDER.name} is missing one of its own files (${address.slice(1)}), so it cannot make the course's files. Install ${SLIDE_BUILDER.name} again.`);
      return data;
    };
    return { sizes, fixed, read: ({ src = "" }) => src.startsWith("bucket:") ? take(src, join(store.folderOf(id), "files"), slideFileOf(src)) : fixed(src) };
  };

  /** Writes a file beside the place it goes. It is whole there, and takes that place only when the writer ends. */
  const beside = async (path: string, file: PackageFile): Promise<Writer> => {
    if (closing) throw new Closing();
    const out = await writer(path, fs, waits);
    writers.add(out);
    try {
      for await (const piece of file.data()) { if (closing) throw new Closing(); await out.write(piece); }
      if (closing) throw new Closing();
      return out;
    } catch (error) { await drop(out); throw error; }
  };
  const drop = async (out: Writer) => { writers.delete(out); await out.cancel(); };
  const place = async (out: Writer) => { try { await out.end(); } finally { writers.delete(out); } };

  /** Why a file could not be made, or could not take its place, and what to do about it; `then` is what follows that. */
  const because = (error: unknown, name: string, course: SlideCourse, then = ""): string => {
    if (closing || error instanceof Closing) return `${SLIDE_BUILDER.name} closed while the files were being written.`;
    if (error instanceof FileMoved) return `A file of this course changed or went away while it was being read: ${fileNames(course).of(error.src)}. Add it to the course again.`;
    if (error instanceof Error && error.message === TOO_LARGE) return `${TOO_LARGE} Leave some of the course's pictures and recordings out, or make them smaller.`;
    const code = codeOf(error);
    if (code === "ENOSPC" || code === "EDQUOT") return `This computer's disk is full. Make room on it${then}.`;
    if (code === "EBUSY" || code === "EPERM" || code === "EACCES") return `${name} is open in another program, or the folder cannot be written in. Close it there${then}.`;
    if (code === "ENOENT" || code === "ENOTDIR") return `The folder for ${name} is no longer where it was.`;
    return refusal(error).message;
  };

  async function publish(store: SlideFolder, id: string, since: string): Promise<Done> {
    const stop = (stage: Stage, problems: string[]): Done => ({ published: false, stage, problems });
    const kept = await store.open(id);
    if (!kept) return stop("gone", [GONE]);
    if (kept.print !== since) return stop("changed", [changed("nothing was published", "publish")]);
    const opened = openCourse(kept.file);
    if (!opened.ok) return stop("format", unfit(opened.problems));
    const earlier = await store.publishedTexts(id), number = earlier.length + 1, { sizes, ...from } = reader(store, id);
    const made = await publishSlideCourse({ course: opened.course, earlier, number, ...from, zip: ZIP, applicationFiles: KIT });
    const names = fileNames(opened.course);
    if (!made.ok) return stop(made.stage, names.in(made.problems));

    // Pictures and recordings go into a zip as they are, so together they are the least one can come to.
    const sizeOf = (wanted: Iterable<{ src?: string }>) => [...wanted].reduce((sum, { src }) => sum + (sizes.get(src!) ?? 0), 0);
    const media = mediaWithFiles(made.course), least = sizeOf(media.filter(item => item.kind !== "captions" && item.kind !== "document"));
    if (least > most) { const [is, room] = sizesApart(least, most); return stop("files", [`This course's pictures and recordings come to ${is}. The most the web copy or the TrainLink file can hold is ${room}. Leave some of them out, or make them smaller.`]); }
    // At most: two packages with the player, the media and the words, and a course file with each file once; and the version.
    const words = Buffer.byteLength(made.text), kit = sizeOf([...KIT].map(src => ({ src }))), once = sizeOf(new Map(media.map(item => [item.src, item])).values());
    if (2 * (sizeOf(media) + kit + words) + once + 2 * words > (await store.room()).free) throw new Refused(NO_ROOM);

    const folder = await store.publishFolder(id, made.course.title), done = await store.publish(slideFile(made.text, id), number);
    if (!done.published) return done.why === "gone" ? stop("gone", [GONE]) : stop("earlier", [ALSO]);
    // The version is kept from here on, so whatever happens next the page is told of it.
    const { version } = done, versions = await store.publishedList(id).catch(() => [version]);
    const whole: { file: PackageFile; out: Writer }[] = [], stopped: string[] = [], not: string[] = [];
    for (const file of made.files) {
      try { whole.push({ file, out: await beside(join(folder, file.name), file) }); } catch (error) {
        // None takes its place unless all of them are whole: the folder goes on holding the files of one version.
        for (const { out } of whole.splice(0)) await drop(out);
        stopped.push(because(error, file.name, made.course));
        not.push(...made.files.map(each => each.name));
        break;
      }
    }
    for (const { file, out } of whole) {
      try { await place(out); } catch (error) { stopped.push(because(error, file.name, made.course)); not.push(file.name); }
    }
    if (not.length) return { published: false, stage: "not-written", version, versions, problems: [...new Set(stopped), `Not written: ${not.join(", ")}.`, REMEDY] };

    const notes = made.notes.length ? [inOne(names.in(made.notes))] : [];
    // What earlier versions left in the folder under names this one has not written stays there, and the person is told.
    const there = await namesIn(folder, fs).catch(() => [] as string[]), now = made.files.map(file => file.name);
    const left = [...new Set(versions.flatMap(({ slug }) => [...Object.values(packageNames({ slug })), courseFileName({ slug })]))].filter(name => there.includes(name) && !now.includes(name));
    if (left.length) notes.push(`Still in the folder, from an earlier version: ${left.join(", ")}.`);
    return { published: true, version, versions, renumbered: made.renumbered, folder, notes, files: whole.map(({ file: { kind, name, use }, out }) => ({ kind, name, use, bytes: out.written })) };
  }

  /** Writes a file where the person chose, in one step, over whatever is there. */
  const save = async (path: string, file: PackageFile, course: SlideCourse): Promise<SlideSaved> => {
    try { await place(await beside(path, file)); return { saved: true }; } catch (error) { return failed(because(error, basename(path), course, ", then try again")); }
  };

  return {
    /**
     * Publishes a course as it is kept now, when that is still the copy `since` stands for: its next version, and that
     * version's files. Publishes of one course wait for the one before. Fails, in plain words, when the program's own
     * files or the courses folder cannot be used.
     */
    publish: (store: SlideFolder, id: string, since: string): Promise<Done> => inTurn(id, () => publish(store, id, since)),
    /** Makes one of a published version's packages again and writes it where the person chooses: the bytes Publish wrote. */
    async savePackage(store: SlideFolder, id: string, number: number, kind: SlidePackageKind, choose: Choose): Promise<SlideSaved> {
      const text = await store.publishedGet(id, number), opened = text === null ? undefined : openCourse(text);
      if (!opened?.ok) return failed(`Version ${number.toLocaleString("en-US")} of this course is not here, or cannot be read.`);
      const { course } = opened, which = kind === "web" ? "web" : "scorm", path = await choose(packageNames(course)[which]);
      if (!path) return { saved: false, why: "canceled" };
      const { read, fixed } = reader(store, id), made = await packageVersion({ file: toFile(course), read, fixed, zip: ZIP, applicationFiles: KIT });
      return made.ok ? save(path, made.files.find(file => file.kind === which)!, course) : failed(inOne(fileNames(course).in(made.problems)));
    },
    /** Writes a course as it is kept now, with its files, as a course file where the person chooses. It need not pass the check. */
    async saveCourseFile(store: SlideFolder, id: string, since: string, choose: Choose): Promise<SlideSaved> {
      const kept = await store.open(id);
      if (!kept) return failed(GONE);
      if (kept.print !== since) return failed(changed("no file was saved", "save the file"));
      const opened = openCourse(kept.file);
      if (!opened.ok) return failed(inOne(unfit(opened.problems)));
      const { course } = opened, path = await choose(courseFileName(course));
      if (!path) return { saved: false, why: "canceled" };
      const made = await courseFile({ file: toFile(course), read: reader(store, id).read, zip: ZIP, applicationFiles: KIT });
      return made.ok ? save(path, made.file, course) : failed(inOne(fileNames(course).in(made.problems)));
    },
    /** The program is closing: takes away what is half written, leaving the files they would have replaced, and writes nothing more. */
    async stop() { closing = true; for (const out of writers) await drop(out); },
  };
}
