/**
 * Writes a zip file with Node's own compression, so the exporter needs no zip library. The same files always give the
 * same bytes: entries keep their order and carry one fixed date.
 */
import { crc32, deflateRawSync } from "node:zlib";

export type ZipEntry = { name: string; data: Buffer };

/** 1 January 1980, the first date a zip can hold. */
const DATE = (1 << 5) | 1;
/** Already compressed, so stored as they are. */
const STORED = /\.(avif|webp|jpe?g|png|mp3|m4a|mp4|woff2|docx|xlsx|pptx|zip)$/i;

export function zip(entries: ZipEntry[]): Buffer {
  const names = new Set<string>();
  const body: Buffer[] = [];
  const index: Buffer[] = [];
  let offset = 0;
  if (entries.length > 0xfffe) throw new Error(`A course package holds at most 65,534 files; this one has ${entries.length}.`);
  for (const { name, data } of entries) {
    // Learning systems on every platform read these names, so only plain ones with forward slashes are written.
    if (!/^[\w.-]+(\/[\w.-]+)*$/.test(name) || name.split("/").some(part => /^\.+$/.test(part))) throw new Error(`"${name}" is not a safe file name for a course package.`);
    if (names.has(name.toLowerCase())) throw new Error(`Two files in the package are named "${name}".`);
    names.add(name.toLowerCase());
    const stored = STORED.test(name);
    const packed = stored ? data : deflateRawSync(data, { level: 9 });
    const path = Buffer.from(name);
    // The fields both headers share: version, flags, method, time, date, checksum, sizes, name length, extra length.
    const fields = Buffer.alloc(26);
    fields.writeUInt16LE(20, 0);
    fields.writeUInt16LE(stored ? 0 : 8, 4);
    fields.writeUInt16LE(DATE, 8);
    fields.writeUInt32LE(crc32(data), 10);
    fields.writeUInt32LE(packed.length, 14);
    fields.writeUInt32LE(data.length, 18);
    fields.writeUInt16LE(path.length, 22);
    body.push(Buffer.from("PK\x03\x04", "latin1"), fields, path, packed);
    const end = Buffer.alloc(14);
    end.writeUInt32LE(offset, 10);
    index.push(Buffer.from("PK\x01\x02\x14\x00", "latin1"), fields, end, path);
    offset += 30 + path.length + packed.length;
    if (offset > 0xffffffff) throw new Error("A course package can be at most 4 GB.");
  }
  const directory = Buffer.concat(index);
  const close = Buffer.alloc(22);
  close.write("PK\x05\x06", 0, "latin1");
  close.writeUInt16LE(entries.length, 8);
  close.writeUInt16LE(entries.length, 10);
  close.writeUInt32LE(directory.length, 12);
  close.writeUInt32LE(offset, 16);
  return Buffer.concat([...body, directory, close]);
}
