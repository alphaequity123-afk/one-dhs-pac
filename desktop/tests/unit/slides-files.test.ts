import { createHash } from "node:crypto";
import { closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, rmSync, writeFileSync, writeSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { WORDS } from "@/lib/slides/builder-words";
import { fileText, newCourse } from "@/lib/slides/draft";
import { LIMITS } from "@/lib/slides/file-types";
import type { SlideCourse } from "@/lib/slides/schema";
import { mp4 } from "@/tests/fixtures/slides/mp4";
import { disk, writer } from "../../main/atomic";
import { Refused } from "../../main/validate";
import { slideFiles, type Limits } from "../../slides/main/slide-files";
import { slideFolder, SLIDES } from "../../slides/main/slide-store";
import * as check from "../../slides/main/validate";
import type { SlideAdded } from "../../slides/shared/bridge";
import { failure, filesWith, NO_WAITS, scratch } from "./help";

// A slide course's own files: each is copied into the course's folder a part at a time, checked by what it really
// holds, and named by the SHA-256 of its bytes. The whole of a file is read only where the rules for its kind need
// it, and never more than its kind may hold.
const folder = scratch();
const sha = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const png = (width: number, height: number, more = 40) => { const bytes = Buffer.alloc(24 + more, 7); bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]); bytes.writeUInt32BE(width, 16); bytes.writeUInt32BE(height, 20); return new Uint8Array(bytes); };
const pdf = (words = "one page") => new TextEncoder().encode(`%PDF-1.7\n${words}\n%%EOF\n`);
const srt = new TextEncoder().encode("1\n00:00:01,000 --> 00:00:03,500\nGood morning.\n\n2\n00:00:04,000 --> 00:00:06,000\nThank you for coming.\n");

/** A courses folder with one course kept in it, and the course's files. */
async function kept(limits?: Limits, change: (course: SlideCourse) => void = () => undefined) {
  const root = folder(), store = slideFolder(root, disk, NO_WAITS), course = newCourse("Meeting a new colleague");
  change(course);
  await store.start(check.slideFile(fileText(course)));
  const files = slideFiles(store, disk, NO_WAITS, limits), at = join(root, SLIDES, course.id);
  /** Adds a file as the page does: its name and size, then its bytes in parts. */
  const add = async (name: string, bytes: Uint8Array, wanted?: Parameters<typeof files.begin>[3], part = 1000): Promise<SlideAdded> => {
    const adding = await files.begin(course.id, name, bytes.length, wanted);
    for (let from = 0; from < bytes.length; from += part) if (!await adding.write(bytes.subarray(from, from + part))) break;
    return adding.end();
  };
  return { root, store, course, files, at, add, names: (part: string) => existsSync(join(at, part)) ? readdirSync(join(at, part)).sort() : [] };
}
const refused = (problem: string): SlideAdded => ({ ok: false, why: "refused", problems: [problem] });

describe("a file added to a slide course", () => {
  it("is kept under the SHA-256 of its bytes, with what it is, and listed without being read again", async () => {
    const { course, files, at, add, names } = await kept(), bytes = png(640, 480), name = `${sha(bytes)}.png`;
    const item = { src: `bucket:${name}`, kind: "picture", type: "image/png", bytes: bytes.length, width: 640, height: 480, title: "Two people at a table.PNG" };
    expect(await add("Two people at a table.PNG", bytes)).toEqual({ ok: true, item });
    expect(names("files")).toEqual([name]);
    expect(names("about")).toEqual([`${name}.json`]);
    expect([...readFileSync(join(at, "files", name))]).toEqual([...bytes]);
    const unread = slideFiles(slideFolder(join(at, "..", ".."), filesWith({ readFile: (async (path: string) => { if (String(path).includes(`${join("files", name)}`)) throw failure("EIO"); return disk.readFile(path); }) as typeof disk.readFile }), NO_WAITS));
    expect(await unread.list(course.id)).toEqual([item]);
    expect(await files.list("abcd1234ef")).toEqual([]);
  });

  it("is each kind a slide course takes: a recording with its length, a document under its title, captions as WebVTT", async () => {
    const { course, files, at, add } = await kept();
    const spoken = mp4("M4A ", "soun");
    expect(await add("Welcome.m4a", spoken)).toEqual({ ok: true, item: { src: `bucket:${sha(spoken)}.m4a`, kind: "audio", type: "audio/mp4", bytes: spoken.length, seconds: 2.5, title: "Welcome.m4a" } });
    expect(await add("visit_check-list.pdf", pdf())).toEqual({ ok: true, item: { src: `bucket:${sha(pdf())}.pdf`, kind: "document", type: "application/pdf", bytes: pdf().length, title: "visit check list" } });
    const captions = await add("Welcome.srt", srt);
    if (!captions.ok) throw new Error("not added");
    expect(captions.item).toMatchObject({ kind: "captions", type: "text/vtt", title: "Welcome.srt" });
    const name = captions.item.src.slice("bucket:".length), words = readFileSync(join(at, "files", name), "utf8");
    expect(name).toBe(`${sha(new TextEncoder().encode(words))}.vtt`);
    expect(words.startsWith("WEBVTT")).toBe(true);
    expect(captions.item.bytes).toBe(Buffer.byteLength(words));
    expect(await files.captions(course.id, name)).toBe(words);
    expect(await files.captions(course.id, `${"0".repeat(64)}.vtt`)).toBeNull();
    // Only captions are given as text.
    await expect(files.captions(course.id, `${sha(pdf())}.pdf`)).rejects.toBeInstanceOf(Refused);
    expect((await files.list(course.id)).map(item => item.kind).sort()).toEqual(["audio", "captions", "document"]);
  });

  it("is a recording when a phone made it and calls it an MP4, and a film is not one, whatever it is called", async () => {
    const { course, files, add, names } = await kept(), phone = mp4("mp42", "soun"), film = mp4("mp42", "vide", "soun");
    expect(await add("Voice 001.m4a", phone, ["audio"])).toEqual({ ok: true, item: { src: `bucket:${sha(phone)}.m4a`, kind: "audio", type: "audio/mp4", bytes: phone.length, seconds: 2.5, title: "Voice 001.m4a" } });
    expect(await add("Voice 002.m4a", film, ["audio"])).toEqual(refused(WORDS.uploads.refusedType));
    // Only a recording can be told by its end: a page that asks for pictures, and a film by its own name, are answered at once.
    for (const [name, wanted] of [["Voice 001.m4a", "picture"], ["A film.mp4", "audio"]] as const) {
      const adding = await files.begin(course.id, name, phone.length, [wanted]);
      expect(await adding.write(phone.subarray(0, 5000)), name).toBe(false);
      expect(await adding.end()).toEqual(refused(WORDS.uploads.refusedType));
    }
    // No more of it is taken than a recording may hold.
    const long = await files.begin(course.id, "All day.m4a", LIMITS.audio + 1);
    expect(await long.write(phone.subarray(0, 5000))).toBe(false);
    expect(await long.end()).toEqual(refused(WORDS.uploads.tooLarge("Recording", "60 MB")));
    expect(names("files")).toEqual([`${sha(phone)}.m4a`]);
  });

  it("is kept once however often it is added, and a file brought by a sync program is listed by its name alone", async () => {
    const { course, files, at, add, names } = await kept(), bytes = png(4, 3);
    const first = await add("One.png", bytes), again = await add("The same picture.png", bytes);
    expect(first.ok && again.ok && again.item.src).toBe(first.ok && first.item.src);
    expect(names("files").length).toBe(1);
    const brought = pdf("brought from another computer");
    writeFileSync(join(at, "files", `${sha(brought)}.pdf`), brought);
    writeFileSync(join(at, "files", "notes.txt"), "x");
    expect((await files.list(course.id)).find(item => item.kind === "document")).toEqual({ src: `bucket:${sha(brought)}.pdf`, kind: "document", type: "application/pdf", bytes: brought.length });
    expect((await files.list(course.id)).length).toBe(2);
  });

  it("is refused in one plain sentence, and nothing is left behind, when it is not a file a slide course takes", async () => {
    const { add, names } = await kept();
    expect(await add("Empty.png", new Uint8Array())).toEqual(refused(WORDS.uploads.empty));
    expect(await add("Program.exe", new TextEncoder().encode("MZ this is a program"))).toEqual(refused(WORDS.uploads.refusedType));
    expect(await add("Photo.png", new TextEncoder().encode("only words, whatever it is called"))).toEqual(refused(WORDS.uploads.refusedType));
    expect(await add("Photo.pdf", png(4, 3))).toEqual(refused(WORDS.uploads.refusedName("Photo.pdf", "picture (PNG)")));
    // An ordinary zip is not a document, however long it is.
    expect(await add("Things.docx", new Uint8Array([0x50, 0x4b, 3, 4, ...new Uint8Array(9000)]))).toEqual(refused(WORDS.uploads.refusedType));
    // A kind the page did not ask for.
    expect(await add("Photo.png", png(4, 3), ["audio", "captions"])).toEqual(refused(WORDS.uploads.refusedType));
    expect(names("files")).toEqual([]);
    expect(names("about")).toEqual([]);
  });

  it("is refused as too large as soon as that is known: no more of it is taken, and none of it is kept", async () => {
    const { course, files, add, names } = await kept();
    const tooLarge = refused(WORDS.uploads.tooLarge("Picture", "15 MB"));
    // The page says how large the file is: the first part says what it is, and the rest is not wanted.
    const adding = await files.begin(course.id, "Large.png", LIMITS.picture + 1);
    expect(await adding.write(png(4, 3, 5000))).toBe(false);
    expect(await adding.write(png(4, 3))).toBe(false);
    expect(names("files")).toEqual([]);
    expect(await adding.end()).toEqual(tooLarge);
    // A file that is larger than it was said to be is stopped where it passes the most its kind may hold.
    const lying = await files.begin(course.id, "Large.png", 100);
    const part = png(4, 3, 4 * 1024 * 1024);
    let taken = 0;
    while (await lying.write(part)) taken += part.length;
    expect(taken).toBeLessThanOrEqual(LIMITS.picture);
    expect(await lying.end()).toEqual(tooLarge);
    expect(await add("Notes.pdf", pdf("x".repeat(3000)), undefined, 500)).toMatchObject({ ok: true });
    expect(names("files").length).toBe(1);
  });

  it("is added only to a course that is kept here, also when the course is deleted while the file is still coming", async () => {
    const { store, course, files, names } = await kept();
    await expect(files.begin("abcd1234ef", "Photo.png", 64)).rejects.toBeInstanceOf(Refused);
    const adding = await files.begin(course.id, "Photo.png", 64);
    await adding.write(png(4, 3));
    await store.remove(course.id, false);
    expect(await adding.end()).toEqual(refused("This course is not kept here any more, so the file was not added."));
    expect(names("files")).toEqual([]);
    await expect(files.begin(course.id, "Photo.png", 64)).rejects.toBeInstanceOf(Refused);
  });

  it("that is stopped part-way leaves nothing, and one that cannot be written says so by failing", async () => {
    const { root, course, files, names } = await kept();
    const adding = await files.begin(course.id, "Photo.png", 5000);
    await adding.write(png(4, 3, 2000));
    expect(names("files").length).toBe(1);
    await adding.cancel();
    expect(names("files")).toEqual([]);
    const failing = slideFiles(slideFolder(root, filesWith({ rename: async () => { throw failure("ENOSPC"); } }), NO_WAITS), filesWith({ rename: async () => { throw failure("ENOSPC"); } }), NO_WAITS);
    const full = await failing.begin(course.id, "Notes.pdf", pdf().length);
    await full.write(pdf());
    await expect(full.end()).rejects.toMatchObject({ code: "ENOSPC" });
    expect(names("files")).toEqual([]);
    expect(await files.list(course.id)).toEqual([]);
  });
});

describe("a file copied from where the person chose it", () => {
  it("is read a part at a time, checked and kept as any other; the file it was copied from is not changed", async () => {
    const { store, course, files, names } = await kept(), from = folder(), bytes = png(1200, 800, 3_000_000), path = join(from, "Team photo.png");
    writeFileSync(path, bytes);
    expect(await files.copyFrom(course.id, path)).toEqual({ ok: true, item: { src: `bucket:${sha(bytes)}.png`, kind: "picture", type: "image/png", bytes: bytes.length, width: 1200, height: 800, title: "Team photo.png" } });
    expect(names("files")).toEqual([`${sha(bytes)}.png`]);
    expect(sha(readFileSync(path))).toBe(sha(bytes));
    expect(readdirSync(from)).toEqual(["Team photo.png"]);
    // A folder, or a file that has gone, is not a file to add.
    mkdirSync(join(from, "Folder.png"));
    expect(await files.copyFrom(course.id, join(from, "Folder.png"))).toEqual(refused(WORDS.uploads.refusedType));
    expect(await files.copyFrom(course.id, join(from, "gone.png"))).toEqual(refused("That file could not be read. It may have been moved or deleted. Choose it again."));
    // Too large is known from the file's size: its first part says what it is, and no more of it is read or copied.
    const large = join(from, "Large.png"), out = openSync(large, "w");
    writeSync(out, png(4, 3));
    writeSync(out, new Uint8Array(1), 0, 1, LIMITS.picture);
    closeSync(out);
    let read = 0;
    const counting = filesWith({ open: (async (...args: Parameters<typeof disk.open>) => {
      const handle = await disk.open(...args), plain = handle.read.bind(handle);
      if (args[0] === large) handle.read = (async (...parts: unknown[]) => { const got = await (plain as (...values: unknown[]) => Promise<{ bytesRead: number }>)(...parts); read += got.bytesRead; return got; }) as typeof handle.read;
      return handle;
    }) as typeof disk.open });
    expect(await slideFiles(store, counting, NO_WAITS).copyFrom(course.id, large)).toEqual(refused(WORDS.uploads.tooLarge("Picture", "15 MB")));
    expect(read).toBeGreaterThan(0);
    expect(read).toBeLessThanOrEqual(1024 * 1024);
    expect(names("files")).toEqual([`${sha(bytes)}.png`]);
  });
});

describe("taking a file of a slide course away", () => {
  it("is refused while the course as it is kept, a kept version or a published version names it; then it goes, with what it is", async () => {
    const bytes = png(640, 480), name = `${sha(bytes)}.png`;
    const { store, course, files, add, names } = await kept(undefined, made => { made.media.push({ id: "pictureitem1", kind: "picture", src: `bucket:${name}`, type: "image/png", bytes: bytes.length, width: 640, height: 480, alt: "Two people at a table." }); });
    await add("Photo.png", bytes);
    const spare = await add("Spare.png", png(8, 6));
    if (!spare.ok) throw new Error("not added");
    const opened = (await store.open(course.id))!;
    await store.keepVersion(course.id, { name: "With the picture" });
    await store.publish(check.slideFile(opened.file), 1);
    const without = structuredClone(course);
    without.media = [];
    await store.put(check.slideFile(fileText(without)), opened.print, false);
    // The course no longer names it; the version and the published version still do.
    expect(await files.remove(course.id, name)).toBe(false);
    const [version] = await store.listVersions(course.id);
    await store.removeVersion(course.id, version.time);
    expect(await files.remove(course.id, name)).toBe(false);
    expect(names("files").length).toBe(2);
    // A file nothing names goes; so would this one, but a copy put aside still names it.
    expect(await files.remove(course.id, spare.item.src.slice("bucket:".length), async () => new Set([spare.item.src.slice("bucket:".length)]))).toBe(false);
    expect(await files.remove(course.id, spare.item.src.slice("bucket:".length))).toBe(true);
    expect(names("files")).toEqual([name]);
    expect(names("about")).toEqual([`${name}.json`]);
    expect(await files.remove(course.id, spare.item.src.slice("bucket:".length))).toBe(true);
  });

  it("is refused, and nothing is removed, when a version cannot be read to see whether it names the file", async () => {
    const { root, store, course, add, names } = await kept(), added = await add("Photo.png", png(4, 3));
    if (!added.ok) throw new Error("not added");
    await store.keepVersion(course.id, {});
    const held = filesWith({ readFile: (async (path: string) => { if (String(path).includes("versions")) throw failure("EBUSY"); return disk.readFile(path); }) as typeof disk.readFile });
    await expect(slideFiles(slideFolder(root, held, NO_WAITS), held, NO_WAITS).remove(course.id, added.item.src.slice("bucket:".length))).rejects.toMatchObject({ code: "EBUSY" });
    expect(names("files").length).toBe(1);
  });
});

describe("a file put in place under a name known only at its end", () => {
  it("takes the name given as it ends, in the same folder, and leaves no other file", async () => {
    const at = folder(), out = await writer(join(at, "adding"), disk, NO_WAITS);
    await out.write("the bytes of a file");
    expect(readdirSync(at).length).toBe(1);
    await out.end("named-at-the-end.txt");
    expect(readdirSync(at)).toEqual(["named-at-the-end.txt"]);
    expect(readFileSync(join(at, "named-at-the-end.txt"), "utf8")).toBe("the bytes of a file");
  });
});

// A stand-in of 300 MB, copied through the same path as any document: run by hand (SLIDES_LARGE_COPY=1), because it
// writes 600 MB to the disk. It says how much memory the copy took at its most.
describe.skipIf(!process.env.SLIDES_LARGE_COPY)("a very large file", () => {
  it("is copied and named without being held in memory", async () => {
    const MB = 1024 * 1024, size = 300 * MB, from = process.env.SLIDES_LARGE_COPY!, path = join(from, "large.pdf");
    mkdirSync(from, { recursive: true });
    const hash = createHash("sha256"), out = openSync(path, "w"), part = Buffer.alloc(MB, 0x20);
    part.write("%PDF-1.7\n");
    for (let at = 0; at < size; at += MB) { writeSync(out, part); hash.update(part); }
    closeSync(out);
    const { course, files, names, root } = await kept({ ...LIMITS, document: 400 * MB });
    global.gc?.();
    const before = process.memoryUsage().rss;
    let most = before;
    const watch = setInterval(() => { most = Math.max(most, process.memoryUsage().rss); }, 5);
    const added = await files.copyFrom(course.id, path);
    clearInterval(watch);
    most = Math.max(most, process.memoryUsage().rss);
    rmSync(path);
    expect(added).toMatchObject({ ok: true, item: { src: `bucket:${hash.digest("hex")}.pdf`, bytes: size } });
    expect(names("files").length).toBe(1);
    rmSync(root, { recursive: true, force: true });
    // The measurement is left beside the folder that was named, for whoever ran this to read.
    writeFileSync(`${from}.txt`, `300 MB copy: memory in use before ${Math.round(before / MB)} MB, at most ${Math.round(most / MB)} MB during the copy (${Math.round((most - before) / MB)} MB more).\n`);
    expect(most - before).toBeLessThan(64 * MB);
  }, 600_000);
});
