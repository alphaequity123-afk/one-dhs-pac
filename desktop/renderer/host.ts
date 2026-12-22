/**
 * The builder's host in the desktop application (lib/courses/builder/host.ts): courses kept as files in the courses
 * folder, saving and publishing through the system's own windows, all by way of the bridge (shared/bridge.ts).
 * `desktopHost` takes the bridge as a value, so the tests join it straight to the main process's side.
 */
import type { BuilderHost, FileData, MovePlan } from "@/lib/courses/builder/host";
import { fromApplication } from "@/lib/courses/builder/publish";
import type { CourseRecord, CourseStore, KeptFile, VersionRecord } from "@/lib/courses/builder/store";
import { CHUNK, FULL, type KeptAbout, type PageBridge } from "../shared/bridge";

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

export function desktopHost(bridge: PageBridge, read: Read = readHere): BuilderHost {
  const store = folderStore(bridge, read);
  return {
    open: async () => ({ store, mode: "kept", message: await asked(bridge.opened()) }),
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
      return place && { path: place.path, write: (name, data) => write(bridge, place.grant, name, data), open: () => asked(bridge.openFolder(place.grant)) };
    },
    coursesFolder: () => asked(bridge.where()),
    openCoursesFolder: () => asked(bridge.openFolder()),
    async planMove(): Promise<MovePlan | null> {
      const offer = await asked(bridge.planMove());
      return offer && { from: offer.from, to: offer.to, courses: offer.courses, there: offer.there, problem: offer.problem, move: () => asked(bridge.move(offer.grant, "move")), use: async () => (await asked(bridge.move(offer.grant, "use"))).path };
    },
    about: () => asked(bridge.about()),
    listen: to => bridge.listen(event => {
      if (event.type === "new-course") to.newCourse();
      else if (event.type === "where-kept") to.whereKept();
      else if (event.type === "about") to.about();
      else if (event.type === "course-file") void read(`/chosen/${event.token}`).then(blob => to.courseFile(new File([blob], event.name, { type: "application/json" }))).catch(() => undefined);
      else if (event.type === "closing") void to.closing().catch(() => undefined).finally(() => void bridge.closeReady());
    }),
  };
}
