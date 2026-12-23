/**
 * The main process's side of Slide Builder's bridge (slides/shared/bridge.ts). Each call from the page is checked
 * (validate.ts) and then acted on here. This module knows nothing of Electron: the windows it needs (Save, Open, a
 * folder) and the folder it shows are handed in, so the tests call it directly with the same checks the program runs.
 *
 * The courses folder itself (opening it, choosing and moving it, writing where the person chose) is the code Course
 * Builder's bridge is built on (main/folder.ts), told that the program is Slide Builder. Files are written in three
 * places only: inside the courses folder, by a slide course's id and a name the program gives; in Slide Builder's own
 * data folder, for a copy put aside; and in a place the person has just chosen in a system window, which the page
 * knows only as a grant. A page that sends a path in place of a grant, an id or a name is refused.
 */
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import type { FolderNote, Granted } from "../../shared/bridge";
import { readIfThere, removeFile, writeAtomic } from "../../main/atomic";
import { keptFolder, refusalFor, troubleWords, whyWords, type FolderDeps, type Program } from "../../main/folder";
import { COURSE_BUILDER } from "../../main/move";
import { PUBLISH_LIMIT, tooLong } from "../../main/names";
import { within } from "../../main/scheme";
import { isObject, text } from "../../main/store";
import { Refused } from "../../main/validate";
import type { Bridge, SlideFileKind, SlideFileOpened, SlidePublishedNow, Trouble } from "../shared/bridge";
import { addCourseFile } from "./course-file";
import { SLIDE_BUILDER } from "./program";
import { GONE, publisher } from "./publish";
import { slideFiles, type Adding, type Limits } from "./slide-files";
import { namedIn, slideFolder, type SlideFolder } from "./slide-store";
import * as check from "./validate";

export type Windows = FolderDeps["windows"] & {
  /** The system's Save window, offering a name. Gives back the place chosen, or nothing. */
  save(name: string): Promise<string | undefined>;
  /** The system's Open window for a file to add to a course, offering the kinds wanted. Gives back the file chosen, or nothing. */
  open(kinds: readonly SlideFileKind[]): Promise<string | undefined>;
  /** The system's Open window for a course file. Gives back the file chosen, or nothing. */
  courseFile(): Promise<string | undefined>;
};
export type Deps = FolderDeps & {
  windows: Windows;
  /** The folder of the program's own files, where the player's files that go into a published course are. */
  app: string;
  /** The course file the person chose in the menu's Open window, by the word the page was told. It is handed over once. */
  chosen?(token: string): { path: string; name: string } | undefined;
  /** A folder of Slide Builder's own, outside the courses folder, for changes that are not kept yet. */
  aside?: string;
  /** The most each kind of file may hold, when it is not what a slide course takes everywhere (a test of a very large file). */
  limits?: Limits;
  /** The most one published file may hold, when it is not what a zip can (a test of a very large course). */
  most?: number;
  /** How long to wait before each further try of a file another program holds, when it is not the usual (a test of one it never lets go). */
  waits?: number[];
};

/** Slide Builder, as the folder's own code knows a program (main/folder.ts): its name, its folders, its store. */
const PROGRAM: Program<SlideFolder> = { name: SLIDE_BUILDER.name, moving: SLIDE_BUILDER, open: (root, fs) => slideFolder(root, fs), publishedName: check.saveName };
/** What the page is told when a call fails: plain words, in Slide Builder's name, and never a path or the system's own message. */
export const refusal = refusalFor(PROGRAM.name);
const WHY = whyWords(PROGRAM.name), TROUBLE = troubleWords(PROGRAM.name, COURSE_BUILDER.name);
const KINDS: readonly SlideFileKind[] = ["picture", "audio", "captions", "document"];
const CHOOSE_AGAIN = "That course file was chosen too long ago, or has been opened already. Choose it again.";

export function bridge(deps: Deps) {
  const kept = keptFolder(deps, PROGRAM);
  const { fs, grant } = kept, courses = kept.open;
  const filesIn = (folder: SlideFolder) => slideFiles(folder, fs, deps.waits, deps.limits);
  const publishing = publisher({ app: deps.app, fs, waits: deps.waits, most: deps.most });
  const asideName = (id: string) => join(deps.aside ?? "", `${id}.slides.json`);
  /** The copy put aside for a course, when the file there is one the program put there for that course. */
  const aside = async (id: string): Promise<{ against: string; text: string } | undefined> => {
    if (!deps.aside) return undefined;
    const bytes = await readIfThere(asideName(id), fs).catch(() => undefined);
    if (!bytes) return undefined;
    try { const value: unknown = JSON.parse(bytes.toString("utf8")); return isObject(value) && value.kind === "slides" && value.id === id && typeof value.against === "string" && typeof value.text === "string" ? { against: value.against, text: value.text } : undefined; } catch { return undefined; }
  };
  // Files on their way in from the page, each known to it only by a random word.
  const adders = new Map<string, Adding>();
  const adder = (id: unknown): Adding => { const found = adders.get(check.token(id)); if (!found) throw new Refused(check.NOT_UNDERSTOOD); return found; };

  // Work that writes many files in the courses folder, one after another, and a move of that folder never cross: what
  // was still to be written would be left behind. Whichever comes second is refused, and can be asked for again.
  let working = 0, moving = false;
  const atWork = async <Result>(act: () => Promise<Result>): Promise<Result> => {
    if (moving) throw new Refused("The courses are being moved to another folder. Wait for that to finish, then try again.");
    working++;
    try { return await act(); } finally { working--; }
  };
  /** Adds the course a file holds as a new course: the file is named by the program or by the person in a system window, never by the page. */
  const addFile = (path: string) => atWork(async () => addCourseFile(path, await courses(), fs));

  const calls: { [Name in keyof Bridge]: (...args: unknown[]) => ReturnType<Bridge[Name]> } = {
    // The courses folder itself, and files written where the person chose (main/folder.ts).
    ...kept.calls,
    move: async (to, how) => {
      if (working || adders.size) throw new Refused("A course is still being opened, added to or published. Wait for it to finish, then move the courses.");
      moving = true;
      try { return await kept.calls.move(to, how); } finally { moving = false; }
    },
    trouble: async (): Promise<Trouble | null> => { const found = await kept.calls.trouble(); return found ? { ...found, words: TROUBLE[found.kind] } : null; },

    slideList: async () => (await courses()).list(),
    slideUnread: async (): Promise<FolderNote[]> => (await (await courses()).unread()).map(item => ({ part: item.part, file: item.file, why: WHY[item.why] })),
    slideStart: async (file, from) => {
      const checked = check.slideFile(file), source = from === undefined ? undefined : check.slideId(from);
      return atWork(async () => (await courses()).start(checked, source));
    },
    slideOpenFile: async (token): Promise<SlideFileOpened> => {
      const word = token === undefined ? undefined : check.token(token);
      // Why the courses folder is not open is said before anything is asked, and before the word is used up.
      await courses();
      if (word !== undefined) { const chosen = deps.chosen?.(word); return chosen ? addFile(chosen.path) : { opened: false, why: "refused", problem: CHOOSE_AGAIN }; }
      const path = await deps.windows.courseFile();
      return path ? addFile(path) : { opened: false, why: "canceled" };
    },
    slideRemove: async (id, forGood) => (await courses()).remove(check.slideId(id), forGood === undefined ? false : check.flag(forGood)),
    slideRestore: async id => (await courses()).restore(check.slideId(id)),
    slideOpen: async id => (await courses()).open(check.slideId(id)),
    slidePut: async (id, file, since, over) => {
      const course = check.slideId(id), print = check.print(since), anyway = over === undefined ? false : check.flag(over);
      let checked: check.Checked;
      // A file that will be refused again until the course changes is an answer, with why; anything else fails.
      try { checked = check.slideFile(file, course); } catch (error) { if (error instanceof check.Unfit) return { kept: false, why: "refused", problem: error.message }; throw error; }
      return (await courses()).put(checked, print, anyway);
    },
    slideAsideGet: async id => {
      const course = check.slideId(id), found = await aside(course);
      if (!found) return null;
      const opened = await (await courses()).open(course);
      return opened && opened.print === found.against ? found.text : null;
    },
    slideAsidePut: async (id, file, against) => {
      const course = check.slideId(id), print = check.print(against);
      if (typeof file !== "string") throw new Refused(check.NOT_UNDERSTOOD);
      check.slideFile(file, course);
      if (!deps.aside) throw new Refused(check.NOT_UNDERSTOOD);
      await fs.mkdir(deps.aside, { recursive: true });
      await writeAtomic(asideName(course), text({ kind: "slides", id: course, against: print, text: file }), fs);
    },
    slideAsideClear: async id => { const course = check.slideId(id); if (deps.aside) await removeFile(asideName(course), fs); },

    slideKeepVersion: async (id, how) => (await courses()).keepVersion(check.slideId(id), check.versionHow(how)),
    slideListVersions: async id => (await courses()).listVersions(check.slideId(id)),
    slideGetVersion: async (id, time) => (await courses()).getVersion(check.slideId(id), check.versionTime(time)),
    slideRemoveVersion: async (id, time) => { await (await courses()).removeVersion(check.slideId(id), check.versionTime(time)); },
    slidePublishedList: async id => (await courses()).publishedList(check.slideId(id)),
    slidePublishedGet: async (id, number) => (await courses()).publishedGet(check.slideId(id), check.number(number)),
    slidePublish: async (id, number, file) => {
      const course = check.slideId(id), next = check.number(number);
      return (await courses()).publish(check.slideFile(file, course), next);
    },
    slidePublishNow: async (id, since) => {
      const course = check.slideId(id), print = check.print(since);
      return atWork(async (): Promise<SlidePublishedNow> => {
        const done = await publishing.publish(await courses(), course, print);
        return done.published ? { ...done, folder: { grant: grant({ kind: "folder", path: done.folder }, Infinity), path: done.folder } } : done;
      });
    },
    slideSavePackage: async (id, number, kind) => {
      const course = check.slideId(id), version = check.number(number), which = check.packageKind(kind);
      return atWork(async () => publishing.savePackage(await courses(), course, version, which, deps.windows.save));
    },
    slideSaveCourseFile: async (id, since) => {
      const course = check.slideId(id), print = check.print(since);
      return atWork(async () => publishing.saveCourseFile(await courses(), course, print, deps.windows.save));
    },

    slideAddChosen: async (id, wanted) => {
      const course = check.slideId(id), kinds = check.kinds(wanted), folder = await courses();
      if (!await folder.isKept(course)) throw new Refused(GONE);
      const path = await deps.windows.open(kinds ?? KINDS);
      return path ? atWork(() => filesIn(folder).copyFrom(course, path, kinds)) : { ok: false, why: "canceled" };
    },
    slideAddBegin: async (id, name, bytes, wanted) => {
      const course = check.slideId(id), file = check.uploadName(name), size = check.size(bytes), kinds = check.kinds(wanted);
      return atWork(async () => {
        const adding = await filesIn(await courses()).begin(course, file, size, kinds), writer = randomBytes(16).toString("hex");
        adders.set(writer, adding);
        return writer;
      });
    },
    slideAddChunk: async (id, bytes) => {
      const adding = adder(id), part = check.chunk(bytes);
      try { return await adding.write(part); } catch (error) { adders.delete(id as string); await adding.cancel().catch(() => undefined); throw error; }
    },
    slideAddEnd: async id => { const adding = adder(id); adders.delete(id as string); return adding.end(); },
    slideAddCancel: async id => { const adding = adders.get(check.token(id)); if (adding) { adders.delete(id as string); await adding.cancel(); } },
    slideFiles: async id => filesIn(await courses()).list(check.slideId(id)),
    slideFileRemove: async (id, file) => {
      const course = check.slideId(id), name = check.fileName(file);
      // A copy of changes put aside may name the file too: it is as much the person's work as the kept course.
      return filesIn(await courses()).remove(course, name, async () => namedIn((await aside(course))?.text ?? ""));
    },
    slideCaptions: async (id, file) => {
      const course = check.slideId(id), name = check.fileName(file);
      return filesIn(await courses()).captions(course, name);
    },

    slideChooseSave: async name => {
      const path = await deps.windows.save(check.saveName(name));
      return path ? { grant: grant({ kind: "file", path }), path } : null;
    },
    slideChoosePublish: async (course, choose): Promise<Granted | null> => {
      const { id, title } = check.publishing(course);
      if (!check.flag(choose)) {
        const path = await (await courses()).publishFolder(id, title);
        return { grant: grant({ kind: "folder", path }, Infinity), path };
      }
      const path = await deps.windows.folder("Choose a folder to publish into", "Publish here");
      if (!path) return null;
      const long = tooLong(path, PUBLISH_LIMIT);
      if (long) throw new Refused(long);
      return { grant: grant({ kind: "folder", path }, Infinity), path };
    },
  };
  return {
    calls: kept.guard(calls),
    /**
     * Where a file kept with a slide course is, for the program's own address (scheme.ts): inside that course's own
     * folder of files and nowhere else, also by way of a link. Nothing while the courses folder is not open.
     */
    kept: async (course: string, file: string): Promise<string | undefined> => { const folder = kept.current(); return folder ? within(join(folder.folderOf(course), "files"), file) : undefined; },
    /** The courses folder, opened (refused in plain words while it is not), and Slide Builder's own names in it. */
    open: courses,
    /** Adds the course a file on this computer holds as a new course, as slideOpenFile does. For the program itself: no call of the page's names a path. */
    addCourseFile: addFile,
    grant,
    /** True while a call from the page is still at work: a course being kept, a file being written. */
    busy: kept.busy,
    /** Settles when no call is at work any more. */
    idle: kept.idle,
    /** Stops every file on its way in, and every write of a saved or published file, leaving what they would have replaced as it is. */
    async stop() { for (const [id, adding] of adders) { adders.delete(id); await adding.cancel().catch(() => undefined); } await publishing.stop(); await kept.stop(); },
  };
}
