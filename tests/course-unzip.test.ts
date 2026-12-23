/**
 * The strict zip reader (scripts/courses/package/unzip.ts), against files made by hand to be careless or hostile
 * (tests/zip-raw.ts). Each one must be refused before anything is unpacked, in a sentence a person can read. A zip
 * from the repository's own writer must open, every file the same.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { crc32, deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { NODE_ZIP, slideCoursePackages } from "../scripts/courses/export";
import { NODE_UNZIP } from "../scripts/courses/package/node-tools";
import { fromBytes, openZip, sizeWords, UNZIP_LIMITS, ZipRefused, type ByteSource, type RefusedReason, type UnzipLimits, type UnzipTools } from "../scripts/courses/package/unzip";
import { zip } from "../scripts/courses/package/zip";
import { readSlideFile } from "../scripts/slides/page";
import { rawZip, words, type RawEntry, type RawOptions } from "./zip-raw";

/** A sentence a person can read: whole, short, and free of a program's own words. */
function plain(message: string) {
  expect(message, message).toMatch(/^["A-Z].*\.$/s);
  expect(message.length, message).toBeLessThan(260);
  expect(message, message).not.toMatch(/undefined|NaN|null|\bError\b|0x[0-9a-f]|[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]|\bat .*:\d+/);
}

/** Opens a zip and unpacks every file. Gives back the refusal; fails when the zip is opened. */
async function refused(data: Uint8Array, limits: Partial<UnzipLimits> = {}, tools: UnzipTools = NODE_UNZIP): Promise<ZipRefused> {
  let unpacked = 0;
  try {
    const opened = await openZip(fromBytes(data), tools, limits);
    for (const file of opened.files) { await opened.read(file); unpacked++; }
  } catch (error) {
    if (!(error instanceof ZipRefused)) throw error;
    plain(error.message);
    return Object.assign(error, { unpacked });
  }
  throw new Error("The zip was opened, and should not have been.");
}

const file = (name: RawEntry["name"], text = "words", more: Partial<RawEntry> = {}): RawEntry => ({ name, data: words(text), ...more });
/** A zip with some of its bytes changed after it was made. */
const patched = (data: Uint8Array, change: (data: Uint8Array) => void) => { change(data); return data; };
const course = file("course.slides.json", "{}");

describe("a zip from the repository's own writer", () => {
  it("opens, and every file unpacks to the bytes that went in", async () => {
    const made = await slideCoursePackages(readSlideFile("tests/fixtures/slides/example.slides.json"), { media: [join(process.cwd(), "tests/fixtures/slides/files")] });
    for (const entries of [made.web, made.scorm]) {
      const opened = await openZip(fromBytes(zip(entries, NODE_ZIP)), NODE_UNZIP);
      expect(opened.files.map(entry => entry.name)).toEqual(entries.map(entry => entry.name));
      expect(opened.files.some(entry => entry.stored) && opened.files.some(entry => !entry.stored)).toBe(true);
      for (const entry of entries) {
        expect(Buffer.from(await opened.read(entry.name)).equals(Buffer.from(entry.data)), entry.name).toBe(true);
        expect(opened.files.find(item => item.name === entry.name)!.size).toBe(entry.data.length);
      }
    }
  });

  it("opens with nothing in it, with an empty file, and from the same bytes the hand-made writer gives", async () => {
    expect((await openZip(fromBytes(zip([], NODE_ZIP)), NODE_UNZIP)).files).toEqual([]);
    const entries = [{ name: "a.txt", data: new Uint8Array() }, { name: "folder/b.png", data: words("picture") }, { name: "c.json", data: words("{}".repeat(500)) }];
    const written = zip(entries, NODE_ZIP);
    expect(Buffer.from(rawZip([{ name: "a.txt", method: 8 }, { name: "folder/b.png", data: words("picture") }, { name: "c.json", data: words("{}".repeat(500)), method: 8 }])).equals(Buffer.from(written))).toBe(true);
    const opened = await openZip(fromBytes(written), NODE_UNZIP);
    expect((await opened.read("a.txt")).length).toBe(0);
    expect(Buffer.from(await opened.read(opened.files[2])).toString()).toBe("{}".repeat(500));
    await expect(opened.read("none.txt")).rejects.toThrow('The zip holds no file named "none.txt".');
  });

  it("is read a piece at a time, never whole", async () => {
    const big = new Uint8Array(3 * 1024 * 1024).fill(7);
    const data = zip([{ name: "course.json", data: words("{}") }, { name: "media/big.mp3", data: big }], NODE_ZIP);
    const asked: number[] = [];
    const source: ByteSource = { size: data.length, read: (at, length) => { asked.push(length); return data.subarray(at, at + length); } };
    const opened = await openZip(source, NODE_UNZIP);
    // Opening reads the end, the list and each file's header: a few hundred bytes, whatever the zip's size.
    expect(asked.reduce((sum, length) => sum + length, 0)).toBeLessThan(70 * 1024);
    expect((await opened.read("media/big.mp3")).length).toBe(big.length);
    expect(Math.max(...asked)).toBe(big.length);
  });
});

describe("a zip that is not one plain zip from its first byte to its last", () => {
  const cases: [string, () => Uint8Array, RefusedReason, RegExp][] = [
    ["nothing at all", () => new Uint8Array(), "not-zip", /^This is not a zip file\.$/],
    ["other bytes", () => words("These are words, not a zip file, and there are more than twenty-two of them."), "not-zip", /not a zip file/],
    ["a zip cut short", () => rawZip([course, file("media/a.png")]).subarray(0, 60), "not-zip", /not a zip file/],
    ["data after the end record", () => rawZip([course], { after: words("more") }), "after-end", /something after its end/],
    ["a comment in the end record", () => rawZip([course], { comment: words("a note") }), "after-end", /something after its end/],
    ["a second zip after the first", () => Buffer.concat([rawZip([course]), rawZip([file("other.txt")])]), "directory", /list of files is damaged/],
    ["bytes in front of the first file", () => rawZip([{ ...course, before: words("MZ a program in front") }]), "layout", /list of files does not match/],
    ["bytes between two files", () => rawZip([course, { ...file("media/a.png"), before: words("hidden") }]), "layout", /list of files does not match/],
    ["bytes between the files and the list", () => rawZip([course], { gap: words("hidden") }), "layout", /list of files does not match/],
    ["bytes between the list and the end record", () => rawZip([course], { afterList: words("hidden") }), "directory", /list of files is damaged/],
    ["a list far longer than its files could need", () => rawZip([{ ...course, extra: new Uint8Array(60000) }]), "directory", /list of files is damaged/],
    ["a list entry that does not start as one", () => patched(rawZip([course, file("a.txt")]), data => { data[data.length - 22 - 46 - "a.txt".length] = 0x51; }), "directory", /list of files is damaged/],
    ["a list entry whose name runs past the list", () => patched(rawZip([course, file("a.txt")]), data => { data[data.length - 22 - "a.txt".length - 46 + 28] = 9; }), "directory", /list of files is damaged/],
    ["one file's bytes listed twice", () => rawZip([file("a.txt", "x".repeat(40)), { ...file("b.txt", "x".repeat(40)), listOnly: true, at: 0 }]), "layout", /list of files does not match/],
    ["a list that claims to start elsewhere", () => rawZip([course], { end: { listAt: 3 } }), "directory", /list of files is damaged/],
    ["a list shorter than it says", () => rawZip([course], { end: { listSize: 20 } }), "directory", /list of files is damaged/],
    ["more files counted than listed", () => rawZip([course], { end: { count: 2 } }), "directory", /list of files is damaged/],
    ["fewer files counted than listed", () => rawZip([course, file("a.txt")], { end: { count: 1 } }), "layout", /list of files does not match/],
    ["one part of a split zip", () => rawZip([course], { end: { disk: 1, listDisk: 1 } }), "split", /split over several files/],
    ["a file said to be on another disk", () => rawZip([{ ...course, disk: 2 }]), "split", /split over several files/],
    ["zip64: the end record's counts are all ones", () => rawZip([course], { end: { count: 0xffff, here: 0xffff } }), "zip64", /over 4 GB \(zip64\)/],
    ["zip64: the end record's list address is all ones", () => rawZip([course], { end: { listAt: 0xffffffff } }), "zip64", /over 4 GB \(zip64\)/],
    ["zip64: a locator in front of the end record", () => rawZip([course], { locator64: true }), "zip64", /over 4 GB \(zip64\)/],
    ["zip64: a file with its sizes in an extra field", () => rawZip([{ ...course, size: 0xffffffff, packed: 0xffffffff, needed: 45, extra: Buffer.from("0100100000000000000000000000000000000000", "hex") }]), "zip64", /over 4 GB \(zip64\)/],
    ["zip64: a file that asks for version 4.5", () => rawZip([{ ...course, needed: 45 }]), "zip64", /over 4 GB \(zip64\)/],
  ];
  for (const [label, make, reason, sentence] of cases) {
    it(`refuses ${label}`, async () => {
      const error = await refused(new Uint8Array(make()));
      expect(error.reason).toBe(reason);
      expect(error.message).toMatch(sentence);
    });
  }
});

describe("where the bytes come from", () => {
  it("refuses a source with no length to speak of", async () => {
    for (const size of [Number.NaN, -1, 21.5, 2 ** 60]) {
      const error = await openZip({ size, read: () => new Uint8Array() }, NODE_UNZIP).catch(caught => caught);
      expect(error).toBeInstanceOf(ZipRefused);
      expect((error as ZipRefused).reason, String(size)).toBe("not-zip");
    }
  });

  it("refuses a source that gives back fewer bytes than were asked for, and never asks for bytes outside the file", async () => {
    const data = rawZip([course, file("media/a.png", "picture")]);
    const short: ByteSource = { size: data.length, read: (at, length) => data.subarray(at, at + length - 1) };
    await expect(openZip(short, NODE_UNZIP)).rejects.toThrow("This is not a zip file.");
    let calls = 0;
    const later: ByteSource = { size: data.length, read: (at, length) => data.subarray(at, at + (++calls > 2 ? length - 1 : length)) };
    expect((await openZip(later, NODE_UNZIP).catch(caught => caught) as ZipRefused).reason).toBe("directory");
    // Whatever a hostile list claims, every request stays inside the file.
    for (const hostile of [rawZip([course], { end: { listAt: 0xfffffff0 } }), rawZip([course], { end: { listSize: 0x7fffffff } }), rawZip([{ ...course, at: 0x70000000 }]), rawZip([{ ...course, packed: 0x100000, size: 0x100000 }])]) {
      const asked: [number, number][] = [];
      const source: ByteSource = { size: hostile.length, read: (at, length) => { asked.push([at, length]); return hostile.subarray(at, at + length); } };
      const opened = await openZip(source, NODE_UNZIP).catch(caught => caught);
      expect(opened).toBeInstanceOf(ZipRefused);
      for (const [at, length] of asked) expect(at >= 0 && length >= 0 && at + length <= hostile.length, `${at}+${length}`).toBe(true);
    }
  });
});

describe("a name that is not a plain file name", () => {
  const cases: [string, RawEntry["name"][], RefusedReason, RegExp][] = [
    ["path traversal", ["../evil.txt", "media/../../evil.txt", "media/.."], "traversal", /steps out of the zip's own folder with "\.\."/],
    ["an absolute path", ["/etc/passwd", "/media/a.png"], "absolute", /starts with a slash/],
    ["a drive letter", ["C:/Windows/evil.dll", "c:evil.txt", "Z:media/a.png"], "drive", /names a drive/],
    ["a backslash", ["media\\evil.mp3", "..\\..\\evil.txt", "C:\\Windows\\evil.dll", "\\\\server\\share\\a.txt"], "backslash", /has a backslash in its name/],
    ["a name Windows keeps for a device", ["CON", "media/nul.txt", "aux.mp3", "COM1", "media/lpt9.png", "Prn.tar.gz"], "device", /a name Windows keeps for a device \("/],
    ["a trailing dot or space", ["file.", "file ", "folder./a.txt", "media/a.png.", "media /a.png", "..."], "trailing", /ends with a dot or a space/],
    ["a folder entry", ["media/"], "folder", /is a folder, not a file/],
    ["a name with other characters", ["a b.txt", "media/a:b.txt", "media//a.png", "./a.txt", "media/./a.png", "a*.txt", "a\u0000.png", "caf\u00e9.txt", "a\n.txt", "\u202egnp.exe", "~/a.txt", "a|b", "<a>"], "name", /is not a plain file name\. A name may use letters, numbers, dots, hyphens and underscores/],
    ["a name that is too long", ["a".repeat(241)], "name", /longer than 240 characters/],
  ];
  for (const [label, names, reason, sentence] of cases) {
    it(`refuses ${label}`, async () => {
      for (const name of names) {
        const error = await refused(rawZip([course, file(name)]));
        expect(error.reason, String(name)).toBe(reason);
        expect(error.message, String(name)).toMatch(sentence);
      }
    });
  }

  it("refuses a file with no name", async () => {
    expect((await refused(rawZip([file("")]))).message).toBe("A file in the zip has no name.");
  });

  it("refuses two files with one name, and names that differ only by capital letters", async () => {
    const twice = await refused(rawZip([file("media/a.png"), file("media/a.png", "other")]));
    expect(twice.reason).toBe("duplicate");
    expect(twice.message).toBe('Two files in the zip are named "media/a.png".');
    for (const [one, two] of [["media/a.png", "media/A.png"], ["Media/a.png", "media/a.png"], ["course.slides.json", "COURSE.SLIDES.JSON"]]) {
      const error = await refused(rawZip([file(one), file(two, "other")]));
      expect(error.reason).toBe("case");
      expect(error.message).toBe(`"${one}" and "${two}" differ only by capital letters, so they would be one file on Windows.`);
    }
  });

  it("refuses a name used for both a file and a folder", async () => {
    for (const names of [["media", "media/a.png"], ["media/a.png", "Media"], ["a/b/c.txt", "a/B"]]) {
      const error = await refused(rawZip(names.map(name => file(name))));
      expect(error.reason).toBe("clash");
      expect(error.message).toMatch(/is both a file and a folder in the zip\.$/);
    }
  });

  it("shows a hostile name safely", async () => {
    const error = await refused(rawZip([file(Buffer.concat([Buffer.from("a\u0007\u001b[31m\"x\"\r\n"), Buffer.alloc(120, 0x41)]))]));
    expect(error.message).toMatch(/^"a\?\?\[31m\?x\?\?\?A+…" is not a plain file name/);
  });
});

describe("a file the reader will not unpack", () => {
  const packed = deflateRawSync(words("words ".repeat(100)));
  const cases: [string, RawEntry, RefusedReason, RegExp][] = [
    ["an encrypted file", file("media/a.png", "secret", { flags: 0x0001 }), "locked", /^"media\/a\.png" is locked with a password\. A locked file cannot be opened\.$/],
    ["a strongly encrypted file", file("media/a.png", "secret", { flags: 0x0041, needed: 50 }), "locked", /locked with a password/],
    ["a file with hidden header values", file("media/a.png", "secret", { flags: 0x2000 }), "locked", /locked with a password/],
    ["a file written without its sizes in front", file("a.txt", "x", { flags: 0x0008 }), "streamed", /without its size in front of it/],
    ["a file with an unknown flag", file("a.txt", "x", { flags: 0x0020 }), "feature", /uses a zip feature that cannot be opened here/],
    ["a file that asks for a newer zip version", file("a.txt", "x", { needed: 27 }), "feature", /uses a zip feature/],
    ["deflate64", file("a.txt", "x", { method: 9 }), "method", /packed in a way that cannot be opened here \(method 9\)\. Only stored and deflated files can\./],
    ["bzip2", file("a.txt", "x", { method: 12 }), "method", /\(method 12\)/],
    ["LZMA", file("a.txt", "x", { method: 14 }), "method", /\(method 14\)/],
    ["zstandard", file("a.txt", "x", { method: 93 }), "method", /\(method 93\)/],
    ["AES", file("a.txt", "x", { method: 99 }), "method", /\(method 99\)/],
    ["a symbolic link", file("media/link.png", "/etc/passwd", { madeBy: (3 << 8) | 20, external: (0o120777 << 16) >>> 0 }), "link", /^"media\/link\.png" is a link to another file, not a file\. Links are never opened\.$/],
    ["a link that says it came from Windows", file("link", "target", { external: (0o120777 << 16) >>> 0 }), "link", /is a link to another file/],
    ["a folder by its attributes", file("media", "", { external: 0x10 }), "not-file", /is not an ordinary file/],
    ["a device file", file("tty", "", { madeBy: (3 << 8) | 20, external: (0o020666 << 16) >>> 0 }), "not-file", /is not an ordinary file/],
    ["an extra field", file("a.txt", "x", { extra: Buffer.from("5554050001000000", "hex").subarray(0, 8) }), "extra", /carries extra information that is not read here/],
    ["a note on a file", file("a.txt", "x", { note: words("hello") }), "extra", /carries extra information/],
    ["a stored file with two sizes", file("a.txt", "0123456789", { size: 4 }), "sizes", /stored as it is, but the zip gives it two different sizes/],
    ["a file that unpacks to more than it says", { name: "a.json", method: 8, body: packed, data: words("words ".repeat(100)), size: 20 }, "unpack", /is damaged, or holds more than the 20 bytes the zip says it does\. It was not unpacked\./],
    ["a file that unpacks to less than it says", { name: "a.json", method: 8, body: packed, data: words("words ".repeat(100)), size: 601 }, "unpack", /says it holds 601 bytes, but it does not unpack to that/],
    ["packed data that is cut short", { name: "a.json", method: 8, body: packed.subarray(0, packed.length - 3), data: words("words ".repeat(100)) }, "unpack", /is damaged/],
    ["packed data with more after its end", { name: "a.json", method: 8, body: Buffer.concat([packed, words("hidden after")]), data: words("words ".repeat(100)) }, "unpack", /is damaged/],
    ["packed data that is not deflate at all", { name: "a.json", method: 8, body: Buffer.alloc(64, 0xff), data: words("x".repeat(64)) }, "unpack", /is damaged/],
    ["a stored file with the wrong checksum", file("a.txt", "one thing", { crc: crc32(words("another")) }), "checksum", /is damaged: its contents do not match its checksum/],
    ["a deflated file with the wrong checksum", { name: "a.json", method: 8, data: words("words ".repeat(100)), crc: 1 }, "checksum", /do not match its checksum/],
  ];
  for (const [label, entry, reason, sentence] of cases) {
    it(`refuses ${label}`, async () => {
      const error = await refused(rawZip([course, entry]));
      expect(error.reason).toBe(reason);
      expect(error.message).toMatch(sentence);
    });
  }

  it("never trusts the inflate to stop: more bytes than listed are refused whatever the tool gives back", async () => {
    const careless: UnzipTools = { inflate: () => new Uint8Array(5000), crc32: NODE_UNZIP.crc32 };
    const error = await refused(rawZip([{ name: "a.json", method: 8, data: words("words") }]), {}, careless);
    expect(error.reason).toBe("unpack");
  });
});

describe("the list of files and each file's own header", () => {
  const cases: [string, RawEntry["local"]][] = [
    ["another name", { name: "media/b.exe" }],
    ["a name of another length", { name: "media/evil.png" }],
    ["another size", { size: 9999 }],
    ["another packed size", { packed: 3 }],
    ["another checksum", { crc: 7 }],
    ["another method", { method: 8 }],
    ["other flags", { flags: 0x0001 }],
    ["another version", { needed: 10 }],
    ["another time", { time: 0x6000 }],
    ["an extra field of its own", { extra: words("abcd") }],
  ];
  for (const [label, local] of cases) {
    it(`must agree: refuses a file whose own header gives ${label}`, async () => {
      // The second file follows, so a header of another length would also move every byte after it.
      const error = await refused(rawZip([course, file("media/a.png", "picture", { local }), file("media/z.png")]));
      expect(["disagrees", "layout"]).toContain(error.reason);
      if (error.reason === "disagrees") expect(error.message).toBe('The zip file describes "media/a.png" in two places, and the two do not agree.');
      expect((error as ZipRefused & { unpacked: number }).unpacked).toBe(0);
    });
  }

  it("refuses a file whose own header is not a header", async () => {
    const data = rawZip([course, file("media/a.png")]);
    const second = 30 + "course.slides.json".length + 2;
    data[second] = 0x51;
    expect((await refused(data)).reason).toBe("disagrees");
  });
});

describe("the limits", () => {
  it("are stated", () => {
    expect(UNZIP_LIMITS).toEqual({ fileBytes: 0xffffffff, entries: 4096, entryBytes: 64 * 1024 * 1024, totalBytes: 2048 * 1024 * 1024, ratio: 200, nameBytes: 240 });
    expect([sizeWords(1), sizeWords(900), sizeWords(300 * 1024), sizeWords(64 * 1024 * 1024), sizeWords(1.5 * 1024 * 1024)]).toEqual(["1 byte", "900 bytes", "300 KB", "64 MB", "1.5 MB"]);
  });

  it("refuse more files than the limit, and take exactly the limit", async () => {
    const many = (count: number) => rawZip(Array.from({ length: count }, (_, index) => file(`media/f${index}.txt`, "")));
    const error = await refused(many(4097));
    expect(error.reason).toBe("too-many");
    expect(error.message).toBe("The zip file holds 4,097 files. The most that can be opened is 4,096.");
    expect((await openZip(fromBytes(many(4096)), NODE_UNZIP)).files.length).toBe(4096);
  });

  it("refuse a file that grows too much when unpacked, before unpacking it", async () => {
    // A megabyte of nothing packs to about a thousand bytes: the kind of file a zip bomb is made of.
    const bomb = { name: "course.slides.json", method: 8, data: new Uint8Array(1024 * 1024) };
    let inflated = 0;
    const counting: UnzipTools = { inflate: (data, limit) => { inflated++; return NODE_UNZIP.inflate(data, limit); }, crc32: NODE_UNZIP.crc32 };
    const error = await refused(rawZip([bomb]), {}, counting);
    expect(error.reason).toBe("ratio");
    expect(error.message).toBe('"course.slides.json" would grow more than 200 times when it is unpacked, which no ordinary file does. It was not unpacked.');
    expect(inflated).toBe(0);
    // The same file opens when the limit is raised, so it is the limit that refused it.
    expect((await openZip(fromBytes(rawZip([bomb])), NODE_UNZIP, { ratio: 2000 })).files[0].size).toBe(1024 * 1024);
    // A file said to hold something in no packed bytes at all.
    expect((await refused(rawZip([{ name: "a.json", method: 8, body: new Uint8Array(), data: words("x"), size: 1 }]))).reason).toBe("ratio");
  });

  it("refuse one file over the size limit, and all files over the total", async () => {
    const one = await refused(rawZip([file("media/a.mp3", "x".repeat(2000))]), { entryBytes: 1999 });
    expect(one.reason).toBe("entry-size");
    // Two sizes that round to the same words are given in bytes, so the sentence does not contradict itself.
    expect(one.message).toBe('"media/a.mp3" says it holds 2,000 bytes. The most one file may hold is 1,999 bytes.');
    expect((await openZip(fromBytes(rawZip([file("media/a.mp3", "x".repeat(2000))])), NODE_UNZIP, { entryBytes: 2000 })).files.length).toBe(1);
    const all = await refused(rawZip([file("a.mp3", "x".repeat(600)), file("b.mp3", "x".repeat(600))]), { totalBytes: 1199 });
    expect(all.reason).toBe("total");
    expect(all.message).toBe("The files in the zip would take more than 1 KB once unpacked, which is the most that can be opened.");
    // A size that only the list claims is refused without reading the file.
    const claimed = await refused(rawZip([file("media/a.mp3", "small", { size: 65 * 1024 * 1024, packed: 65 * 1024 * 1024 })]));
    expect(claimed.reason).toBe("entry-size");
    expect(claimed.message).toBe('"media/a.mp3" says it holds 65 MB. The most one file may hold is 64 MB.');
  });

  it("refuse a zip file over the size limit", async () => {
    const error = await refused(rawZip([file("a.txt", "x".repeat(5000))]), { fileBytes: 4096 });
    expect(error.reason).toBe("file-size");
    expect(error.message).toBe("The zip file is 5 KB. The largest that can be opened is 4 KB.");
  });
});

describe("what the review found the reader let by", () => {
  it("refuses a packed file said to be far larger packed than whole, before reading it", async () => {
    // The list says the course is 1,000 bytes whole and 400,000 packed: a reader would fetch all of the packed bytes.
    const body = new Uint8Array(400_000);
    const zipped = rawZip([{ name: "course.slides.json", method: 8, data: words("x".repeat(1000)), body }]);
    const asked: number[] = [];
    const source: ByteSource = { size: zipped.length, read: (at, length) => { asked.push(length); return zipped.subarray(at, at + length); } };
    const error = await openZip(source, NODE_UNZIP).catch(caught => caught) as ZipRefused;
    expect(error).toBeInstanceOf(ZipRefused);
    expect(error.reason).toBe("sizes");
    expect(error.message).toBe('"course.slides.json" is said to be larger packed than a file of its size can be. It was not opened.');
    expect(Math.max(...asked)).toBeLessThan(70_000);
    // A file that does not pack at all is a little larger packed, and opens: by any ordinary deflate, at any strength.
    const noise = new Uint8Array(200_000);
    for (let i = 0, seed = 7; i < noise.length; i++) noise[i] = (seed = (seed * 1103515245 + 12345) >>> 0) >>> 24;
    for (const level of [0, 1, 9]) {
      for (const memLevel of [1, 9]) {
        for (const strategy of [0, 2, 4]) {
          const packed = new Uint8Array(deflateRawSync(noise, { level, memLevel, strategy }));
          const opened = await openZip(fromBytes(rawZip([{ name: "a.bin", method: 8, data: noise, body: packed }])), NODE_UNZIP);
          expect(Buffer.from(await opened.read("a.bin")).equals(Buffer.from(noise)), `${level}/${memLevel}/${strategy}`).toBe(true);
        }
      }
    }
    for (const small of ["", "a", "ab"]) expect((await openZip(fromBytes(rawZip([{ name: "a.txt", method: 8, data: words(small) }])), NODE_UNZIP)).files.length).toBe(1);
  });

  it("says a name is too long, not that the list is damaged, and reads no more of the list than the names allowed could fill", async () => {
    for (const entries of [[file(`media/${"a".repeat(235)}`)], [course, file(`media/${"a".repeat(235)}`)], [file("a".repeat(5000))]]) {
      const long = await refused(rawZip(entries));
      expect(long.reason).toBe("name");
      expect(long.message).toBe("A file name in the zip is longer than 240 characters.");
    }
    expect((await openZip(fromBytes(rawZip([course, file(`media/${"a".repeat(234)}`)])), NODE_UNZIP)).files.length).toBe(2);
    // A list said to be 30 MB long, for two files: only the part two names could fill is read.
    const padded = rawZip([course, file("a.txt")], { afterList: new Uint8Array(30 * 1024 * 1024), end: { listSize: 30 * 1024 * 1024 + 46 * 2 + 18 + 5 } });
    const asked: number[] = [];
    const source: ByteSource = { size: padded.length, read: (at, length) => { asked.push(length); return padded.subarray(at, at + length); } };
    const error = await openZip(source, NODE_UNZIP).catch(caught => caught) as ZipRefused;
    expect(error.reason).toBe("layout");
    expect(Math.max(...asked)).toBeLessThan(70_000);
  });

  it("tells two sizes apart in every sentence that gives two", async () => {
    const one = await refused(rawZip([file("media/a.mp3", "small", { size: 64 * 1024 * 1024 + 1, packed: 64 * 1024 * 1024 + 1 })]));
    expect(one.message).toBe('"media/a.mp3" says it holds 67,108,865 bytes. The most one file may hold is 67,108,864 bytes.');
    const whole = await refused(rawZip([file("a.txt", "x".repeat(4097))]), { fileBytes: 4096 + 100 });
    expect(whole.reason).toBe("file-size");
    expect(whole.message).toMatch(/^The zip file is 4,\d\d\d bytes\. The largest that can be opened is 4,196 bytes\.$/);
    const large = await openZip({ size: 0xffffffff + 5, read: () => new Uint8Array() }, NODE_UNZIP).catch(caught => caught) as ZipRefused;
    expect(large.message).toBe("The zip file is 4,294,967,300 bytes. The largest that can be opened is 4,294,967,295 bytes.");
  });

  it("refuses folders that differ only by capital letters", async () => {
    const error = await refused(rawZip([course, file("Media/a.txt"), file("media/b.txt")]));
    expect(error.reason).toBe("case");
    expect(error.message).toBe('The folders "Media" and "media" differ only by capital letters, so they would be one folder on Windows.');
    expect((await refused(rawZip([file("a/Sub/x.txt"), file("a/sub/y.txt")]))).message).toBe('The folders "a/Sub" and "a/sub" differ only by capital letters, so they would be one folder on Windows.');
    expect((await openZip(fromBytes(rawZip([file("media/a.txt"), file("media/b.txt"), file("other/Media.txt")])), NODE_UNZIP)).files.length).toBe(3);
  });

  it("refuses a file marked to run as another user, or as a device or a link by Windows' own marks", async () => {
    const unix = (mode: number) => ({ madeBy: (3 << 8) | 20, external: (mode << 16) >>> 0 });
    for (const [label, more] of [["setuid", unix(0o104755)], ["setgid", unix(0o102755)], ["sticky", unix(0o101755)], ["a Windows device", { external: 0x40 }], ["a Windows link", { external: 0x400 }], ["a volume label", { external: 0x08 }]] as const) {
      const error = await refused(rawZip([course, file("media/a.txt", "words", more)]));
      expect(error.reason, label).toBe("not-file");
    }
    // An ordinary file from either system opens: read-only, hidden and archive marks change nothing.
    for (const more of [unix(0o100644), unix(0o100755), { external: 0x20 }, { external: 0x23 }]) {
      expect((await openZip(fromBytes(rawZip([course, file("media/a.txt", "words", more)])), NODE_UNZIP)).files.length).toBe(2);
    }
  });

  it("refuses, in a sentence, when the bytes cannot be read at all", async () => {
    const data = rawZip([course, file("media/a.png", "picture")]);
    for (let failAt = 0; failAt < 4; failAt++) {
      let reads = 0;
      const source: ByteSource = { size: data.length, read: (at, length) => { if (reads++ === failAt) throw new Error("EIO: i/o error"); return data.subarray(at, at + length); } };
      let error: unknown;
      try {
        const opened = await openZip(source, NODE_UNZIP);
        for (const entry of opened.files) await opened.read(entry);
      } catch (caught) {
        error = caught;
      }
      expect(error, String(failAt)).toBeInstanceOf(ZipRefused);
      expect((error as ZipRefused).reason).toBe("read");
      expect((error as ZipRefused).message).toBe("The zip file could not be read from where it is kept.");
    }
    const never: ByteSource = { size: data.length, read: () => Promise.reject(new Error("gone")) };
    expect((await openZip(never, NODE_UNZIP).catch(caught => caught) as ZipRefused).reason).toBe("read");
  });
});

describe("checks that nothing else in these tests would miss", () => {
  it("does not read the list when the end record claims more files than the list could hold", async () => {
    const data = rawZip([course, file("a.txt")], { end: { count: 9, here: 9 } });
    const asked: [number, number][] = [];
    const source: ByteSource = { size: data.length, read: (at, length) => { asked.push([at, length]); return data.subarray(at, at + length); } };
    const error = await openZip(source, NODE_UNZIP).catch(caught => caught) as ZipRefused;
    expect(error.reason).toBe("directory");
    expect(asked).toHaveLength(1);
  });

  it("calls a zip64 extra field what it is", async () => {
    const zip64 = new Uint8Array([1, 0, 8, 0, 5, 0, 0, 0, 0, 0, 0, 0]);
    const error = await refused(rawZip([course, file("a.txt", "words", { extra: zip64 })]));
    expect(error.reason).toBe("zip64");
    expect(error.message).toBe('"a.txt" is in the form used for files over 4 GB (zip64), which cannot be opened here.');
    // Behind another extra field too.
    const behind = new Uint8Array([0x55, 0x54, 1, 0, 0, ...zip64]);
    expect((await refused(rawZip([course, file("a.txt", "words", { extra: behind })]))).reason).toBe("zip64");
    expect((await refused(rawZip([course, file("a.txt", "words", { extra: new Uint8Array([0x55, 0x54, 1, 0, 0]) })]))).reason).toBe("extra");
  });

  it("refuses bytes left over inside the list of files", async () => {
    // The end record says the list is six bytes longer than its two entries: everything else adds up.
    const error = await refused(rawZip([course, file("a.txt")], { afterList: new Uint8Array(6), end: { listSize: 46 * 2 + 18 + 5 + 6 } }));
    expect(error.reason).toBe("layout");
    expect(error.message).toBe("The zip file's list of files does not match the files in it.");
  });

  it("refuses a file whose own header says extra information follows it, when everything else agrees", async () => {
    const good = rawZip([course, file("a.txt")]);
    expect((await openZip(fromBytes(good), NODE_UNZIP)).files.length).toBe(2);
    // Byte 28 of a file's own header is the length of its extra information. Another reader would skip that many
    // bytes of the file and unpack something else.
    const error = await refused(patched(good, data => { data[28] = 2; }));
    expect(error.reason).toBe("disagrees");
  });
});

