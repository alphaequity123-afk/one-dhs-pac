/**
 * Copies of courses put aside in the program's own data: what a page could not keep in the courses folder yet, so it is
 * not lost if the page goes away first. Each course has one file there, named by the course.
 *
 * The page hands over a copy at every change and takes it away once the course is kept, and waits for neither. So for
 * each course they are done one after another, in the order they were asked for: on a disk that is slow for a moment a
 * copy still being written would otherwise come back after the course was kept, or an older copy take a newer one's
 * place. Of those waiting for their turn only the newest is done, for it undoes what the others would have done.
 */
import { join } from "node:path";
import { readIfThere, removeFile, writeAtomic, type Data, type Files } from "./atomic";
import { turns } from "./store";

export function asideFolder(folder: string, ending: string, fs: Files) {
  const inTurn = turns(), newest = new Map<string, symbol>();
  const path = (id: string) => join(folder, `${id}${ending}`);
  const change = (id: string, work: () => Promise<void>): Promise<void> => {
    const mine = Symbol(id);
    newest.set(id, mine);
    return inTurn(id, async () => { if (newest.get(id) === mine) await work(); });
  };
  return {
    put: (id: string, copy: Data) => change(id, async () => { await fs.mkdir(folder, { recursive: true }); await writeAtomic(path(id), copy, fs); }),
    clear: (id: string) => change(id, () => removeFile(path(id), fs)),
    /** The copy as the page left it, once what was asked for before is done; nothing when there is none, or it cannot be read. */
    read: (id: string): Promise<Buffer | undefined> => inTurn(id, () => readIfThere(path(id), fs)).catch(() => undefined),
  };
}
