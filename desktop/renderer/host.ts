/**
 * The builder's host in the desktop application (lib/courses/builder/host.ts): courses kept as files in the courses
 * folder, saving and publishing through the system's own windows, all by way of the bridge (shared/bridge.ts).
 * `desktopHost` takes the bridge as a value, so the tests join it straight to the main process's side.
 */
import type { BuilderHost, FileData, MovePlan, OpenTrouble, WayOn } from "@/lib/courses/builder/host";
import { fromApplication } from "@/lib/courses/builder/publish";
import type { CourseRecord, CourseStore, KeptFile, VersionRecord } from "@/lib/courses/builder/store";
import { CHUNK, FULL, type KeptAbout, type PageBridge, type Trouble } from "../shared/bridge";

/**
 * The words of a refusal from the main process, without what the bridge puts in front of them. A full disk is named
 * as a browser names it, so the builder says the same thing it says wherever it runs.
 */
export function plain(error: unknown): Error {
  const said = error instanceof Error ? error.message : String(error);
  const words = /Refused: (.*)$/s.exec(said)?.[1];
  const told = new Error(words ?? "Course Builder could not reach the courses folder. Try again.");
  if (words === FULL) told.name = "QuotaExceededError";
  return told;
}
const asked = async <T>(call: Promise<T>): Promise<T> => { try { return await call; } catch (error) { throw plain(error); } };

const encoder = new TextEncoder();
/** A file's parts as pieces small enough for one call each. Words are cut between letters, never inside one. */
export function* pieces(data: FileData, size = CHUNK): Generator<Uint8Array> {
  for (const part of Array.isArray(data) ? data : [data]) {
    if (typeof part === "string") {
      const step = Math.floor(size / 3);
      for (let at = 0; at < part.length;) {
        let end = Math.min(part.length, at + step);
        const last = part.charCodeAt(end - 1);
        if (end < part.length && last >= 0xd800 && last <= 0xdbff) end--;
        yield encoder.encode(part.slice(at, end));
        at = end;
      }
    } else for (let at = 0; at < part.length; at += size) yield part.subarray(at, Math.min(part.length, at + size));
  }
}

/** Reads the bytes of a file the application serves at an address of its own. */
export type Read = (address: string) => Promise<Blob>;
const readHere: Read = async address => {
  const response = await fetch(address, { cache: "no-store" });
  if (!response.ok) throw new Error(`${address} did not give its file.`);
  return response.blob();
};

/** The courses folder as the builder's store. */
export function folderStore(bridge: PageBridge, read: Read = readHere): CourseStore {
  // A file's bytes never change under one name and fingerprint, so each is read from the disk once.
  const blobs = new Map<string, Blob>();
  const blobOf = async (about: KeptAbout) => {
    const key = `${about.course}/${about.file}/${about.print}`;
    let blob = blobs.get(key);
    if (!blob) { blob = new Blob([await read(`/kept/${about.course}/${about.file}`)], { type: about.type }); blobs.set(key, blob); }
    return blob;
  };
  return {
    capacity: Infinity,
    keepsFiles: true,
    list: () => asked(bridge.list()) as Promise<CourseRecord[]>,
    get: id => asked(bridge.get(id)) as Promise<CourseRecord | undefined>,
    put: record => asked(bridge.put(record)),
    remove: async id => { await asked(bridge.remove(id)); for (const key of blobs.keys()) if (key.startsWith(`${id}/`)) blobs.delete(key); },
    listVersions: id => asked(bridge.listVersions(id)) as Promise<VersionRecord[]>,
    putVersion: version => asked(bridge.putVersion(version)),
    removeVersion: (id, time) => asked(bridge.removeVersion(id, time)),
    listFiles: async id => {
      const kept: KeptFile[] = [];
      for (const about of await asked(bridge.listFiles(id))) kept.push({ course: about.course, file: about.file, type: about.type, name: about.name, print: about.print, data: await blobOf(about) });
      return kept;
    },
    putFile: async file => {
      await asked(bridge.putFile({ course: file.course, file: file.file, type: file.type, name: file.name, print: file.print }, new Uint8Array(await file.data.arrayBuffer())));
      blobs.set(`${file.course}/${file.file}/${file.print}`, file.data);
    },
    removeFile: async (id, file) => { await asked(bridge.removeFile(id, file)); for (const key of blobs.keys()) if (key.startsWith(`${id}/${file}/`)) blobs.delete(key); },
  };
}

/** Writes one file through the bridge, a piece at a time; the file is put in place only when every piece is written. */
async function write(bridge: PageBridge, grant: string, name: string | undefined, data: FileData): Promise<string> {
  const writer = await asked(bridge.writeBegin(grant, name));
  try {
    for (const piece of pieces(data)) await bridge.writeChunk(writer, piece);
    return await bridge.writeEnd(writer);
  } catch (error) {
    await bridge.writeCancel(writer).catch(() => undefined);
    throw plain(error);
  }
}

/**
 * Why the courses folder was not opened, in words, with the ways on. Each way is one checked call; none of them moves
 * or removes a course. "Choose the folder" asks in the system's folder window and keeps courses in that folder as it is.
 */
export function troubleWords(bridge: PageBridge, trouble: Trouble): OpenTrouble {
  const way = (label: string, call: () => Promise<unknown>): WayOn => ({ label, act: async () => { await asked(call()); } });
  const again: WayOn = { label: "Look again", act: async () => undefined };
  const choose: WayOn = { label: "Choose the folder your courses are in", act: async () => {
    const offer = await asked(bridge.planMove());
    if (!offer) return "No folder was chosen.";
    if (offer.problem) return offer.problem;
    await asked(bridge.move(offer.grant, "use"));
  } };
  const usual = trouble.usual ? [] : [way(`Use ${trouble.usualPath} again`, () => bridge.useUsual())];
  const empty = way("Start with an empty courses folder there", () => bridge.startEmpty());
  if (trouble.kind === "missing") return {
    title: "The courses folder is not where it was",
    words: [`Your courses were kept in ${trouble.path}. That folder is not there now, and Course Builder has not made a new one in its place.`,
      "If it is on a drive that is not connected, or in a folder that is still being synced, connect it or wait, then choose Look again. If the folder was renamed or moved, choose the folder your courses are in now. Nothing was deleted by Course Builder."],
    ways: [again, choose, ...usual, empty],
  };
  if (trouble.kind === "elsewhere") return {
    title: "Your courses are in another folder",
    words: [`The usual courses folder, ${trouble.path}, is new and holds no courses. The folder Course Builder used last time still holds your courses: ${trouble.last}.`,
      "This happens when Windows changes where Documents is, for example when OneDrive starts or stops keeping Documents. You can go on using the folder used last time."],
    ways: [way(`Keep using ${trouble.last}`, () => bridge.useLast()), choose, empty],
  };
  if (trouble.kind === "program") return {
    title: "Courses cannot be kept inside the folder Course Builder is installed in",
    words: [`The courses folder is set to ${trouble.path}, which is inside the folder Course Builder itself is installed in. An update or a removal of Course Builder replaces everything in that folder, so courses are not kept there.`,
      `Any courses there are untouched. To go on with them: close Course Builder, move the folders named Courses and Published out of that folder with File Explorer (into ${trouble.usualPath}, for example), then open Course Builder again and choose the folder you moved them into.`],
    ways: [choose, ...usual],
  };
  if (trouble.kind === "unfinished") return {
    title: "A move of your courses did not finish",
    words: [`Course Builder was moving your courses into ${trouble.path} and was stopped before it finished, so the courses in that folder are not complete.`,
      trouble.last ? `Your courses are still whole in the folder they were being moved from: ${trouble.last}. Keep using that folder; the move can be made again from Where courses are kept.` : "Choose the folder your courses were being moved from."],
    ways: [...(trouble.last ? [way(`Keep using ${trouble.last}`, () => bridge.useLast())] : []), choose],
  };
  return {
    title: "The courses folder could not be opened",
    words: [`Course Builder could not open ${trouble.path}. Another program may be holding it, it may be on a drive or a network that is not connected, or its files may be kept online only.`,
      "Nothing in it was changed. Try again in a moment, or choose another folder to keep courses in."],
    ways: [{ ...again, label: "Try again" }, choose, ...usual],
  };
}

export function desktopHost(bridge: PageBridge, read: Read = readHere): BuilderHost {
  const store = folderStore(bridge, read);
  return {
    async open() {
      const trouble = await asked(bridge.trouble());
      if (trouble) return { store, mode: "kept", message: "", trouble: troubleWords(bridge, trouble) };
      return { store, mode: "kept", message: await asked(bridge.opened()) };
    },
    unread: id => asked(bridge.unread(id)),
    copies: id => asked(bridge.copies(id)),
    keepCopy: (id, copy) => asked(bridge.keepCopy(id, copy.where, copy.name)),
    aside: { put: (id, text) => asked(bridge.asidePut(id, text)), list: () => asked(bridge.asideList()), clear: id => asked(bridge.asideClear(id)) },
    closeNow: () => asked(bridge.closeReady()),
    shortOfRoom: async () => (await bridge.room()).short,
    async save(name, _type, data) {
      const place = await asked(bridge.chooseSave(name));
      if (!place) return null;
      return write(bridge, place.grant, undefined, await data());
    },
    toolkitCourse: async () => JSON.parse(await (await read("/toolkit-course.json")).text()),
    fetch: fromApplication,
    preview: "/preview.html",
    async publishFolder(course, choose) {
      const place = await asked(bridge.choosePublish({ id: course.id, title: course.title }, choose));
      return place && {
        path: place.path, write: (name, data) => write(bridge, place.grant, name, data), open: () => asked(bridge.openFolder(place.grant)),
        courseIn: async name => await asked(bridge.publishedId(place.grant, name)) ?? undefined,
      };
    },
    coursesFolder: () => asked(bridge.where()),
    openCoursesFolder: () => asked(bridge.openFolder()),
    async planMove(): Promise<MovePlan | null> {
      const offer = await asked(bridge.planMove());
      return offer && {
        from: offer.from, to: offer.to, courses: offer.courses, there: offer.there, problem: offer.problem, unfinished: offer.unfinished, stuck: offer.stuck,
        move: () => asked(bridge.move(offer.grant, "move")), use: async () => (await asked(bridge.move(offer.grant, "use"))).path,
      };
    },
    about: () => asked(bridge.about()),
    listen: to => bridge.listen(event => {
      if (event.type === "new-course") to.newCourse();
      else if (event.type === "where-kept") to.whereKept();
      else if (event.type === "about") to.about();
      else if (event.type === "said") to.said(event.words);
      // A course file that cannot be read is said, never dropped without a word.
      else if (event.type === "course-file") void read(`/chosen/${event.token}`).then(blob => to.courseFile(new File([blob], event.name, { type: "application/json" })), () => to.said(`${event.name} could not be read. Choose it again.`));
      // The window closes only when the open course is kept. When it is not, the window is held open and the builder asks.
      else if (event.type === "closing") void to.closing().then(kept => kept, () => false).then(kept => kept ? bridge.closeReady() : bridge.closeHeld()).catch(() => undefined);
    }),
  };
}
