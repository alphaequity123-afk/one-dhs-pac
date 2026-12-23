/**
 * Writing files so that a crash, a power cut or a busy disk never costs the last good copy.
 *
 * Every write goes to a new file beside the one it replaces (its name ends in .tmp), is flushed to the disk, and is
 * then renamed over the old file. A rename is one step for the file system: a reader sees the whole old file or the
 * whole new one, never part of each. If the application stops before the rename, the old file is untouched and the
 * unfinished .tmp file is swept away the next time the folder is opened (`sweep`).
 *
 * The courses folder is usually inside OneDrive, which opens files to sync them, as virus checkers do. On Windows a
 * file that another program has open cannot be renamed over or deleted for a moment. `polite` waits and tries again,
 * a little longer each time, rather than failing or forcing anything. (OneDrive does not sync files ending in .tmp.)
 */
import { randomBytes } from "node:crypto";
import * as nodeFs from "node:fs/promises";
import { basename, dirname, join } from "node:path";

/** The file system, as this module uses it. The tests hand over one that fails or stops where they choose. */
export type Files = Pick<typeof nodeFs, "open" | "rename" | "unlink" | "readFile" | "readdir" | "mkdir" | "rm" | "stat" | "copyFile" | "rmdir" | "realpath" | "appendFile">;
export const disk: Files = nodeFs;

const BUSY = new Set(["EBUSY", "EPERM", "EACCES", "EMFILE", "ENFILE", "ENOTEMPTY", "EAGAIN"]);
export const codeOf = (error: unknown) => (error as NodeJS.ErrnoException | undefined)?.code ?? "";
const pause = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

/** How long to wait before each further try: about three seconds in all. */
export const WAITS = [20, 50, 100, 200, 400, 800, 1500];

/** Runs `act`; while another program holds the file, waits and tries again. Any other failure is passed on at once. */
export async function polite<T>(act: () => Promise<T>, waits: number[] = WAITS): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try { return await act(); } catch (error) {
      if (!BUSY.has(codeOf(error)) || attempt >= waits.length) throw error;
      await pause(waits[attempt]);
    }
  }
}

export type Data = string | Uint8Array | (string | Uint8Array)[];
const tmpName = (path: string) => join(dirname(path), `${basename(path)}.${randomBytes(6).toString("hex")}.tmp`);
/** The name of a file this module's writer leaves while it writes: the real name, twelve letters and digits of its own, then .tmp. */
export const UNFINISHED = /^.+\.[0-9a-f]{12}\.tmp$/;

/** A file being written a part at a time. Nothing replaces the old file until `end`. */
/**
 * `end(as)` puts the finished file in place under another name in the same folder: for a file whose name is known
 * only once its last byte is written (one named by its own bytes). Without `as` it takes the name it was started with.
 */
export type Writer = { write(part: string | Uint8Array): Promise<void>; end(as?: string): Promise<void>; cancel(): Promise<void>; readonly written: number };

/** Starts writing `path`. The folder is made if it is not there. */
export async function writer(path: string, fs: Files = disk, waits: number[] = WAITS): Promise<Writer> {
  await fs.mkdir(dirname(path), { recursive: true });
  const tmp = tmpName(path);
  const handle = await polite(() => fs.open(tmp, "wx"), waits);
  let written = 0, closed = false;
  const drop = async () => { if (!closed) { closed = true; await handle.close().catch(() => undefined); } await fs.unlink(tmp).catch(() => undefined); };
  return {
    get written() { return written; },
    async write(part) {
      const bytes = typeof part === "string" ? Buffer.from(part, "utf8") : part;
      try {
        // A disk may take only part of what it is given (it says how much): the rest is given again, as a part of
        // its own, until all of it is written.
        for (let at = 0; at < bytes.length;) {
          const rest = bytes.subarray(at);
          const { bytesWritten } = await handle.write(rest, 0, rest.length, null);
          if (!(bytesWritten > 0)) throw Object.assign(new Error("The disk took none of what was written."), { code: "EIO" });
          at += bytesWritten;
        }
        written += bytes.length;
      } catch (error) { await drop(); throw error; }
    },
    async end(as?: string) {
      const to = as === undefined ? path : join(dirname(path), as);
      try {
        // Flushed to the disk before the rename, so the new name never points at a file whose bytes are still in memory.
        await handle.sync();
        closed = true;
        await handle.close();
        // The file on the disk must be as long as what was written: one that is not never takes the old file's place.
        const { size } = await fs.stat(tmp);
        if (size !== written) throw Object.assign(new Error(`The file on the disk holds ${size} bytes of the ${written} that were written.`), { code: "EIO" });
        await polite(() => fs.rename(tmp, to), waits);
      } catch (error) { await drop(); throw error; }
      // The folder's own record of the new name is flushed too, where the system allows a folder to be opened (not Windows).
      try { const folder = await fs.open(dirname(path), "r"); try { await folder.sync(); } finally { await folder.close(); } } catch { /* Not on this system. */ }
    },
    cancel: drop,
  };
}

/** Writes a whole file, replacing the one there in a single step. */
export async function writeAtomic(path: string, data: Data, fs: Files = disk, waits: number[] = WAITS): Promise<void> {
  const out = await writer(path, fs, waits);
  for (const part of Array.isArray(data) ? data : [data]) await out.write(part);
  await out.end();
}

/** A file's bytes, or nothing when there is no such file. */
export async function readIfThere(path: string, fs: Files = disk, waits: number[] = WAITS): Promise<Buffer | undefined> {
  try { return await polite(() => fs.readFile(path), waits); } catch (error) { if (codeOf(error) === "ENOENT" || codeOf(error) === "ENOTDIR") return undefined; throw error; }
}

/** What a JSON file holds; nothing when it is not there, or cannot be read as JSON (it is left as it is). */
export async function readJson(path: string, fs: Files = disk, waits: number[] = WAITS): Promise<unknown> {
  const bytes = await readIfThere(path, fs, waits);
  if (!bytes) return undefined;
  try { return JSON.parse(bytes.toString("utf8")); } catch { return undefined; }
}

/** Removes a file. One that is already gone is fine. */
export async function removeFile(path: string, fs: Files = disk, waits: number[] = WAITS): Promise<void> {
  try { await polite(() => fs.unlink(path), waits); } catch (error) { if (codeOf(error) !== "ENOENT") throw error; }
}

/** The names in a folder; none when the folder is not there. */
export async function namesIn(folder: string, fs: Files = disk): Promise<string[]> {
  try { return await fs.readdir(folder); } catch (error) { if (codeOf(error) === "ENOENT" || codeOf(error) === "ENOTDIR") return []; throw error; }
}

/** Unfinished writes older than this are from a run that stopped part-way. A write in progress is younger. */
export const STALE = 10 * 60 * 1000;

/**
 * Removes the unfinished files a stopped run of this application left in a folder: only names its own writer makes
 * (`UNFINISHED`). Any other file is somebody else's, whatever its ending, and is left. Gives back how many it removed.
 */
export async function sweep(folder: string, fs: Files = disk, now = Date.now(), stale = STALE): Promise<number> {
  let removed = 0;
  for (const name of await namesIn(folder, fs)) {
    if (!UNFINISHED.test(name)) continue;
    const path = join(folder, name);
    try {
      const { mtimeMs } = await fs.stat(path);
      if (now - mtimeMs >= stale) { await fs.unlink(path); removed++; }
    } catch { /* Held by another program, or gone already: left for the next time. */ }
  }
  return removed;
}
