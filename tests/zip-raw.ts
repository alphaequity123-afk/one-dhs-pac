/**
 * Builds a zip by hand for the tests, field by field, so a test can make exactly the file a careless or hostile writer
 * would: a name that climbs out of its folder, sizes that lie, two headers that disagree, bytes where none belong.
 * With nothing overridden it writes the same plain zip as scripts/courses/package/zip.ts.
 */
import { crc32, deflateRawSync } from "node:zlib";

type Name = string | Uint8Array;

export type RawEntry = {
  name: Name;
  /** The file's bytes before packing. */
  data?: Uint8Array;
  /** 0 stored (the default), 8 deflate. Any other number is written as it is, over `body` or the plain bytes. */
  method?: number;
  /** The packed bytes, when they should not be made from `data`. */
  body?: Uint8Array;
  flags?: number;
  needed?: number;
  time?: number;
  date?: number;
  /** What both headers say, when it should not be the truth. */
  crc?: number;
  size?: number;
  packed?: number;
  /** Extra fields, in both headers. */
  extra?: Uint8Array;
  /** In the list of files only: the file's note, its attributes, the system that wrote it, its disk. */
  note?: Uint8Array;
  external?: number;
  madeBy?: number;
  disk?: number;
  /** What the file's own header says, where it should differ from the list. */
  local?: { name?: Name; flags?: number; method?: number; needed?: number; time?: number; date?: number; crc?: number; size?: number; packed?: number; extra?: Uint8Array };
  /** Where the list says the file starts, when that is not where it is. */
  at?: number;
  /** Bytes put in front of this file. */
  before?: Uint8Array;
  /** Listed, but not written: a second list entry for bytes another entry already has. */
  listOnly?: boolean;
};

export type RawOptions = {
  /** A comment in the end record. */
  comment?: Uint8Array;
  /** Bytes after the end record. */
  after?: Uint8Array;
  /** Bytes between the last file and the list of files. */
  gap?: Uint8Array;
  /** Bytes between the list of files and the end record. */
  afterList?: Uint8Array;
  /** A zip64 locator in front of the end record. */
  locator64?: boolean;
  /** Fields of the end record, when they should not be the truth. */
  end?: { count?: number; here?: number; disk?: number; listDisk?: number; listSize?: number; listAt?: number };
};

const raw = (name: Name) => typeof name === "string" ? Buffer.from(name, "utf8") : Buffer.from(name);

export function rawZip(entries: RawEntry[], options: RawOptions = {}): Uint8Array {
  const files: Buffer[] = [], list: Buffer[] = [];
  let at = 0;
  for (const entry of entries) {
    const data = Buffer.from(entry.data ?? new Uint8Array());
    const method = entry.method ?? 0;
    const body = Buffer.from(entry.body ?? (method === 8 ? deflateRawSync(data, { level: 9 }) : data));
    const name = raw(entry.name), extra = Buffer.from(entry.extra ?? new Uint8Array()), note = Buffer.from(entry.note ?? new Uint8Array());
    const listed = {
      needed: entry.needed ?? 20, flags: entry.flags ?? 0, method, time: entry.time ?? 0, date: entry.date ?? ((1 << 5) | 1),
      crc: entry.crc ?? crc32(data), packed: entry.packed ?? body.length, size: entry.size ?? data.length,
    };
    const own = { ...listed, ...entry.local }, ownName = raw(entry.local?.name ?? entry.name), ownExtra = Buffer.from(entry.local?.extra ?? extra);
    if (entry.before) { files.push(Buffer.from(entry.before)); at += entry.before.length; }

    const fields = (to: Buffer, start: number, values: typeof listed, nameLength: number, extraLength: number) => {
      to.writeUInt16LE(values.needed, start);
      to.writeUInt16LE(values.flags, start + 2);
      to.writeUInt16LE(values.method, start + 4);
      to.writeUInt16LE(values.time, start + 6);
      to.writeUInt16LE(values.date, start + 8);
      to.writeUInt32LE(values.crc >>> 0, start + 10);
      to.writeUInt32LE(values.packed >>> 0, start + 14);
      to.writeUInt32LE(values.size >>> 0, start + 18);
      to.writeUInt16LE(nameLength, start + 22);
      to.writeUInt16LE(extraLength, start + 24);
    };
    const header = Buffer.alloc(46);
    header.writeUInt32LE(0x02014b50, 0);
    header.writeUInt16LE(entry.madeBy ?? 20, 4);
    fields(header, 6, listed, name.length, extra.length);
    header.writeUInt16LE(note.length, 32);
    header.writeUInt16LE(entry.disk ?? 0, 34);
    header.writeUInt32LE((entry.external ?? 0) >>> 0, 38);
    header.writeUInt32LE((entry.at ?? at) >>> 0, 42);
    list.push(header, name, extra, note);

    if (entry.listOnly) continue;
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    fields(local, 4, own, ownName.length, ownExtra.length);
    files.push(local, ownName, ownExtra, body);
    at += 30 + ownName.length + ownExtra.length + body.length;
  }
  if (options.gap) { files.push(Buffer.from(options.gap)); at += options.gap.length; }
  const directory = Buffer.concat(list);
  const comment = Buffer.from(options.comment ?? new Uint8Array());
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(options.end?.disk ?? 0, 4);
  end.writeUInt16LE(options.end?.listDisk ?? 0, 6);
  end.writeUInt16LE(options.end?.here ?? options.end?.count ?? entries.length, 8);
  end.writeUInt16LE(options.end?.count ?? entries.length, 10);
  end.writeUInt32LE((options.end?.listSize ?? directory.length) >>> 0, 12);
  end.writeUInt32LE((options.end?.listAt ?? at) >>> 0, 16);
  end.writeUInt16LE(comment.length, 20);
  const locator = Buffer.alloc(options.locator64 ? 20 : 0);
  if (options.locator64) locator.writeUInt32LE(0x07064b50, 0);
  return new Uint8Array(Buffer.concat([...files, directory, Buffer.from(options.afterList ?? new Uint8Array()), locator, end, comment, Buffer.from(options.after ?? new Uint8Array())]));
}

export const words = (text: string) => new TextEncoder().encode(text);
