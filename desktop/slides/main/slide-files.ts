/**
 * A slide course's own files: the pictures, recordings, captions and documents its author adds. Each is kept in the
 * course's folder under the SHA-256 of its bytes and its ending (files/<sha256>.<ending>), which is the name the
 * course keeps for it ("bucket:<sha256>.<ending>"), with what it is beside it (about/<name>.json) so that listing the
 * files never reads them.
 *
 * A file comes in a part at a time, from the page or from the place the person chose, and goes straight to the disk
 * beside where it will be kept, its SHA-256 worked out as it passes. It is checked by what it holds, by the same
 * rules the website checks an upload with (lib/slides/file-types.ts): its first part says what it is, and it is
 * refused there and then when it is no kind a slide course takes, or larger than its kind may be, so no more of it is
 * read. A PDF needs nothing more. Every other kind is looked at whole once it has come (a picture's size, a
 * recording's length, whether a zip is a document), which is never more than its kind may hold. Then it is put in
 * place in one step, in its course's own turn, and only while that course is still kept here.
 */
import { createHash } from "node:crypto";
import { basename, join } from "node:path";
import { WORDS } from "../../../lib/slides/builder-words";
import { audioSeconds, checkUpload, keptForm, KIND_WORDS, LIMITS, pictureSize, type Checked } from "../../../lib/slides/file-types";
import { disk, namesIn, removeFile, WAITS, writeAtomic, writer as openWriter, type Files, type Writer } from "../../main/atomic";
import { within } from "../../main/scheme";
import { isObject, lookFile, text } from "../../main/store";
import { Refused } from "../../main/validate";
import { SLIDE_FILE, type SlideAdded, type SlideFile, type SlideFileKind } from "../shared/bridge";
import type { SlideFolder } from "./slide-store";

/** The most each kind of file may hold, in bytes. */
export type Limits = Record<SlideFileKind, number>;
/** A file on its way in: `write` answers false once no more of it is wanted, and `end` says what became of it. */
export type Adding = { write(part: Uint8Array): Promise<boolean>; end(): Promise<SlideAdded>; cancel(): Promise<void> };

const MB = 1024 * 1024;
/** How much of a file says what it is (the rules read no further to tell a kind), and how much is read at a time. */
const HEAD = 4096, PART = MB;
const GONE = "This course is not kept here any more, so the file was not added.";
const UNREADABLE = "That file could not be read. It may have been moved or deleted. Choose it again.";
const NO_ROOM = "There is not enough room on this computer's disk for this file. Make room on it, then try again.";
const BY_ENDING: Record<string, { kind: SlideFileKind; type: string }> = {
  webp: { kind: "picture", type: "image/webp" }, jpg: { kind: "picture", type: "image/jpeg" }, png: { kind: "picture", type: "image/png" }, avif: { kind: "picture", type: "image/avif" },
  mp3: { kind: "audio", type: "audio/mpeg" }, m4a: { kind: "audio", type: "audio/mp4" }, vtt: { kind: "captions", type: "text/vtt" }, pdf: { kind: "document", type: "application/pdf" },
  docx: { kind: "document", type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }, xlsx: { kind: "document", type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
  pptx: { kind: "document", type: "application/vnd.openxmlformats-officedocument.presentationml.presentation" },
};
const refusedWith = (problem: string): SlideAdded => ({ ok: false, why: "refused", problems: [problem] });
/** The name the person knows the file by: a document's title, or the file's own name (as the website names an upload). */
const titleOf = (kind: SlideFileKind, name: string, ending: string) => kind === "document" ? name.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ").trim().slice(0, 120) || "Document" : name.trim().slice(0, 120) || ending;
/**
 * What is written beside a kept file (about/<name>.json), so that listing the files never reads them: its kind, type
 * and size, a picture's width and height, a recording's length, and the name the person knows it by.
 */
export function aboutFile(kind: SlideFileKind, type: string, data: Uint8Array, title?: string): Omit<SlideFile, "src"> {
  const seconds = kind === "audio" ? audioSeconds(data, type) : null;
  return { kind, type, bytes: data.length, ...(kind === "picture" ? pictureSize(data, type) : null), ...(seconds ? { seconds } : {}), ...(title ? { title } : {}) };
}
const isZip = (data: Uint8Array) => data.length >= 4 && data[0] === 0x50 && data[1] === 0x4b && data[2] === 3 && data[3] === 4;

export type SlideFiles = ReturnType<typeof slideFiles>;

export function slideFiles(store: SlideFolder, fs: Files = disk, waits: number[] = WAITS, limits: Limits = LIMITS) {
  const filesOf = (id: string) => join(store.folderOf(id), "files"), aboutOf = (id: string, file: string) => join(store.folderOf(id), "about", `${file}.json`);
  const most = (kind: SlideFileKind) => `${Math.round(limits[kind] / MB * 100) / 100} MB`;
  const tooLarge = (kind: SlideFileKind) => refusedWith(WORDS.uploads.tooLarge(KIND_WORDS[kind], most(kind)));
  const wordsFor = (checked: Extract<Checked, { ok: false }>, name: string) =>
    checked.reason === "empty" ? WORDS.uploads.empty
      : checked.reason === "name" ? WORDS.uploads.refusedName(name, checked.found ?? "")
      : checked.reason === "size" && checked.kind ? WORDS.uploads.tooLarge(KIND_WORDS[checked.kind], most(checked.kind))
      : WORDS.uploads.refusedType;

  /**
   * Starts adding a file to a course: the name it has on the person's computer (used only to say what it claims to
   * be, and as its title) and the size it is said to have. Nothing is kept until `end` answers that it is.
   */
  async function begin(id: string, name: string, declared: number, wanted?: readonly SlideFileKind[]): Promise<Adding> {
    if (!await store.isKept(id)) throw new Refused(GONE);
    const hash = createHash("sha256");
    let out: Writer | undefined, head: Uint8Array = new Uint8Array(), judged = false, kind: SlideFileKind | undefined, pdf = false, taken = 0, over = false;
    // Every kind but a PDF is looked at whole once it has come: it is gathered here as it passes, never past what its kind may hold.
    let whole: Uint8Array | undefined, filled = 0;
    let stopped = declared > (await store.room()).free ? refusedWith(NO_ROOM) : undefined;
    const stop = async (answer: SlideAdded) => { stopped = answer; whole = undefined; const writing = out; out = undefined; await writing?.cancel(); return false; };
    const gather = (part: Uint8Array) => {
      if (!whole) return;
      if (filled + part.length > whole.length) { const larger = new Uint8Array(limits[kind!]); larger.set(whole.subarray(0, filled)); whole = larger; }
      whole.set(part, filled);
      filled += part.length;
    };
    /** What the first part of the file says it is: nothing when it may go on, or why it is refused. `all`: that part is the whole file. */
    const judge = (all: boolean): SlideAdded | undefined => {
      judged = true;
      const checked = checkUpload(name, head);
      if (checked.ok) { kind = checked.file.kind; pdf = checked.file.ext === "pdf"; }
      // A Word, Excel or PowerPoint file is a zip, known for one by a folder in it that may come after its first part: the whole file says.
      else if (checked.reason === "type" && isZip(head) && !all) kind = "document";
      else return refusedWith(wordsFor(checked, name));
      if (wanted && !wanted.includes(kind)) return refusedWith(WORDS.uploads.refusedType);
      return Math.max(declared, taken) > limits[kind] ? tooLarge(kind) : undefined;
    };
    return {
      async write(part) {
        if (stopped || over) return false;
        if (!part.length) return true;
        taken += part.length;
        if (!judged) {
          const used = Math.min(part.length, HEAD - head.length), joined = new Uint8Array(head.length + used);
          joined.set(head);
          joined.set(part.subarray(0, used), head.length);
          head = joined;
          if (head.length >= HEAD) {
            const answer = judge(false);
            if (answer) return stop(answer);
            if (!pdf) { whole = new Uint8Array(Math.min(Math.max(declared, head.length), limits[kind!])); gather(head); gather(part.subarray(used)); }
          }
        } else {
          if (taken > limits[kind!]) return stop(tooLarge(kind!));
          gather(part);
        }
        try {
          out ??= await openWriter(join(filesOf(id), "adding"), fs, waits);
          hash.update(part);
          await out.write(part);
        } catch (error) { out = undefined; whole = undefined; stopped = refusedWith(WORDS.uploads.failed); throw error; }
        return true;
      },
      async end() {
        if (over) throw new Refused("That file is no longer being added.");
        over = true;
        if (stopped) return stopped;
        if (!taken || !out) return refusedWith(WORDS.uploads.empty);
        const writing = out;
        out = undefined;
        try {
          if (!judged) { const answer = judge(true); if (answer) { await writing.cancel(); return answer; } }
          // The whole file, where its kind is looked at whole: a file shorter than its first part is all in `head`.
          const bytes = pdf && whole === undefined && taken > head.length ? undefined : whole ? whole.subarray(0, filled) : head;
          let item: SlideFile, data: Uint8Array | undefined;
          if (bytes) {
            const checked = checkUpload(name, bytes);
            if (!checked.ok) { await writing.cancel(); return refusedWith(wordsFor(checked, name)); }
            const file = checked.file, form = keptForm(file, bytes);
            // Captions in another form are kept as the form the player reads: those bytes are the ones named and kept.
            data = form.data === bytes ? undefined : form.data;
            const sha = data ? createHash("sha256").update(data).digest("hex") : hash.digest("hex");
            item = { src: `bucket:${sha}.${form.ext}`, ...aboutFile(file.kind, form.type, form.data, titleOf(file.kind, name, file.ext)) };
          } else item = { src: `bucket:${hash.digest("hex")}.pdf`, kind: "document", type: "application/pdf", bytes: taken, title: titleOf("document", name, "pdf") };
          const file = item.src.slice("bucket:".length);
          if (!SLIDE_FILE.test(file)) { await writing.cancel(); return refusedWith(WORDS.uploads.refusedType); }
          whole = undefined;
          return await store.inTurn(id, async () => {
            if (!await store.isKept(id)) { await writing.cancel(); return refusedWith(GONE); }
            const target = join(filesOf(id), file), there = await fs.stat(target).then(found => found.isFile() && found.size === item.bytes, () => false);
            if (there || data) await writing.cancel();
            if (!there) { if (data) await writeAtomic(target, data, fs, waits); else await writing.end(file); }
            const { src: _src, ...about } = item;
            await writeAtomic(aboutOf(id, file), text(about), fs, waits);
            return { ok: true, item };
          });
        } catch (error) { await writing.cancel().catch(() => undefined); throw error; }
      },
      async cancel() { over = true; whole = undefined; const writing = out; out = undefined; await writing?.cancel(); },
    };
  }

  return {
    begin,
    /**
     * Adds a file from a place on the disk the person chose in the system's Open window: read a part at a time, so
     * the file is never held in memory, and never changed.
     */
    async copyFrom(id: string, path: string, wanted?: readonly SlideFileKind[]): Promise<SlideAdded> {
      let handle: Awaited<ReturnType<Files["open"]>>, size: number;
      try {
        const found = await fs.stat(path);
        if (!found.isFile()) return refusedWith(WORDS.uploads.refusedType);
        size = found.size;
        handle = await fs.open(path, "r");
      } catch { return refusedWith(UNREADABLE); }
      try {
        const adding = await begin(id, basename(path), size, wanted), part = Buffer.allocUnsafe(PART);
        for (;;) {
          let read: number;
          try { read = (await handle.read(part, 0, PART, null)).bytesRead; } catch { await adding.cancel(); return refusedWith(UNREADABLE); }
          if (!read) break;
          let more: boolean;
          try { more = await adding.write(part.subarray(0, read)); } catch (error) { await adding.cancel(); throw error; }
          if (!more) break;
        }
        return await adding.end();
      } finally { await handle.close().catch(() => undefined); }
    },
    /** The files kept with a course, from what is written beside each. A file with nothing beside it is listed by its name and size. */
    async list(id: string): Promise<SlideFile[]> {
      const found: SlideFile[] = [];
      for (const file of (await namesIn(filesOf(id), fs)).sort()) {
        if (!SLIDE_FILE.test(file)) continue;
        const known = BY_ENDING[file.slice(65)], seen = await lookFile(aboutOf(id, file), fs, waits), about = seen && "value" in seen && isObject(seen.value) ? seen.value : {};
        const bytes = typeof about.bytes === "number" && about.kind === known.kind ? about.bytes : await fs.stat(join(filesOf(id), file)).then(at => at.isFile() ? at.size : undefined, () => undefined);
        if (bytes === undefined) continue;
        const item: SlideFile = { src: `bucket:${file}`, kind: known.kind, type: known.type, bytes };
        if (about.kind === known.kind) {
          for (const name of ["width", "height", "seconds"] as const) { const value = about[name]; if (typeof value === "number" && Number.isFinite(value) && value > 0) item[name] = value; }
          if (typeof about.title === "string" && about.title) item.title = about.title.slice(0, 200);
        }
        found.push(item);
      }
      return found;
    },
    /**
     * Takes a kept file away, with what is written beside it. False, and nothing is removed, while the course as it
     * is kept, a kept version or a published version names it, or `also` does (a copy put aside). It is looked for
     * and removed in the course's own turn, so a keep that names the file cannot cross it.
     */
    remove: (id: string, file: string, also?: () => Promise<Set<string>>): Promise<boolean> => store.inTurn(id, async () => {
      if (!SLIDE_FILE.test(file)) throw new Refused("That is not the name of a file kept with a course.");
      if ((await store.uses(id)).has(file) || (also && (await also()).has(file))) return false;
      await removeFile(join(filesOf(id), file), fs, waits);
      await removeFile(aboutOf(id, file), fs, waits);
      return true;
    }),
    /** The text of a captions file the course keeps, from inside its own folder and nowhere else; null when it is not there. */
    async captions(id: string, file: string): Promise<string | null> {
      if (!SLIDE_FILE.test(file) || !file.endsWith(".vtt")) throw new Refused("That is not the name of a captions file kept with a course.");
      const path = await within(filesOf(id), file);
      if (!path) return null;
      try {
        if ((await fs.stat(path)).size > limits.captions) return null;
        return (await fs.readFile(path)).toString("utf8");
      } catch { return null; }
    },
  };
}
