/**
 * Writes a zip file, so the course engine needs no zip library. The same files always give the same bytes: entries keep
 * their order and carry one fixed date.
 *
 * Nothing here needs Node, so the course builder makes its packages in the browser with the same code. The compression
 * and the checksum are handed in: Node's own zlib on the command line (scripts/courses/export.ts), and the browser's
 * CompressionStream with `crc32` below in the course builder (lib/courses/builder/publish.ts).
 */

export type ZipEntry = { name: string; data: Uint8Array };
/** Raw deflate and CRC-32, done at once. */
export type ZipTools = { deflate(data: Uint8Array): Uint8Array; crc32(data: Uint8Array): number };
/** Raw deflate that takes its time, as the browser's CompressionStream does. */
export type AsyncZipTools = { deflate(data: Uint8Array): Promise<Uint8Array>; crc32(data: Uint8Array): number };

/** 1 January 1980, the first date a zip can hold. */
const DATE = (1 << 5) | 1;
/** Already compressed, so stored as they are. */
const STORED = /\.(avif|webp|jpe?g|png|mp3|m4a|mp4|woff2|docx|xlsx|pptx|zip)$/i;

type Packed = { path: Uint8Array; stored: boolean; size: number; crc: number; packed: Uint8Array };

/** Learning systems on every platform read these names, so only plain ones with forward slashes are written. */
function checkNames(entries: ZipEntry[]) {
  if (entries.length > 0xfffe) throw new Error(`A course package holds at most 65,534 files; this one has ${entries.length}.`);
  const names = new Set<string>();
  for (const { name } of entries) {
    if (!/^[\w.-]+(\/[\w.-]+)*$/.test(name) || name.split("/").some(part => /^\.+$/.test(part))) throw new Error(`"${name}" is not a safe file name for a course package.`);
    if (names.has(name.toLowerCase())) throw new Error(`Two files in the package are named "${name}".`);
    names.add(name.toLowerCase());
  }
}

/** The zip's bytes, from each entry's packed data. */
function assemble(entries: Packed[]): Uint8Array {
  let offset = 0, directory = 0;
  for (const entry of entries) {
    offset += 30 + entry.path.length + entry.packed.length;
    directory += 46 + entry.path.length;
    if (offset > 0xffffffff) throw new Error("A course package can be at most 4 GB.");
  }
  const out = new Uint8Array(offset + directory + 22);
  const view = new DataView(out.buffer);
  const text = (at: number, value: string) => { for (let i = 0; i < value.length; i++) out[at + i] = value.charCodeAt(i); };
  /** The fields both headers share: version, flags, method, time, date, checksum, sizes, name length, extra length. */
  const fields = (at: number, entry: Packed) => {
    view.setUint16(at, 20, true);
    view.setUint16(at + 4, entry.stored ? 0 : 8, true);
    view.setUint16(at + 8, DATE, true);
    view.setUint32(at + 10, entry.crc, true);
    view.setUint32(at + 14, entry.packed.length, true);
    view.setUint32(at + 18, entry.size, true);
    view.setUint16(at + 22, entry.path.length, true);
  };
  let at = 0, index = offset;
  for (const entry of entries) {
    text(at, "PK\x03\x04");
    fields(at + 4, entry);
    out.set(entry.path, at + 30);
    out.set(entry.packed, at + 30 + entry.path.length);
    text(index, "PK\x01\x02\x14\x00");
    fields(index + 6, entry);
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
const prepare = (entry: ZipEntry, crc32: (data: Uint8Array) => number) => ({ path: encoder.encode(entry.name), stored: STORED.test(entry.name), size: entry.data.length, crc: crc32(entry.data) >>> 0 });

export function zip(entries: ZipEntry[], tools: ZipTools): Uint8Array {
  checkNames(entries);
  return assemble(entries.map(entry => {
    const ready = prepare(entry, tools.crc32);
    return { ...ready, packed: ready.stored ? entry.data : tools.deflate(entry.data) };
  }));
}

export async function zipAsync(entries: ZipEntry[], tools: AsyncZipTools): Promise<Uint8Array> {
  checkNames(entries);
  const packed: Packed[] = [];
  for (const entry of entries) {
    const ready = prepare(entry, tools.crc32);
    packed.push({ ...ready, packed: ready.stored ? entry.data : await tools.deflate(entry.data) });
  }
  return assemble(packed);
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
