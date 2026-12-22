/**
 * Reading a zip file, as far as the self-check needs to: the names of the files inside it, and one file's bytes. The
 * packages are written by scripts/courses/package/zip.ts; this reads any zip written the usual way, and refuses one
 * that is not whole rather than guess.
 */
import { inflateRawSync } from "node:zlib";

export type ZipFile = { name: string; method: number; packed: number; size: number; at: number };

const END = 0x06054b50, CENTRAL = 0x02014b50, LOCAL = 0x04034b50;

/** The files a zip holds, from the list at its end. */
export function zipFiles(bytes: Uint8Array): ZipFile[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // The end record is the last thing in the file, after at most 65,535 bytes of comment.
  let end = -1;
  for (let at = bytes.length - 22; at >= Math.max(0, bytes.length - 22 - 0xffff); at--) if (view.getUint32(at, true) === END) { end = at; break; }
  if (end < 0) throw new Error("This is not a zip file, or it is not whole.");
  const count = view.getUint16(end + 10, true), size = view.getUint32(end + 12, true), start = view.getUint32(end + 16, true);
  if (start + size > end) throw new Error("The zip file's list of files is not whole.");
  const decoder = new TextDecoder();
  const files: ZipFile[] = [];
  let at = start;
  for (let n = 0; n < count; n++) {
    if (at + 46 > end || view.getUint32(at, true) !== CENTRAL) throw new Error("The zip file's list of files is not whole.");
    const nameLength = view.getUint16(at + 28, true), extra = view.getUint16(at + 30, true), comment = view.getUint16(at + 32, true);
    files.push({ name: decoder.decode(bytes.subarray(at + 46, at + 46 + nameLength)), method: view.getUint16(at + 10, true), packed: view.getUint32(at + 20, true), size: view.getUint32(at + 24, true), at: view.getUint32(at + 42, true) });
    at += 46 + nameLength + extra + comment;
  }
  return files;
}

/** One file's bytes, by its name; nothing when the zip holds no file of that name. */
export function zipFile(bytes: Uint8Array, name: string): Uint8Array | undefined {
  const found = zipFiles(bytes).find(file => file.name === name);
  if (!found) return undefined;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (found.at + 30 > bytes.length || view.getUint32(found.at, true) !== LOCAL) throw new Error(`${name} is not whole in the zip file.`);
  const from = found.at + 30 + view.getUint16(found.at + 26, true) + view.getUint16(found.at + 28, true);
  if (from + found.packed > bytes.length) throw new Error(`${name} is not whole in the zip file.`);
  const packed = bytes.subarray(from, from + found.packed);
  if (found.method === 0) return packed;
  if (found.method !== 8) throw new Error(`${name} is packed in a way this check does not read.`);
  const data = inflateRawSync(packed);
  if (data.length !== found.size) throw new Error(`${name} is not the size the zip file says.`);
  return data;
}
