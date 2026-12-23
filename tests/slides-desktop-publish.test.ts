/**
 * Publishing a slide course where there is no server (lib/slides/publish.ts): the checks, the slide numbers kept from
 * earlier versions, and both packages. What it makes is compared, byte for byte, with what the website makes for the
 * same version (lib/slides/server/packages.ts) and with what the command line writes (scripts/courses/export.ts).
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { crc32, deflateRawSync, inflateRawSync } from "node:zlib";
import { afterAll, describe, expect, it, vi } from "vitest";
import { WORDS } from "../lib/slides/builder-words";
import { runChecks } from "../lib/slides/checks";
import { apply, allSlides, fileText } from "../lib/slides/draft";
import { keepPublishedNumbers } from "../lib/slides/ids";
import type { MediaSources } from "../lib/slides/media-files";
import { APPLICATIONS, courseFile, FILE_USES, packageVersion, PIECE_BYTES, PUBLISH_WORDS, publishSlideCourse, readyToPublish, type PackageFile, type ReadFile } from "../lib/slides/publish";
import type { MediaItem, SlideCourse, SlideCourseFile } from "../lib/slides/schema";
import { buildPackage, SITE, versionFile } from "../lib/slides/server/packages";
import { DSD_PUBLIC_ADDRESS } from "../lib/site-origins";
import { exportSlides } from "../scripts/courses/export";
import { mediaWithFiles, packageNames, slidePackages, slidePackageSources, SLIDE_KIT, type SlideKit, type SlideKitName } from "../scripts/courses/package/slides";
import { zipAsync, zipStream, type AsyncZipTools } from "../scripts/courses/package/zip";
import { readSlideFile } from "../scripts/slides/page";
import { cleanCourse, problemCourse } from "./fixtures/slides/check-courses";

vi.mock("server-only", () => ({}));

const PUBLIC = join(process.cwd(), "public");
const FILES = join(process.cwd(), "tests/fixtures/slides/files");
const work = mkdtempSync(join(tmpdir(), "slide-publish-"));
afterAll(() => rmSync(work, { recursive: true, force: true }));

/** The compression the website and the command line use, so the zips can be compared byte for byte. */
const NODE_TOOLS: AsyncZipTools = { deflate: async data => deflateRawSync(data, { level: 9 }), crc32: data => crc32(data) };
const sha = (data: Uint8Array) => createHash("sha256").update(data).digest("hex");
const fixed = async (address: string) => existsSync(join(PUBLIC, address)) ? new Uint8Array(readFileSync(join(PUBLIC, address))) : undefined;

/** A published file's bytes, joined. */
async function bytesOf(file: PackageFile): Promise<Uint8Array> {
  const parts: Uint8Array[] = [];
  for await (const part of file.data()) parts.push(part.slice());
  return new Uint8Array(Buffer.concat(parts));
}
const fileOf = (files: PackageFile[], kind: PackageFile["kind"]) => files.find(file => file.kind === kind)!;

/** The files of a zip, by name, read from its list of files. */
function unzipped(data: Uint8Array): Map<string, Buffer> {
  const zip = Buffer.from(data), found = new Map<string, Buffer>();
  const end = zip.length - 22, count = zip.readUInt16LE(end + 10);
  let at = zip.readUInt32LE(end + 16);
  for (let i = 0; i < count; i++) {
    const method = zip.readUInt16LE(at + 10), packed = zip.readUInt32LE(at + 20), nameLength = zip.readUInt16LE(at + 28), local = zip.readUInt32LE(at + 42);
    const name = zip.toString("utf8", at + 46, at + 46 + nameLength);
    const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
    const body = zip.subarray(start, start + packed);
    found.set(name, method === 0 ? body : inflateRawSync(body));
    at += 46 + nameLength + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
  }
  return found;
}

/**
 * A course with nothing that stops publishing, whose recording and one captions file are the author's own: the course
 * names them "bucket:<sha256>.<ending>", and they are kept in a folder under those names.
 */
function ownCourse(): { course: SlideCourse; folder: string; own: Map<string, Uint8Array> } {
  const folder = join(work, "own");
  mkdirSync(folder, { recursive: true });
  const course = cleanCourse();
  const own = new Map<string, Uint8Array>();
  const keep = (item: MediaItem, data: Uint8Array, ending: string) => {
    const name = `${sha(data)}.${ending}`;
    writeFileSync(join(folder, name), data);
    own.set(`bucket:${name}`, data);
    item.src = `bucket:${name}`;
    item.bytes = data.length;
  };
  keep(course.media.find(item => item.id === "maudio0001")!, new Uint8Array(readFileSync(join(PUBLIC, "audio/organizational-culture/c1.mp3"))), "mp3");
  const captions = course.media.find(item => item.id === "mcaption02")!;
  delete captions.cues;
  keep(captions, new TextEncoder().encode("WEBVTT\n\n00:00.000 --> 00:10.416\nChoose a time that works for the people\nwho most need to be there.\n"), "vtt");
  return { course, folder, own };
}

/** Reads a course's files as the application would: own files by their bucket name, the rest from the program's files. */
const reader = (own: Map<string, Uint8Array>, asked: string[] = []): ReadFile => async item => {
  asked.push(item.src!);
  if (own.has(item.src!)) return own.get(item.src!);
  for (const base of [PUBLIC, FILES]) {
    const path = resolve(base, `.${item.src}`);
    if (item.src!.startsWith("/") && path.startsWith(base) && existsSync(path)) return new Uint8Array(readFileSync(path));
  }
  return undefined;
};

/** What the website keeps and serves for a version: the stored document, and each download made from it. */
async function website(course: SlideCourse, earlier: unknown[], sources: MediaSources) {
  const kept = keepPublishedNumbers(course, earlier.map(document => (document as SlideCourseFile).course));
  const document = JSON.parse(fileText(kept));
  const file = versionFile(document)!;
  const made: Record<"web" | "scorm", Uint8Array> = { web: new Uint8Array(), scorm: new Uint8Array() };
  for (const kind of ["web", "scorm"] as const) {
    const built = await buildPackage(file, kind, sources);
    if (!built.ok) throw new Error(`missing: ${built.missing.join(", ")}`);
    made[kind] = built.data;
  }
  return { document, made };
}

/** The text a course is published as, when nothing was published before. */
const readyText = (course: SlideCourse) => {
  const ready = readyToPublish(course);
  if (!ready.ok) throw new Error("not ready");
  return ready.text;
};

const change = (course: SlideCourse, ...changes: Parameters<typeof apply>[1][]) => changes.reduce((current, next) => {
  const applied = apply(current, next);
  if (!applied.ok) throw new Error(applied.problem);
  return applied.course;
}, course);

describe("publishing a slide course without a server", () => {
  it("stops on an item that stops publishing, in the words the website gives, and reads no file", async () => {
    const course = problemCourse();
    const stops = runChecks(course).filter(item => item.stops);
    expect(stops.length).toBe(3);
    const ready = readyToPublish(course);
    expect(ready).toEqual({ ok: false, stage: "check", problems: stops.map(item => `${item.where}: ${item.words}`), stops: stops.map(item => item.key) });
    const asked: string[] = [];
    const published = await publishSlideCourse({ course, earlier: [], number: 1, read: reader(new Map(), asked), fixed, zip: NODE_TOOLS });
    expect(published.ok).toBe(false);
    expect(asked).toEqual([]);
  });

  it("makes the web copy and the TrainLink file byte for byte as the website does for version 1", async () => {
    const { course, folder, own } = ownCourse();
    const published = await publishSlideCourse({ course, earlier: [], number: 1, read: reader(own), fixed, zip: NODE_TOOLS });
    if (!published.ok) throw new Error(JSON.stringify(published));
    const site = await website(course, [], { folders: [folder], publicFolder: PUBLIC, bucket: null });
    // The kept version is the text the website keeps, and both downloads are the same bytes.
    expect(published.number).toBe(1);
    expect(published.renumbered).toBe(0);
    expect(JSON.parse(published.text)).toEqual(site.document);
    expect(published.text).toBe(fileText(course));
    for (const kind of ["web", "scorm"] as const) {
      const file = fileOf(published.files, kind);
      expect(file.name).toBe(packageNames(course)[kind]);
      expect(sha(await bytesOf(file)), kind).toBe(sha(site.made[kind]));
      expect(file.use).toBe(FILE_USES[kind]);
    }
    expect(published.files.map(file => file.kind).slice(0, 2)).toEqual(["web", "scorm"]);
  });

  it("keeps each slide's number from the versions before, and still matches the website for version 2", async () => {
    const { course, folder, own } = ownCourse();
    const sources = { folders: [folder], publicFolder: PUBLIC, bucket: null };
    // Version 1 has a third slide. The draft then goes back to two slides (Undo) and another third slide is added:
    // it would take the number version 1 gave a different slide.
    const first = change(course, { do: "add-slide", design: "title-and-text", after: allSlides(course)[1].id });
    const one = await publishSlideCourse({ course: first, earlier: [], number: 1, read: reader(own), fixed, zip: NODE_TOOLS });
    if (!one.ok) throw new Error(JSON.stringify(one));
    const second = change(course, { do: "add-slide", design: "title-and-text", after: allSlides(course)[1].id });
    expect(allSlides(second)[2].number).toBe(allSlides(first)[2].number);
    expect(allSlides(second)[2].id).not.toBe(allSlides(first)[2].id);

    const earlier = [JSON.parse(one.text)];
    const two = await publishSlideCourse({ course: second, earlier, number: 2, read: reader(own), fixed, zip: NODE_TOOLS });
    if (!two.ok) throw new Error(JSON.stringify(two));
    expect(two.renumbered).toBe(1);
    expect(allSlides(two.course)[2].number).toBe(allSlides(first)[2].number + 1);
    expect(allSlides(two.course).slice(0, 2).map(slide => slide.number)).toEqual(allSlides(first).slice(0, 2).map(slide => slide.number));
    const site = await website(second, earlier, sources);
    expect(JSON.parse(two.text)).toEqual(site.document);
    for (const kind of ["web", "scorm"] as const) expect(sha(await bytesOf(fileOf(two.files, kind))), kind).toBe(sha(site.made[kind]));
    // A version that cannot be read gives no numbers and stops nothing.
    const loose = await publishSlideCourse({ course: second, earlier: [null, "words", { course: { nextNumber: "x" } }, ...earlier], number: 5, read: reader(own), fixed, zip: NODE_TOOLS });
    expect(loose.ok && loose.text).toBe(two.text);
  });

  it("packages a kept version as the website's downloads and the command line do", async () => {
    const example = readSlideFile("tests/fixtures/slides/example.slides.json");
    const packaged = await packageVersion({ file: example, read: reader(new Map()), fixed, zip: NODE_TOOLS });
    if (!packaged.ok) throw new Error(JSON.stringify(packaged));
    const out = join(work, "dist");
    const written = await exportSlides("tests/fixtures/slides/example.slides.json", { out, media: [FILES], env: {} as NodeJS.ProcessEnv });
    for (const [index, kind] of (["web", "scorm"] as const).entries()) {
      const mine = await bytesOf(fileOf(packaged.files, kind));
      const built = await buildPackage(example, kind, { folders: [FILES], publicFolder: PUBLIC, bucket: null });
      if (!built.ok) throw new Error(`missing: ${built.missing.join(", ")}`);
      expect(sha(mine), `${kind}: the website`).toBe(sha(built.data));
      expect(sha(mine), `${kind}: the command line`).toBe(sha(readFileSync(written[index].path)));
      expect(dirname(written[index].path)).toBe(out);
    }
  });

  it("lists the files that are not there, and makes nothing", async () => {
    const { course, own } = ownCourse();
    const gone = [...own.keys()][0];
    own.delete(gone);
    course.media.push({ id: "mnowhere01", kind: "document", src: "/downloads/not-there.pdf", type: "application/pdf", bytes: 10, title: "A sheet" });
    const published = await publishSlideCourse({ course, earlier: [], number: 1, read: reader(own), fixed, zip: NODE_TOOLS });
    expect(published.ok).toBe(false);
    if (published.ok || published.stage !== "files") throw new Error("expected the files to stop it");
    expect(published.missing).toEqual([gone, "/downloads/not-there.pdf"]);
    expect(published.problems[0]).toBe(WORDS.publish.missing(2));
    expect(published.problems.slice(1)).toEqual([gone, "/downloads/not-there.pdf"]);
  });

  it("refuses an own file whose bytes are not the ones its name says", async () => {
    const { course, own } = ownCourse();
    const name = [...own.keys()].find(key => key.endsWith(".mp3"))!;
    own.set(name, new TextEncoder().encode("another recording altogether"));
    const published = await publishSlideCourse({ course, earlier: [], number: 1, read: reader(own), fixed, zip: NODE_TOOLS });
    if (published.ok || published.stage !== "files") throw new Error("expected the files to stop it");
    expect(published.changed).toEqual([name]);
    expect(published.missing).toEqual([]);
    expect(published.problems).toEqual(["A file the course names is not the file that was added to it. Add it to the course again:", name]);
  });

  it("stops on a captions file that cannot be read", async () => {
    const { course, own } = ownCourse();
    const data = new TextEncoder().encode("these are not captions");
    const captions = course.media.find(item => item.id === "mcaption02")!;
    captions.src = `bucket:${sha(data)}.vtt`;
    own.set(captions.src, data);
    const published = await publishSlideCourse({ course, earlier: [], number: 1, read: reader(own), fixed, zip: NODE_TOOLS });
    if (published.ok || published.stage !== "files") throw new Error("expected the captions to stop it");
    expect(published.problems[0]).toMatch(/^The captions file bucket:[a-f0-9]{64}\.vtt for mcaption02 could not be read\./);
  });

  it("takes a version number only after the versions before it", async () => {
    const { course, own } = ownCourse();
    const input = { course, read: reader(own), fixed, zip: NODE_TOOLS };
    await expect(publishSlideCourse({ ...input, earlier: [], number: 0 })).rejects.toThrow("version number");
    await expect(publishSlideCourse({ ...input, earlier: [], number: 1.5 })).rejects.toThrow("version number");
    await expect(publishSlideCourse({ ...input, earlier: [JSON.parse(fileText(course))], number: 1 })).rejects.toThrow("version number");
  });

  it("says which of its own files the application did not give", async () => {
    const { course, own } = ownCourse();
    const none = async (address: string) => address.endsWith("app.js") ? undefined : fixed(address);
    await expect(publishSlideCourse({ course, earlier: [], number: 1, read: reader(own), fixed: none, zip: NODE_TOOLS })).rejects.toThrow("did not give /slide-player/app.js, one of its own files");
  });

  it("says what is happening, in words", async () => {
    const { course, own } = ownCourse();
    const said: string[] = [];
    const published = await publishSlideCourse({ course, earlier: [], number: 1, read: reader(own), fixed, zip: NODE_TOOLS, progress: words => said.push(words) });
    if (!published.ok) throw new Error(JSON.stringify(published));
    for (const file of published.files) await bytesOf(file);
    expect(said[0]).toBe("Checking the course.");
    expect(said).toContain("Making the web copy.");
    expect(said).toContain("Making the TrainLink file.");
    expect(said.some(words => /^Gathering the course's files: \d+ of \d+\.$/.test(words))).toBe(true);
  });
});

describe("publishing one file at a time", () => {
  it("reads every file once to check it, and again only when a zip reaches it", async () => {
    const { course, own } = ownCourse();
    const asked: string[] = [];
    const published = await publishSlideCourse({ course, earlier: [], number: 1, read: reader(own, asked), fixed, zip: NODE_TOOLS });
    if (!published.ok) throw new Error(JSON.stringify(published));
    const all = mediaWithFiles(published.course).map(item => item.src!);
    expect(all.length).toBeGreaterThan(2);
    // The first reading: each file once, in the course's order, and no zip made yet.
    expect(asked).toEqual(all);
    for (const kind of ["web", "scorm"] as const) {
      asked.length = 0;
      const parts = fileOf(published.files, kind).data()[Symbol.asyncIterator]();
      expect(asked, kind).toEqual([]);
      for (let part = await parts.next(); !part.done; part = await parts.next());
      // Each file once more, in the order the zip holds them.
      expect(asked, kind).toEqual(all);
    }
    // The course file reads the author's own files and no others.
    asked.length = 0;
    await bytesOf(fileOf(published.files, "course"));
    expect(asked).toEqual([...own.keys()]);
    expect(published.notes).toEqual([]);
  });

  it("gives the files the packager gives when it holds everything, read when reached", async () => {
    const { course, own } = ownCourse();
    const ready = readyToPublish(course);
    if (!ready.ok) throw new Error("not ready");
    const kit = {} as SlideKit;
    for (const name of Object.keys(SLIDE_KIT) as SlideKitName[]) kit[name] = (await fixed(SLIDE_KIT[name]))!;
    const media = new Map<string, Uint8Array>();
    for (const item of mediaWithFiles(ready.course)) media.set(item.id, (await reader(own)(item))!);
    const held = slidePackages({ file: ready.file, media, kit, site: APPLICATIONS.dsd });
    const reached: string[] = [];
    const lazy = slidePackageSources({ file: ready.file, captions: item => media.get(item.id), read: item => { reached.push(item.id); return media.get(item.id)!; }, kit, site: APPLICATIONS.dsd });
    expect(reached).toEqual([]);
    for (const kind of ["web", "scorm"] as const) {
      expect(lazy[kind].map(entry => entry.name)).toEqual(held[kind].map(entry => entry.name));
      const parts: Buffer[] = [];
      for await (const part of zipStream(lazy[kind], NODE_TOOLS)) parts.push(Buffer.from(part));
      expect(Buffer.concat(parts).equals(Buffer.from(await zipAsync(held[kind], NODE_TOOLS))), kind).toBe(true);
    }
    expect(reached.length).toBe(2 * media.size);
  });

  it("hands a large zip over in pieces, each written before the next file is read", async () => {
    // A stand-in recording of 9 MB: bytes that do not pack, as a recording's do not.
    const big = new Uint8Array(9 * 1024 * 1024);
    for (let i = 0, seed = 7; i < big.length; i++) big[i] = (seed = (seed * 1103515245 + 12345) & 0x7fffffff) >>> 16;
    const { course, own } = ownCourse();
    const audio = course.media.find(item => item.id === "maudio0001")!;
    audio.src = `bucket:${sha(big)}.mp3`;
    audio.bytes = big.length;
    own.set(audio.src, big);
    const events: string[] = [];
    const read: ReadFile = async item => { events.push(`read ${item.id}`); return reader(own)(item); };
    const published = await publishSlideCourse({ course, earlier: [], number: 1, read, fixed, zip: NODE_TOOLS });
    if (!published.ok) throw new Error(JSON.stringify(published));
    for (const file of published.files) {
      events.length = 0;
      const sizes: number[] = [];
      for await (const piece of file.data()) { sizes.push(piece.length); events.push("piece"); }
      expect(sizes.length, file.kind).toBeGreaterThanOrEqual(3);
      expect(sizes.slice(0, -1).every(size => size === PIECE_BYTES), file.kind).toBe(true);
      expect(sizes.at(-1)!).toBeLessThanOrEqual(PIECE_BYTES);
      // The recording's pieces are handed over before the file after it is read.
      const recording = events.indexOf("read maudio0001"), next = events.findIndex((event, index) => index > recording && event.startsWith("read"));
      if (next > 0) expect(events.slice(recording, next).filter(event => event === "piece").length, file.kind).toBeGreaterThanOrEqual(2);
    }
    expect(PIECE_BYTES).toBe(4 * 1024 * 1024);
  });

  it("stops a zip, in a sentence, when a file changes or goes away after it was checked", async () => {
    const { course, own } = ownCourse();
    const picture = course.media.find(item => item.id === "mpicture01")!;
    for (const after of ["changed", "gone"] as const) {
      let checked = false;
      const read: ReadFile = async item => {
        const data = await reader(own)(item);
        if (!checked || item.id !== picture.id) return data;
        return after === "gone" ? undefined : new Uint8Array([...data!, 1]);
      };
      const published = await publishSlideCourse({ course, earlier: [], number: 1, read, fixed, zip: NODE_TOOLS });
      if (!published.ok) throw new Error(JSON.stringify(published));
      checked = true;
      for (const kind of ["web", "scorm"] as const) await expect(bytesOf(fileOf(published.files, kind)), `${kind} ${after}`).rejects.toThrow(PUBLISH_WORDS.moved(picture.src!));
      // The course file does not hold the application's picture, so it is still made.
      expect((await bytesOf(fileOf(published.files, "course"))).length).toBeGreaterThan(1000);
    }
    expect(PUBLISH_WORDS.moved("/images/a.webp")).toBe("A file the course names changed or went away while the course was being published (/images/a.webp). Publish the course again.");
  });

  it("stops the course file too when one of the author's own files changes after it was checked", async () => {
    const { course, own } = ownCourse();
    let checked = false;
    const read: ReadFile = async item => checked && item.id === "maudio0001" ? new Uint8Array([1, 2, 3]) : reader(own)(item);
    const published = await publishSlideCourse({ course, earlier: [], number: 1, read, fixed, zip: NODE_TOOLS });
    if (!published.ok) throw new Error(JSON.stringify(published));
    checked = true;
    for (const file of published.files) await expect(bytesOf(file), file.kind).rejects.toThrow("changed or went away while the course was being published");
  });

  it("leaves the course file out, and says so, when the course names an own file a course file cannot hold", async () => {
    const { course, own } = ownCourse();
    const film = new TextEncoder().encode("a stand-in film");
    course.media.push({ id: "mownvid001", kind: "video", src: `bucket:${sha(film)}.mp4`, type: "video/mp4", bytes: film.length, width: 16, height: 9, seconds: 1, transcript: ["Words."] });
    own.set(`bucket:${sha(film)}.mp4`, film);
    const published = await publishSlideCourse({ course, earlier: [], number: 1, read: reader(own), fixed, zip: NODE_TOOLS });
    if (!published.ok) throw new Error(JSON.stringify(published));
    expect(published.files.map(file => file.kind)).toEqual(["web", "scorm"]);
    expect(published.notes).toEqual(["The course file was not made.", "A course file cannot hold a file of this kind yet:", `bucket:${sha(film)}.mp4`]);
    expect(unzipped(await bytesOf(fileOf(published.files, "web"))).get("media/mownvid001.mp4")!.equals(Buffer.from(film))).toBe(true);
  });

  it("leaves the course file out, and says why, when it would be too large or too full to open again", async () => {
    const { course, own } = ownCourse();
    const input = { course, earlier: [], number: 1, read: reader(own), fixed, zip: NODE_TOOLS };
    const recording = [...own.keys()].find(src => src.endsWith(".mp3"))!, size = own.get(recording)!.length;
    const total = [...own.values()].reduce((sum, data) => sum + data.length, 0);
    const cases: [Parameters<typeof publishSlideCourse>[0]["room"], string[]][] = [
      [{ entryBytes: size - 1 }, [`A course file can hold files of up to ${Math.round((size - 1) / 1024)} KB each. This one is larger:`, recording]],
      [{ totalBytes: total }, [`The files added to this course come to ${Math.round((total + readyText(course).length) / 1024)} KB together. A course file can hold ${Math.round(total / 1024)} KB.`]],
      [{ entries: 2 }, ["This course has 2 added files. A course file can hold 1."]],
    ];
    for (const [room, why] of cases) {
      const published = await publishSlideCourse({ ...input, room });
      if (!published.ok) throw new Error(JSON.stringify(published));
      expect(published.files.map(file => file.kind)).toEqual(["web", "scorm"]);
      expect(published.notes).toEqual(["The course file was not made.", ...why]);
      // Asked for on its own, the course file says the same and is not made.
      const alone = await courseFile({ file: published.file, read: reader(own), zip: NODE_TOOLS, room });
      expect(alone).toEqual({ ok: false, stage: "files", missing: [], changed: [], problems: why });
    }
    // With exactly enough room it is made.
    const fits = await publishSlideCourse({ ...input, room: { entryBytes: size, totalBytes: total + readyText(course).length, entries: 3 } });
    expect(fits.ok && fits.files.map(file => file.kind)).toEqual(["web", "scorm", "course"]);
    // What a course file may hold when nothing is said is what the reader will open.
    expect(PUBLISH_WORDS.heavy(2, 64 * 1024 * 1024)).toBe("A course file can hold files of up to 64 MB each. These are larger:");
    expect(PUBLISH_WORDS.full(3 * 1024 ** 3, 2048 * 1024 * 1024)).toBe("The files added to this course come to 3,072 MB together. A course file can hold 2,048 MB.");
  });
});

describe("the application a slide package is for", () => {
  it("is One DSD unless One DHS is asked for, with the words and address page courses use", () => {
    expect(APPLICATIONS.dsd).toEqual(SITE);
    expect(APPLICATIONS.dsd.address).toBe(DSD_PUBLIC_ADDRESS);
    expect(APPLICATIONS.dhs).toEqual({ name: "One DHS", organization: "People, Access and Culture", address: "https://dhs.peopleaccessculture.com" });
  });

  it("changes the header and the address its links open, and nothing else", async () => {
    const { course, own } = ownCourse();
    const input = { course, earlier: [], number: 1, read: reader(own), fixed, zip: NODE_TOOLS };
    const [unsaid, dsd, dhs] = [await publishSlideCourse(input), await publishSlideCourse({ ...input, application: "dsd" }), await publishSlideCourse({ ...input, application: "dhs" })];
    if (!unsaid.ok || !dsd.ok || !dhs.ok) throw new Error("not published");
    // The kept version says nothing about the application: the slide format has no field for it.
    expect(dhs.text).toBe(dsd.text);
    for (const kind of ["web", "scorm"] as const) {
      const [none, forDsd, forDhs] = [unzipped(await bytesOf(fileOf(unsaid.files, kind))), unzipped(await bytesOf(fileOf(dsd.files, kind))), unzipped(await bytesOf(fileOf(dhs.files, kind)))];
      expect([...forDhs.keys()]).toEqual([...forDsd.keys()]);
      for (const [name, data] of forDsd) {
        expect(none.get(name)!.equals(data), `${kind} ${name}: One DSD when nothing is said`).toBe(true);
        if (name !== "index.html") expect(forDhs.get(name)!.equals(data), `${kind} ${name}`).toBe(true);
      }
      const page = (files: Map<string, Buffer>) => files.get("index.html")!.toString("utf8");
      expect(page(forDsd)).toContain('data-site="https://dsd.peopleaccessculture.com"');
      expect(page(forDsd)).toContain("<strong>One DSD</strong> Disability Services Division</p>");
      expect(page(forDhs)).toContain('data-site="https://dhs.peopleaccessculture.com"');
      expect(page(forDhs)).toContain("<strong>One DHS</strong> People, Access and Culture</p>");
      expect(page(forDhs)).not.toMatch(/One DSD|Disability Services Division|dsd\.peopleaccessculture/);
      // Apart from those words, the two pages are the same page.
      expect(page(forDhs).replace("https://dhs.peopleaccessculture.com", "https://dsd.peopleaccessculture.com").replace("<strong>One DHS</strong> People, Access and Culture", "<strong>One DSD</strong> Disability Services Division")).toBe(page(forDsd));
    }
  });
});

describe("lib/slides/publish.ts", () => {
  /** Every file it loads, through every file those load. */
  function loaded(start: string, seen = new Map<string, string[]>()): Map<string, string[]> {
    if (seen.has(start)) return seen;
    const text = readFileSync(start, "utf8");
    const names = [...text.matchAll(/(?:^|\n)\s*(?:import|export)\s[^;]*?from\s+["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)|(?:^|\n)\s*import\s+["']([^"']+)["']/g)].map(found => found[1] ?? found[2] ?? found[3]);
    seen.set(start, names);
    for (const name of names) if (name.startsWith(".")) loaded(resolve(dirname(start), name), seen);
    return seen;
  }

  it("loads nothing that needs Node, a server or a database, so it runs in a page", () => {
    const files = loaded(resolve("lib/slides/publish.ts"));
    expect(files.size).toBeGreaterThan(8);
    for (const [file, names] of files) {
      // Relative imports only, and zod: nothing from Node, Next.js, the server folder or the database.
      for (const name of names) expect(name.startsWith(".") || name === "zod", `${file} imports ${name}`).toBe(true);
      expect(file.includes("/server/"), file).toBe(false);
      expect(file.endsWith("media-files.ts") || file.endsWith("lib/db.ts"), file).toBe(false);
      const text = readFileSync(file, "utf8");
      expect(/\bfetch\s*\(|\brequire\s*\(|process\.(env|cwd|argv)|\bBuffer\b|__dirname/.test(text), `${file} reaches for fetch, Node or the environment`).toBe(false);
    }
  });
});
