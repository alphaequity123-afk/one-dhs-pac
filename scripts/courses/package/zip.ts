/**
 * Writes a zip file, so the course engine needs no zip library. The same files always give the same bytes: entries keep
 * their order and carry one fixed date.
 *
 * Nothing here needs Node, so the course builder makes its packages in the browser with the same code. The compression
 * and the checksum are handed in: Node's own zlib on the command line (scripts/courses/export.ts), and the browser's
 * CompressionStream with `crc32` below in the course builder (lib/courses/builder/publish.ts).
 *
 * `zip` and `zipAsync` hold every file and give the zip as one run of bytes. `zipStream` takes its files one at a
 * time and gives the zip in parts, holding one file at once; for the same files it gives the same bytes
 * (tests/slides-zip-stream.test.ts). A course with hundreds of megabytes of recordings is published through it.
 */

/** A file for a zip. `stored` keeps it as it is (true) or deflates it (false) whatever its name; without it, the name decides. */
export type ZipEntry = { name: string; data: Uint8Array; stored?: boolean };
/** A file for a zip whose bytes may be fetched only when the writer reaches it (zipStream). */
export type ZipSource = { name: string; data: Uint8Array | (() => Uint8Array | Promise<Uint8Array>); stored?: boolean };
/** Raw deflate and CRC-32, done at once. */
export type ZipTools = { deflate(data: Uint8Array): Uint8Array; crc32(data: Uint8Array): number };
/** Raw deflate that takes its time, as the browser's CompressionStream does. */
export type AsyncZipTools = { deflate(data: Uint8Array): Promise<Uint8Array>; crc32(data: Uint8Array): number };

/** 1 January 1980, the first date a zip can hold. */
const DATE = (1 << 5) | 1;
/** Already compressed, so stored as they are. */
const STORED = /\.(avif|webp|jpe?g|png|mp3|m4a|mp4|woff2|docx|xlsx|pptx|zip)$/i;

/** What the zip's list of files says of one file. */
type Listed = { path: Uint8Array; stored: boolean; size: number; crc: number; packedSize: number };
type Packed = Listed & { packed: Uint8Array };

/** A zip of this kind lists at most this many files. */
const MOST_FILES = 0xfffe;

/** Learning systems on every platform read these names, so only plain ones with forward slashes are written. */
function checkName(name: string, names: Set<string>) {
  if (!/^[\w.-]+(\/[\w.-]+)*$/.test(name) || name.split("/").some(part => /^\.+$/.test(part))) throw new Error(`"${name}" is not a safe file name for a course package.`);
  if (names.has(name.toLowerCase())) throw new Error(`Two files in the package are named "${name}".`);
  names.add(name.toLowerCase());
}

function checkNames(entries: readonly { name: string }[]) {
  if (entries.length > MOST_FILES) throw new Error(`A course package holds at most 65,534 files; this one has ${entries.length}.`);
  const names = new Set<string>();
  for (const { name } of entries) checkName(name, names);
}

/** The fields both headers share: version, flags, method, time, date, checksum, sizes, name length, extra length. */
function fields(view: DataView, at: number, entry: Listed) {
  view.setUint16(at, 20, true);
  view.setUint16(at + 4, entry.stored ? 0 : 8, true);
  view.setUint16(at + 8, DATE, true);
  view.setUint32(at + 10, entry.crc, true);
  view.setUint32(at + 14, entry.packedSize, true);
  view.setUint32(at + 18, entry.size, true);
  view.setUint16(at + 22, entry.path.length, true);
}

/** The zip's bytes, from each entry's packed data. */
function assemble(entries: Packed[]): Uint8Array {
  let offset = 0, directory = 0;
  for (const entry of entries) {
    offset += 30 + entry.path.length + entry.packed.length;
    directory += 46 + entry.path.length;
    if (offset > MOST_BYTES) throw new Error(TOO_LARGE);
  }
  const out = new Uint8Array(offset + directory + 22);
  const view = new DataView(out.buffer);
  const text = (at: number, value: string) => { for (let i = 0; i < value.length; i++) out[at + i] = value.charCodeAt(i); };
  let at = 0, index = offset;
  for (const entry of entries) {
    text(at, "PK\x03\x04");
    fields(view, at + 4, entry);
    out.set(entry.path, at + 30);
    out.set(entry.packed, at + 30 + entry.path.length);
    text(index, "PK\x01\x02\x14\x00");
    fields(view, index + 6, entry);
    view.setUint32(index + 42, at, true);
    out.set(entry.path, index + 46);
    at += 30 + entry.path.length + entry.packed.length;
    index += 46 + entry.path.length;
  }
  text(index, "PK\x05\x06");
  view.setUint16(index + 8, entries.length, true);
  view.setUint16(index + 10, entries.length, true);
  view.setUint32(index + 12, directory, true);
  view.setUint32(index + 16, offset, true);
  return out;
}

const encoder = new TextEncoder();
export const TOO_LARGE = "A course package can be at most 4 GB.";
/** The largest number a zip of this kind can write for a size or a place. 0xffffffff itself means "look elsewhere" (zip64). */
export const MOST_BYTES = 0xfffffffe;

/**
 * What the list says of a file, from its bytes. Anything that is not bytes is refused in a sentence: text or a list
 * of numbers would be written as a zip no reader opens. Bytes made in another window, or by a kind of byte list
 * built on this one, are still bytes.
 */
function prepare(entry: { name: string; stored?: boolean }, data: Uint8Array, crc32: (data: Uint8Array) => number) {
  if (Object.prototype.toString.call(data) !== "[object Uint8Array]") throw new Error(`The file "${entry.name}" was not given as bytes, so the zip cannot be made.`);
  if (data.length > MOST_BYTES) throw new Error(TOO_LARGE);
  return { path: encoder.encode(entry.name), stored: entry.stored ?? STORED.test(entry.name), size: data.length, crc: crc32(data) >>> 0 };
}

export function zip(entries: ZipEntry[], tools: ZipTools): Uint8Array {
  checkNames(entries);
  return assemble(entries.map(entry => {
    const ready = prepare(entry, entry.data, tools.crc32);
    const packed = ready.stored ? entry.data : tools.deflate(entry.data);
    return { ...ready, packed, packedSize: packed.length };
  }));
}

export async function zipAsync(entries: ZipEntry[], tools: AsyncZipTools): Promise<Uint8Array> {
  checkNames(entries);
  const packed: Packed[] = [];
  for (const entry of entries) {
    const ready = prepare(entry, entry.data, tools.crc32);
    const data = ready.stored ? entry.data : await tools.deflate(entry.data);
    packed.push({ ...ready, packed: data, packedSize: data.length });
  }
  return assemble(packed);
}

/**
 * The same zip, in parts, from files taken one at a time: a list, or anything that hands files over as it goes. Each
 * file is asked for its bytes only when the one before it has been handed on, so one file is held at once, with the
 * short list of what has been written. The parts are, in order, each file's header and its bytes, then the list of
 * files; joined, they are byte for byte what `zip` gives for the same files.
 *
 * A part is handed over once and may be the caller's own bytes: write it before asking for the next, and do not change
 * it. A list of files is checked before anything is read; files that arrive one at a time are checked as they arrive,
 * so a refusal can come after parts were written and the caller must then discard what it wrote.
 */
export async function* zipStream(entries: Iterable<ZipSource> | AsyncIterable<ZipSource>, tools: ZipTools | AsyncZipTools): AsyncGenerator<Uint8Array, void, undefined> {
  const whole = Array.isArray(entries);
  if (whole) checkNames(entries);
  const names = new Set<string>(), listed: (Listed & { at: number })[] = [];
  let offset = 0, directory = 0;
  for await (const entry of entries) {
    if (!whole) {
      if (listed.length >= MOST_FILES) throw new Error("A course package holds at most 65,534 files; this one has more.");
      checkName(entry.name, names);
    }
    let data: Uint8Array | undefined = typeof entry.data === "function" ? await entry.data() : entry.data;
    const ready = prepare(entry, data, tools.crc32);
    let packed: Uint8Array | undefined = ready.stored ? data : await tools.deflate(data);
    data = undefined;
    const file: Listed & { at: number } = { ...ready, packedSize: packed.length, at: offset };
    offset += 30 + file.path.length + packed.length;
    if (offset > MOST_BYTES) throw new Error(TOO_LARGE);
    const header = new Uint8Array(30 + file.path.length);
    header.set([0x50, 0x4b, 0x03, 0x04]);
    fields(new DataView(header.buffer), 4, file);
    header.set(file.path, 30);
    listed.push(file);
    directory += 46 + file.path.length;
    yield header;
    if (packed.length) yield packed;
    // The bytes were handed on. Nothing here holds them while the next file is read.
    packed = undefined;
  }
  const out = new Uint8Array(directory + 22), view = new DataView(out.buffer);
  let index = 0;
  for (const file of listed) {
    out.set([0x50, 0x4b, 0x01, 0x02, 0x14, 0x00], index);
    fields(view, index + 6, file);
    view.setUint32(index + 42, file.at, true);
    out.set(file.path, index + 46);
    index += 46 + file.path.length;
  }
  out.set([0x50, 0x4b, 0x05, 0x06], index);
  view.setUint16(index + 8, listed.length, true);
  view.setUint16(index + 10, listed.length, true);
  view.setUint32(index + 12, directory, true);
  view.setUint32(index + 16, offset, true);
  yield out;
}

/**
 * The same bytes in pieces of `size` bytes, the last one perhaps shorter: short parts are joined and long ones cut, so
 * a file can be written a piece at a time. Holds one piece beside the part it is cutting. 4 MB when no size is given.
 */
export async function* inPieces(parts: AsyncIterable<Uint8Array> | Iterable<Uint8Array>, size = 4 * 1024 * 1024): AsyncGenerator<Uint8Array, void, undefined> {
  if (!Number.isInteger(size) || size < 1) throw new RangeError("A piece holds at least one byte.");
  let piece = new Uint8Array(size), filled = 0;
  const source: AsyncIterator<Uint8Array> | Iterator<Uint8Array> = Symbol.asyncIterator in parts ? parts[Symbol.asyncIterator]() : parts[Symbol.iterator]();
  try {
    for (;;) {
      let step: IteratorResult<Uint8Array> | undefined = await source.next();
      if (step.done) break;
      let part: Uint8Array | undefined = step.value;
      step = undefined;
      for (let at = 0; at < part.length;) {
        // A long part with nothing waiting is cut where it lies, without being copied.
        if (!filled && part.length - at >= size) { yield part.subarray(at, at + size); at += size; continue; }
        const take = Math.min(size - filled, part.length - at);
        piece.set(part.subarray(at, at + take), filled);
        filled += take;
        at += take;
        if (filled === size) { yield piece; piece = new Uint8Array(size); filled = 0; }
      }
      // The part was handed on. Nothing here holds it while the next one is made.
      part = undefined;
    }
  } finally {
    await source.return?.();
  }
  if (filled) yield piece.subarray(0, filled);
}

let table: Uint32Array | undefined;
/** CRC-32, as zip files use it, for where there is no zlib. */
export function crc32(data: Uint8Array): number {
  table ??= Uint32Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) crc = table[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
