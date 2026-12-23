/**
 * The zip writer that takes its files one at a time (zipStream in scripts/courses/package/zip.ts). Over the
 * repository's own courses it must give exactly the bytes the writer that holds everything gives, and it must never
 * ask for a file before the one in front of it has been handed on.
 */
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { coursePackages, NODE_ZIP, slideCoursePackages } from "../scripts/courses/export";
import { crc32, inPieces, zip, zipAsync, zipStream, type AsyncZipTools, type ZipEntry, type ZipSource } from "../scripts/courses/package/zip";
import { readSlideFile } from "../scripts/slides/page";

const FILES = join(process.cwd(), "tests/fixtures/slides/files");
const SLOW: AsyncZipTools = { deflate: async data => { await new Promise(resolve => setTimeout(resolve, 0)); return NODE_ZIP.deflate(data); }, crc32: NODE_ZIP.crc32 };
const text = (words: string) => new TextEncoder().encode(words);

async function joined(parts: AsyncIterable<Uint8Array>): Promise<Buffer> {
  const all: Buffer[] = [];
  for await (const part of parts) all.push(Buffer.from(part));
  return Buffer.concat(all);
}

/** Every course in the repository that the tests package, as the files of each zip. */
async function fixtures(): Promise<[string, ZipEntry[]][]> {
  const sets: [string, ZipEntry[]][] = [];
  for (const path of ["tests/fixtures/slides/example.slides.json", "docs/slide-courses/clear-team-check-ins.slides.json"]) {
    const made = await slideCoursePackages(readSlideFile(path), { media: [FILES], env: {} as NodeJS.ProcessEnv });
    sets.push([`${path} web`, made.web], [`${path} scorm`, made.scorm]);
  }
  const toolkit = coursePackages("equity-analysis-toolkit");
  sets.push(["equity-analysis-toolkit web", toolkit.web], ["equity-analysis-toolkit scorm", toolkit.scorm]);
  return sets;
}

describe("the zip writer that takes one file at a time", async () => {
  const sets = await fixtures();

  it("gives the same bytes as the writer that holds every file, for each course in the repository", async () => {
    expect(sets.length).toBe(6);
    for (const [label, entries] of sets) {
      const whole = Buffer.from(zip(entries, NODE_ZIP));
      expect(entries.length, label).toBeGreaterThan(10);
      // A list of files, as they are.
      expect((await joined(zipStream(entries, NODE_ZIP))).equals(whole), `${label}: a list`).toBe(true);
      // The same files, each read only when the writer reaches it.
      const lazy: ZipSource[] = entries.map(entry => ({ name: entry.name, data: async () => entry.data }));
      expect((await joined(zipStream(lazy, SLOW))).equals(whole), `${label}: read when reached`).toBe(true);
      // The same files arriving one at a time from somewhere that takes its time.
      const arriving = async function* () { for (const entry of entries) { await new Promise(resolve => setTimeout(resolve, 0)); yield entry; } };
      expect((await joined(zipStream(arriving(), NODE_ZIP))).equals(whole), `${label}: arriving one at a time`).toBe(true);
      expect((await joined(zipStream(entries.values(), NODE_ZIP))).equals(whole), `${label}: from an iterator`).toBe(true);
      // And the writer that waits for its compression still agrees.
      expect(Buffer.from(await zipAsync(entries, SLOW)).equals(whole), `${label}: zipAsync`).toBe(true);
    }
  });

  it("gives the same bytes whatever size of piece they are written in", async () => {
    const [, entries] = sets[1];
    const whole = Buffer.from(zip(entries, NODE_ZIP));
    for (const size of [1, 7, 4096, 64 * 1024, 4 * 1024 * 1024]) {
      const pieces: Uint8Array[] = [];
      for await (const piece of inPieces(zipStream(entries, NODE_ZIP), size)) pieces.push(piece.slice());
      expect(Buffer.concat(pieces).equals(whole), `pieces of ${size}`).toBe(true);
      expect(pieces.slice(0, -1).every(piece => piece.length === size), `pieces of ${size}`).toBe(true);
      expect(pieces.at(-1)!.length).toBeLessThanOrEqual(size);
    }
    // A piece that was handed on is never written over by the next.
    const kept: Uint8Array[] = [];
    for await (const piece of inPieces(zipStream(entries, NODE_ZIP), 4096)) kept.push(piece);
    expect(Buffer.concat(kept).equals(whole)).toBe(true);
    await expect(inPieces(zipStream(entries, NODE_ZIP), 0).next()).rejects.toThrow("at least one byte");
  });

  it("cuts plain lists of parts too, and closes what it reads from when the reader stops early", async () => {
    const parts = [text("abc"), text(""), text("defgh"), text("i")];
    const pieces: string[] = [];
    for await (const piece of inPieces(parts, 4)) pieces.push(Buffer.from(piece).toString());
    expect(pieces).toEqual(["abcd", "efgh", "i"]);
    let closed = false;
    const source = async function* () { try { for (;;) yield text("0123456789"); } finally { closed = true; } };
    for await (const piece of inPieces(source(), 4)) { expect(piece.length).toBe(4); break; }
    expect(closed).toBe(true);
  });

  it("asks for a file only when every file before it has been handed on", async () => {
    const events: string[] = [];
    const sources: ZipSource[] = ["a.mp3", "b.json", "c.mp3", "d.txt"].map(name => ({ name, data: async () => { events.push(`read ${name}`); return text(`the bytes of ${name}`.repeat(50)); } }));
    const tools: AsyncZipTools = { deflate: async data => { events.push("deflate"); return NODE_ZIP.deflate(data); }, crc32: NODE_ZIP.crc32 };
    for await (const part of zipStream(sources, tools)) events.push(`write ${part.length}`);
    const order = events.map(event => event.split(" ")[0]).join(" ");
    // Each file is read, packed and written before the next is read; the list of files comes last.
    expect(order).toBe("read write write read deflate write write read write write read deflate write write write");
    expect(events.filter(event => event.startsWith("read"))).toEqual(["read a.mp3", "read b.json", "read c.mp3", "read d.txt"]);
    // Nothing is read until the first part is asked for.
    const untouched: string[] = [];
    const stream = zipStream([{ name: "a.txt", data: () => { untouched.push("read"); return text("x"); } }], NODE_ZIP);
    expect(untouched).toEqual([]);
    await stream.next();
    expect(untouched).toEqual(["read"]);
  });

  it("stores a file when asked to, whatever its name, and otherwise lets the name decide", async () => {
    const data = text("WEBVTT\n\n00:00.000 --> 00:02.000\nWords that would pack well well well well well well.\n");
    const method = (zipped: Uint8Array, at = 0) => zipped[at + 8] | (zipped[at + 9] << 8);
    const byName = await joined(zipStream([{ name: "media/a.vtt", data }], NODE_ZIP));
    const asAsked = await joined(zipStream([{ name: "media/a.vtt", data, stored: true }], NODE_ZIP));
    expect(method(byName)).toBe(8);
    expect(method(asAsked)).toBe(0);
    expect(asAsked.includes(Buffer.from(data))).toBe(true);
    expect(method(await joined(zipStream([{ name: "a.mp3", data, stored: false }], NODE_ZIP)))).toBe(8);
    // The writers that hold everything take the same request and give the same bytes.
    expect(Buffer.from(zip([{ name: "media/a.vtt", data, stored: true }], NODE_ZIP)).equals(asAsked)).toBe(true);
    expect(Buffer.from(await zipAsync([{ name: "media/a.vtt", data, stored: true }], SLOW)).equals(asAsked)).toBe(true);
    expect(Buffer.from(zip([{ name: "media/a.vtt", data }], NODE_ZIP)).equals(byName)).toBe(true);
  });

  it("refuses the names the other writers refuse, in the same words", async () => {
    for (const name of ["a\\b", "/a", "../a", "a//b", "a b"]) {
      await expect(joined(zipStream([{ name, data: text("") }], NODE_ZIP)), name).rejects.toThrow(`"${name}" is not a safe file name for a course package.`);
      expect(() => zip([{ name, data: text("") }], NODE_ZIP), name).toThrow(`"${name}" is not a safe file name for a course package.`);
    }
    await expect(joined(zipStream([{ name: "a", data: text("") }, { name: "A", data: text("") }], NODE_ZIP))).rejects.toThrow('Two files in the package are named "A".');
  });

  it("checks a whole list before it reads or writes anything, and a stream of files as each arrives", async () => {
    let read = 0;
    const good = (name: string): ZipSource => ({ name, data: () => { read++; return text(name); } });
    const parts: Uint8Array[] = [];
    await expect((async () => { for await (const part of zipStream([good("a.txt"), good("b.txt"), good("a.txt")], NODE_ZIP)) parts.push(part); })()).rejects.toThrow("Two files");
    expect([read, parts.length]).toEqual([0, 0]);
    const arriving = async function* () { yield good("a.txt"); yield good("b.txt"); yield good("a.txt"); };
    await expect((async () => { for await (const part of zipStream(arriving(), NODE_ZIP)) parts.push(part); })()).rejects.toThrow("Two files");
    expect(read).toBe(2);
  });

  it("stops at 4 GB in the same words, having held one file at a time", async () => {
    // One 64 MB file handed over 65 times under different names: 4.06 GB of zip, never more than 64 MB held.
    const block = new Uint8Array(64 * 1024 * 1024);
    const checksum = NODE_ZIP.crc32(block);
    const tools = { deflate: NODE_ZIP.deflate, crc32: () => checksum };
    const many = function* () { for (let i = 0; i < 65; i++) yield { name: `media/r${i}.mp3`, data: block }; };
    let written = 0;
    await expect((async () => { for await (const part of zipStream(many(), tools)) written += part.length; })()).rejects.toThrow("A course package can be at most 4 GB.");
    expect(written).toBeGreaterThan(4 * 1000 * 1000 * 1000);
    expect(written).toBeLessThanOrEqual(0xffffffff);
  });

  it("has a checksum of its own for where there is no zlib", () => {
    for (const words of ["", "a", "The quick brown fox", "x".repeat(70000)]) expect(crc32(text(words))).toBe(NODE_ZIP.crc32(text(words)) >>> 0);
  });

  it("refuses, in a sentence, a file that is not handed over as bytes", async () => {
    for (const [label, data] of [["text", "words"], ["nothing", undefined], ["a list of numbers", [1, 2, 3]], ["a buffer", new ArrayBuffer(4)], ["nothing, later", () => undefined], ["text, later", async () => "words"]] as [string, unknown][]) {
      const parts: Uint8Array[] = [];
      const run = (async () => { for await (const part of zipStream([{ name: "a.txt", data: text("first") }, { name: "media/b.vtt", data } as ZipSource], NODE_ZIP)) parts.push(part); })();
      await expect(run, label).rejects.toThrow('The file "media/b.vtt" was not given as bytes, so the zip cannot be made.');
    }
    expect(() => zip([{ name: "a.txt", data: "words" as unknown as Uint8Array }], NODE_ZIP)).toThrow('The file "a.txt" was not given as bytes, so the zip cannot be made.');
    await expect(zipAsync([{ name: "a.txt", data: undefined as unknown as Uint8Array }], { deflate: async data => NODE_ZIP.deflate(data), crc32: NODE_ZIP.crc32 })).rejects.toThrow("was not given as bytes");
    // Bytes from another place a page can have them (a Node Buffer, a view from another window) are still bytes.
    expect((await joined(zipStream([{ name: "a.txt", data: Buffer.from("words") }], NODE_ZIP))).length).toBeGreaterThan(22);
  });

  it("refuses one file of 4 GB or more, and a list of files that would start at the last byte a zip can name", async () => {
    // Stand-ins for lengths no test can hold: bytes that say they are longer than they are.
    const sized = (length: number) => new Proxy(new Uint8Array(8), { get: (target, key) => key === "length" ? length : Reflect.get(target, key, target) });
    const tools = { deflate: () => new Uint8Array(5), crc32: () => 0 };
    for (const length of [0xffffffff, 2 ** 32 + 5]) {
      await expect(joined(zipStream([{ name: "a.json", data: sized(length), stored: false }], tools)), String(length)).rejects.toThrow("A course package can be at most 4 GB.");
    }
    // Files that end exactly where the list would have to start at 0xffffffff: the mark a zip uses for "look elsewhere".
    const name = "a.bin", packed = sized(0xffffffff - 30 - name.length);
    await expect(joined(zipStream([{ name, data: new Uint8Array(1), stored: false }], { deflate: () => packed, crc32: () => 0 }))).rejects.toThrow("A course package can be at most 4 GB.");
  });

  it("counts files that arrive one at a time, and stops past the most a zip of this kind can list", async () => {
    const empty = new Uint8Array();
    const tools = { deflate: () => empty, crc32: () => 0 };
    const many = (count: number) => function* () { for (let i = 0; i < count; i++) yield { name: `f${i}`, data: empty, stored: true }; };
    let parts = 0;
    for await (const part of zipStream(many(65_534)(), tools)) parts += part.length ? 1 : 0;
    expect(parts).toBe(65_535);
    await expect((async () => { for await (const part of zipStream(many(65_535)(), tools)) void part; })()).rejects.toThrow("A course package holds at most 65,534 files; this one has more.");
  });
});
