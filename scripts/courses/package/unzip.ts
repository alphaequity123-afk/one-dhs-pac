/**
 * Reads a zip file that came from someone else. It is small and strict on purpose: it opens the plain kind of zip that
 * package/zip.ts writes, and refuses everything else before a single file is unpacked. Each refusal is a sentence a
 * person can read (ZipRefused), with a short `reason` for code.
 *
 * What is refused, always:
 * - anything that is not one whole zip from its first byte to its last: bytes before the first file, between files,
 *   between the files and the list of files, or after the end record (a comment counts); a split or zip64 file;
 * - a list of files that disagrees with the files themselves in any field, or that lists one file's bytes twice;
 * - a name that is not plain: a backslash, a leading slash, a drive letter, "..", a folder entry, a name Windows keeps
 *   for a device, a part ending in a dot or a space, anything but letters, numbers, dot, hyphen and underscore;
 *   two files with the same name, or names or folders that differ only by capital letters; a name used as both file
 *   and folder;
 * - a file locked with a password, packed by any method but stored (0) and deflate (8), written without its sizes in
 *   front (a data descriptor), carrying extra fields or a note, or marked as a link, a device, a file that runs as
 *   another user, or anything but an ordinary file;
 * - more files, a larger file, more bytes in all, or more growth on unpacking than the limits allow (UNZIP_LIMITS),
 *   and a packed file said to be larger packed than a file of its size can be.
 *
 * A file's bytes are checked when they are read: the size it unpacks to and its checksum must be the ones listed.
 * A name is only ever handed back as text. Nothing here writes a file or uses a name as a path.
 *
 * A ByteSource that fails is a refusal too ("read"). One that never answers is not timed out here: whoever gives
 * the source decides how long to wait.
 *
 * Nothing here needs Node. The bytes come through a ByteSource, so a large file can be read from disk a piece at a
 * time and is never held whole; the inflate and the checksum are handed in (Node's are in package/node-tools.ts).
 */

/** Where the zip's bytes are: its length, and any run of bytes from it. */
export type ByteSource = { size: number; read(at: number, length: number): Promise<Uint8Array> | Uint8Array };

/** A zip held in memory. */
export const fromBytes = (data: Uint8Array): ByteSource => ({ size: data.length, read: (at, length) => data.subarray(at, at + length) });

export type UnzipTools = {
  /**
   * Raw inflate. It must stop with an error rather than give back more than `limit` bytes, and when the packed data
   * holds anything after the end of its stream.
   */
  inflate(data: Uint8Array, limit: number): Promise<Uint8Array> | Uint8Array;
  crc32(data: Uint8Array): number;
};

export type UnzipLimits = {
  /** The largest zip file, in bytes. */
  fileBytes: number;
  /** The most files a zip may hold. */
  entries: number;
  /** The most one file may hold once unpacked, in bytes. */
  entryBytes: number;
  /** The most all the files may hold together once unpacked, in bytes. */
  totalBytes: number;
  /** The most a file may grow on unpacking: its unpacked size over its packed size. */
  ratio: number;
  /** The longest name, in bytes. */
  nameBytes: number;
};

const MB = 1024 * 1024;

/** The limits when none are given. A zip64 file is always refused, so no zip over 4 GB is opened whatever `fileBytes` says. */
export const UNZIP_LIMITS: UnzipLimits = { fileBytes: 0xffffffff, entries: 4096, entryBytes: 64 * MB, totalBytes: 2048 * MB, ratio: 200, nameBytes: 240 };

export type RefusedReason =
  | "not-zip" | "file-size" | "after-end" | "split" | "zip64" | "too-many" | "directory" | "layout" | "disagrees"
  | "name" | "backslash" | "absolute" | "drive" | "traversal" | "folder" | "device" | "trailing" | "duplicate" | "case" | "clash"
  | "locked" | "method" | "streamed" | "feature" | "extra" | "link" | "not-file"
  | "sizes" | "entry-size" | "ratio" | "total" | "unpack" | "checksum" | "read";

/** A zip that was not opened. The message is a sentence for a person; `reason` is for code. */
export class ZipRefused extends Error {
  reason: RefusedReason;
  constructor(reason: RefusedReason, message: string) {
    super(message);
    this.name = "ZipRefused";
    this.reason = reason;
  }
}

function refuse(reason: RefusedReason, message: string): never {
  throw new ZipRefused(reason, message);
}

/** A size in words: "12.5 MB", "300 KB", "90 bytes". */
export function sizeWords(bytes: number): string {
  if (bytes >= MB) return `${(Math.round(bytes / MB * 10) / 10).toLocaleString("en-US")} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} ${bytes === 1 ? "byte" : "bytes"}`;
}

/** Two sizes in words that can be told apart: in bytes when both would round to the same words. */
export function sizesApart(size: number, most: number): [string, string] {
  const bytes = (n: number) => `${n.toLocaleString("en-US")} bytes`;
  return sizeWords(size) === sizeWords(most) ? [bytes(size), bytes(most)] : [sizeWords(size), sizeWords(most)];
}

/** One file in a zip: its name, its size unpacked and packed, whether it is stored as it is, and its checksum. */
export type ZipFile = { readonly name: string; readonly size: number; readonly packed: number; readonly stored: boolean; readonly crc: number };

export type OpenedZip = {
  /** Every file, in the order the zip holds them. */
  files: readonly ZipFile[];
  /** One file's bytes, unpacked and checked against its listed size and checksum. Takes a file from `files`, or its name. */
  read(file: ZipFile | string): Promise<Uint8Array>;
};

const END = 0x06054b50, CENTRAL = 0x02014b50, LOCAL = 0x04034b50, LOCATOR_64 = 0x07064b50;
/** General-purpose flags that change nothing about how a file is read: the deflate strength, and "the name is UTF-8". */
const HARMLESS_FLAGS = 0x0806;
const DEVICE = /^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\..*)?$/i;
const PLAIN = /^[\w.-]+(?:\/[\w.-]+)*$/;

const u16 = (data: Uint8Array, at: number) => data[at] | (data[at + 1] << 8);
const u32 = (data: Uint8Array, at: number) => (data[at] | (data[at + 1] << 8) | (data[at + 2] << 16) | (data[at + 3] << 24)) >>> 0;

/** A name as it can safely be shown: plain characters only, and not too long. */
function shown(raw: Uint8Array): string {
  let text = "";
  for (const byte of raw.subarray(0, 80)) text += byte >= 0x20 && byte < 0x7f && byte !== 0x22 ? String.fromCharCode(byte) : "?";
  return raw.length > 80 ? `${text}…` : text;
}

/** A file's name, or a refusal that says what is wrong with it. */
function plainName(raw: Uint8Array, limit: number): string {
  if (!raw.length) refuse("name", "A file in the zip has no name.");
  if (raw.length > limit) refuse("name", `A file name in the zip is longer than ${limit} characters.`);
  const show = `"${shown(raw)}"`;
  let name = "";
  for (const byte of raw) name += String.fromCharCode(byte);
  if (name.includes("\\")) refuse("backslash", `${show} has a backslash in its name. Names in a zip use forward slashes.`);
  if (/^[a-z]:/i.test(name)) refuse("drive", `${show} names a drive. A file in a zip is named from the zip's own folder.`);
  if (name.startsWith("/")) refuse("absolute", `${show} starts with a slash, so it names a place outside the zip's own folder.`);
  const parts = name.split("/");
  if (parts.includes("..")) refuse("traversal", `${show} steps out of the zip's own folder with "..".`);
  if (name.endsWith("/")) refuse("folder", `${show} is a folder, not a file. Only files are opened.`);
  if (parts.some(part => part !== "." && /[. ]$/.test(part))) refuse("trailing", `${show} has a part that ends with a dot or a space, which Windows cannot keep.`);
  if (!PLAIN.test(name) || parts.includes(".")) refuse("name", `${show} is not a plain file name. A name may use letters, numbers, dots, hyphens and underscores, with a forward slash between folders.`);
  const device = parts.find(part => DEVICE.test(part));
  if (device) refuse("device", `${show} uses a name Windows keeps for a device ("${device}").`);
  return name;
}

type Place = { file: ZipFile; header: number; nameLength: number; fields: Uint8Array };

/**
 * Opens a zip: reads its list of files, checks it against every rule above and against each file's own header, and
 * gives the files back by name. Nothing is unpacked until `read` is called. Throws ZipRefused.
 */
export async function openZip(source: ByteSource, tools: UnzipTools, given: Partial<UnzipLimits> = {}): Promise<OpenedZip> {
  const limits: UnzipLimits = { ...UNZIP_LIMITS, ...given };
  const size = source.size;
  const damaged = "The zip file's list of files is damaged.";
  const read = async (at: number, length: number): Promise<unknown> => {
    try {
      return await source.read(at, length);
    } catch {
      return refuse("read", "The zip file could not be read from where it is kept.");
    }
  };
  const bytes = async (at: number, length: number, why = damaged): Promise<Uint8Array> => {
    if (at < 0 || length < 0 || at + length > size) refuse("directory", why);
    const data = await read(at, length);
    if (!(data instanceof Uint8Array) || data.length !== length) refuse("directory", why);
    return data;
  };

  if (!Number.isSafeInteger(size) || size < 22) refuse("not-zip", "This is not a zip file.");
  if (size > limits.fileBytes) {
    const [is, most] = sizesApart(size, limits.fileBytes);
    refuse("file-size", `The zip file is ${is}. The largest that can be opened is ${most}.`);
  }

  // The end record: the last 22 bytes, with no comment and nothing after it.
  const tail = await bytes(Math.max(0, size - 22 - 0xffff), Math.min(size, 22 + 0xffff), "This is not a zip file.");
  let found = -1;
  for (let at = tail.length - 22; at >= 0 && found < 0; at--) if (u32(tail, at) === END) found = at;
  if (found < 0) refuse("not-zip", "This is not a zip file.");
  if (found !== tail.length - 22 || u16(tail, found + 20) !== 0) refuse("after-end", "The zip file has something after its end that a zip file does not need, so it was not opened.");
  const end = size - 22;
  const count = u16(tail, found + 10), directorySize = u32(tail, found + 12), directoryAt = u32(tail, found + 16);
  if (count === 0xffff || directorySize === 0xffffffff || directoryAt === 0xffffffff || (found >= 20 && u32(tail, found - 20) === LOCATOR_64)) {
    refuse("zip64", "The zip file is in the form used for files over 4 GB (zip64), which cannot be opened here.");
  }
  if (u16(tail, found + 4) !== 0 || u16(tail, found + 6) !== 0 || u16(tail, found + 8) !== count) refuse("split", "The zip file is one part of a set split over several files. Only a whole zip file can be opened.");
  if (count > limits.entries) refuse("too-many", `The zip file holds ${count.toLocaleString("en-US")} files. The most that can be opened is ${limits.entries.toLocaleString("en-US")}.`);
  if (directoryAt + directorySize !== end || directorySize < count * 46) refuse("directory", damaged);

  // The list of files. Each file must start where the one before it ended, so no byte of the zip is left over and
  // no byte belongs to two files. No more of the list is read than names of the length allowed could fill: a longer
  // list holds a name that is too long, extra information or bytes that are not the list, and each is refused below.
  const directory = await bytes(directoryAt, Math.min(directorySize, count * (46 + limits.nameBytes) + 46));
  const places: Place[] = [];
  const byLower = new Map<string, string>(), folders = new Map<string, string>();
  let at = 0, expected = 0, total = 0;
  for (let index = 0; index < count; index++) {
    if (at + 46 > directory.length || u32(directory, at) !== CENTRAL) refuse("directory", damaged);
    const needed = u16(directory, at + 6), flags = u16(directory, at + 8), method = u16(directory, at + 10);
    const crc = u32(directory, at + 16), packed = u32(directory, at + 20), unpacked = u32(directory, at + 24);
    const nameLength = u16(directory, at + 28), extraLength = u16(directory, at + 30), noteLength = u16(directory, at + 32);
    const external = u32(directory, at + 38), header = u32(directory, at + 42);
    if (nameLength > limits.nameBytes) refuse("name", `A file name in the zip is longer than ${limits.nameBytes} characters.`);
    if (at + 46 + nameLength + extraLength + noteLength > directory.length) refuse("directory", damaged);
    const name = plainName(directory.subarray(at + 46, at + 46 + nameLength), limits.nameBytes);
    const show = `"${name}"`;

    const lower = name.toLowerCase(), twin = byLower.get(lower);
    if (twin === name) refuse("duplicate", `Two files in the zip are named ${show}.`);
    if (twin !== undefined) refuse("case", `"${twin}" and ${show} differ only by capital letters, so they would be one file on Windows.`);
    byLower.set(lower, name);
    for (let slash = lower.indexOf("/"); slash >= 0; slash = lower.indexOf("/", slash + 1)) {
      const folder = name.slice(0, slash), other = folders.get(lower.slice(0, slash));
      if (other !== undefined && other !== folder) refuse("case", `The folders "${other}" and "${folder}" differ only by capital letters, so they would be one folder on Windows.`);
      folders.set(lower.slice(0, slash), folder);
    }

    if (flags & 0x2041) refuse("locked", `${show} is locked with a password. A locked file cannot be opened.`);
    if (flags & 0x0008) refuse("streamed", `${show} was written without its size in front of it, a form that cannot be opened here.`);
    if (flags & ~HARMLESS_FLAGS) refuse("feature", `${show} uses a zip feature that cannot be opened here.`);
    if (method !== 0 && method !== 8) refuse("method", `${show} is packed in a way that cannot be opened here (method ${method}). Only stored and deflated files can.`);
    let zip64 = needed >= 45 || packed === 0xffffffff || unpacked === 0xffffffff || header === 0xffffffff;
    for (let extra = at + 46 + nameLength, stop = extra + extraLength; extra + 4 <= stop; extra += 4 + u16(directory, extra + 2)) if (u16(directory, extra) === 1) zip64 = true;
    if (zip64) refuse("zip64", `${show} is in the form used for files over 4 GB (zip64), which cannot be opened here.`);
    if (needed > 20) refuse("feature", `${show} uses a zip feature that cannot be opened here.`);
    if (extraLength || noteLength) refuse("extra", `${show} carries extra information that is not read here, so the zip was not opened.`);
    if (u16(directory, at + 34) !== 0) refuse("split", "The zip file is one part of a set split over several files. Only a whole zip file can be opened.");
    const kind = (external >>> 16) & 0o170000;
    if (kind === 0o120000) refuse("link", `${show} is a link to another file, not a file. Links are never opened.`);
    // Not a file: a folder, a volume label, a device or a link by Windows' marks (0x10, 0x08, 0x40, 0x400), another
    // kind of thing by its mode, or a file marked to run as another user (setuid, setgid) or kept in memory (sticky).
    if ((kind !== 0 && kind !== 0o100000) || external & 0x0458 || (external >>> 16) & 0o7000) refuse("not-file", `${show} is not an ordinary file. Only ordinary files are opened.`);

    if (method === 0 && packed !== unpacked) refuse("sizes", `${show} is stored as it is, but the zip gives it two different sizes.`);
    if (unpacked > limits.entryBytes) {
      const [holds, most] = sizesApart(unpacked, limits.entryBytes);
      refuse("entry-size", `${show} says it holds ${holds}. The most one file may hold is ${most}.`);
    }
    // Deflate adds at most an eighth to a file that does not pack, and a few bytes. More packed bytes than that are
    // not the file: they are something else to be fetched and held.
    if (method === 8 && packed > unpacked + (unpacked >>> 3) + (unpacked >>> 6) + 64) refuse("sizes", `${show} is said to be larger packed than a file of its size can be. It was not opened.`);
    if (unpacked > packed * limits.ratio) refuse("ratio", `${show} would grow more than ${limits.ratio} times when it is unpacked, which no ordinary file does. It was not unpacked.`);
    total += unpacked;
    if (total > limits.totalBytes) refuse("total", `The files in the zip would take more than ${sizeWords(limits.totalBytes)} once unpacked, which is the most that can be opened.`);

    if (header !== expected) refuse("layout", "The zip file's list of files does not match the files in it.");
    expected = header + 30 + nameLength + packed;
    // What the file's own header must repeat: version, flags, method, time, date, checksum, sizes, name length.
    const fields = new Uint8Array(24);
    fields.set(directory.subarray(at + 6, at + 30));
    places.push({ file: Object.freeze({ name, size: unpacked, packed, stored: method === 0, crc }), header, nameLength, fields });
    at += 46 + nameLength;
  }
  if (at !== directorySize || expected !== directoryAt) refuse("layout", "The zip file's list of files does not match the files in it.");
  for (const lower of byLower.keys()) if (folders.has(lower)) refuse("clash", `"${byLower.get(lower)}" is both a file and a folder in the zip.`);

  // Each file's own header must say what the list says, field for field.
  for (const place of places) {
    const local = await bytes(place.header, 30 + place.nameLength, "The zip file's list of files does not match the files in it.");
    let same = u32(local, 0) === LOCAL && u16(local, 28) === 0;
    for (let i = 0; i < 24 && same; i++) same = local[4 + i] === place.fields[i];
    for (let i = 0; i < place.nameLength && same; i++) same = local[30 + i] === place.file.name.charCodeAt(i);
    if (!same) refuse("disagrees", `The zip file describes "${place.file.name}" in two places, and the two do not agree.`);
  }

  const byName = new Map(places.map(place => [place.file.name, place]));
  const byFile = new Map(places.map(place => [place.file, place]));
  return {
    files: places.map(place => place.file),
    async read(wanted) {
      const place = typeof wanted === "string" ? byName.get(wanted) : byFile.get(wanted);
      if (!place) throw new Error(`The zip holds no file ${typeof wanted === "string" ? `named "${wanted}"` : "like that"}.`);
      const { file } = place, show = `"${file.name}"`;
      const data = await bytes(place.header + 30 + place.nameLength, file.packed, `${show} could not be read from the zip.`);
      let out = data;
      if (!file.stored) {
        try {
          out = await tools.inflate(data, file.size);
        } catch {
          refuse("unpack", `${show} is damaged, or holds more than the ${sizeWords(file.size)} the zip says it does. It was not unpacked.`);
        }
        if (!(out instanceof Uint8Array) || out.length !== file.size) refuse("unpack", `${show} says it holds ${sizeWords(file.size)}, but it does not unpack to that.`);
      }
      if ((tools.crc32(out) >>> 0) !== file.crc) refuse("checksum", `${show} is damaged: its contents do not match its checksum.`);
      return out;
    },
  };
}
