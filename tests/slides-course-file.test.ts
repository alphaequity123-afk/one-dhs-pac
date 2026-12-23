/**
 * The slide course file: one zip that holds the course (course.slides.json) and the author's own files (media/), so a
 * course can be kept, sent and opened on another computer (lib/slides/course-file.ts). Opening one that came from
 * someone else refuses by default (lib/slides/open-course-file.ts): every hostile file here is made in the test, and
 * each must be refused in a sentence a person can read.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { crc32, deflateRawSync } from "node:zlib";
import { afterAll, describe, expect, it } from "vitest";
import { COURSE_ENTRY, COURSE_ROOM, courseFileName, courseFileSources, ownFiles, tidy } from "../lib/slides/course-file";
import { fileText, toFile } from "../lib/slides/draft";
import { COURSE_FILE_LIMITS, openCourseFile, openCourseText, type CourseFileLimits } from "../lib/slides/open-course-file";
import { courseFile, FILE_USES, publishSlideCourse, type PackageFile, type ReadFile } from "../lib/slides/publish";
import type { MediaItem, SlideCourse } from "../lib/slides/schema";
import { exportSlides } from "../scripts/courses/export";
import { NODE_UNZIP } from "../scripts/courses/package/node-tools";
import { fromBytes, openZip, UNZIP_LIMITS, type ByteSource, type UnzipTools } from "../scripts/courses/package/unzip";
import { zipStream, type AsyncZipTools } from "../scripts/courses/package/zip";
import { cleanCourse } from "./fixtures/slides/check-courses";
import { APPLICATION_FILES, courseReader } from "./slides-course-reader";
import { rawZip, words, type RawEntry, type RawOptions } from "./zip-raw";

const PUBLIC = join(process.cwd(), "public");
const work = mkdtempSync(join(tmpdir(), "slide-course-file-"));
afterAll(() => rmSync(work, { recursive: true, force: true }));

const NODE_TOOLS: AsyncZipTools = { deflate: async data => deflateRawSync(data, { level: 9 }), crc32: data => crc32(data) };
const sha = (data: Uint8Array) => createHash("sha256").update(data).digest("hex");
const fixed = async (address: string) => existsSync(join(PUBLIC, address)) ? new Uint8Array(readFileSync(join(PUBLIC, address))) : undefined;

async function bytesOf(parts: AsyncIterable<Uint8Array>): Promise<Uint8Array> {
  const all: Uint8Array[] = [];
  for await (const part of parts) all.push(part.slice());
  return new Uint8Array(Buffer.concat(all));
}

/** Small files of each kind a course can hold: their first bytes are what the kind is known by. */
const OWN = {
  png: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...words("a picture of a team at a table")]),
  mp3: words("ID3\u0003\u0000\u0000\u0000\u0000\u0000\u0000 a recording of the welcome"),
  vtt: words("WEBVTT\n\n00:00.000 --> 00:10.416\nChoose a time that works for the people\nwho most need to be there.\n"),
  pdf: words("%PDF-1.4\n% a planning sheet\n"),
};
const TYPES = { png: "image/png", mp3: "audio/mpeg", vtt: "text/vtt", pdf: "application/pdf" };

/**
 * A course whose picture, recording, one captions file and one document are the author's own, each named by its
 * SHA-256. One picture stays a file the application has.
 */
function ownCourse(files: Partial<typeof OWN> = {}): { course: SlideCourse; own: Map<string, Uint8Array>; srcOf: Record<keyof typeof OWN, string> } {
  const data = { ...OWN, ...files };
  const course = cleanCourse();
  const own = new Map<string, Uint8Array>();
  const srcOf = {} as Record<keyof typeof OWN, string>;
  const keep = (item: MediaItem, ending: keyof typeof OWN) => {
    item.src = srcOf[ending] = `bucket:${sha(data[ending])}.${ending}`;
    item.type = TYPES[ending];
    item.bytes = data[ending].length;
    own.set(item.src, data[ending]);
  };
  keep(course.media.find(item => item.id === "maudio0001")!, "mp3");
  const captions = course.media.find(item => item.id === "mcaption02")!;
  delete captions.cues;
  keep(captions, "vtt");
  course.media.push({ id: "mownpic001", kind: "picture", type: "image/png", bytes: 0, width: 4, height: 4, alt: "A team at a table." }, { id: "mowndoc001", kind: "document", type: "application/pdf", bytes: 0, title: "Planning sheet" });
  keep(course.media.at(-2)!, "png");
  keep(course.media.at(-1)!, "pdf");
  // The same picture named a second time is still one file.
  course.media.push({ ...course.media.at(-2)!, id: "mownpic002" });
  return { course, own, srcOf };
}

/** Reads a course's files as the application would (tests/slides-course-reader.ts). */
const reader = courseReader;

/** The course file of a course, as bytes. */
async function written(course: SlideCourse, own: Map<string, Uint8Array>): Promise<Uint8Array> {
  const made = await courseFile({ file: toFile(course), read: reader(own), zip: NODE_TOOLS, applicationFiles: APPLICATION_FILES });
  if (!made.ok) throw new Error(made.problems.join("\n"));
  return bytesOf(made.file.data());
}

/** A course file made by hand: the course's text and any entries, so a test can make it wrong in one way. */
function byHand(course: SlideCourse | string | Uint8Array, media: RawEntry[], options: RawOptions & { course?: Partial<RawEntry> } = {}): Uint8Array {
  const text = typeof course === "string" ? words(course) : course instanceof Uint8Array ? course : words(fileText(course));
  return rawZip([{ name: COURSE_ENTRY, data: text, method: 8, ...options.course }, ...media], options);
}
const entry = (data: Uint8Array, ending: string, more: Partial<RawEntry> = {}): RawEntry => ({ name: `media/${sha(data)}.${ending}`, data, ...more });
/** The four own files of `ownCourse`, as entries. */
const entries = (files: Partial<typeof OWN> = {}): RawEntry[] => (["mp3", "vtt", "png", "pdf"] as const).map(ending => entry({ ...OWN, ...files }[ending], ending));

/** A sentence a person can read. */
function plain(message: string) {
  expect(message, message).toMatch(/^["A-Z].*[.:]$/s);
  expect(message, message).not.toMatch(/undefined|NaN|\bnull\b|\bError\b|0x[0-9a-f]|[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]|\bat .*:\d+/);
}

/** The application's own files the example course names. A course may name these, and no other path. */
const KNOWN = cleanCourse().media.flatMap(item => item.src?.startsWith("/") ? [item.src] : []);
/** Opens a course file as an application that has those files would. */
const open = (source: ByteSource | Uint8Array, tools: UnzipTools = NODE_UNZIP, limits: Partial<CourseFileLimits> = {}, applicationFiles: Iterable<string> = KNOWN) =>
  openCourseFile(source instanceof Uint8Array ? fromBytes(source) : source, tools, { limits, applicationFiles });

async function refused(data: Uint8Array | ByteSource, limits: Partial<CourseFileLimits> = {}, tools: UnzipTools = NODE_UNZIP, applicationFiles: Iterable<string> = KNOWN) {
  const opened = await open(data, tools, limits, applicationFiles);
  if (opened.ok) throw new Error("The course file was opened, and should not have been.");
  plain(opened.problem);
  expect(opened.problem.startsWith("This course file cannot be opened. "), opened.problem).toBe(true);
  for (const detail of opened.details) expect(detail).not.toMatch(/undefined|NaN|[\u0000-\u001f]/);
  expect(opened.problem.length, opened.problem).toBeLessThan(700);
  return opened;
}

describe("the slide course file", () => {
  it("is named after the course, and holds the course and each own file once, kept as it is, under its hash", async () => {
    const { course, own, srcOf } = ownCourse();
    expect(courseFileName(course)).toBe("planning-a-meeting.slide-course.zip");
    expect(ownFiles(course).files.map(file => file.name)).toEqual(["mp3", "vtt", "png", "pdf"].map(ending => srcOf[ending as keyof typeof OWN].slice(7)));
    const zip = await written(course, own);
    const opened = await openZip(fromBytes(zip), NODE_UNZIP);
    expect(opened.files.map(file => file.name)).toEqual([COURSE_ENTRY, ...["mp3", "vtt", "png", "pdf"].map(ending => `media/${srcOf[ending as keyof typeof OWN].slice(7)}`)]);
    // The course is packed; every own file is stored as it is, so nothing in it can swell when it is opened.
    expect(opened.files.map(file => file.stored)).toEqual([false, true, true, true, true]);
    expect(Buffer.from(await opened.read(COURSE_ENTRY)).toString("utf8")).toBe(fileText(course));
  });

  it("is never given a name Windows keeps for a device", () => {
    for (const slug of ["nul", "con", "aux", "prn", "com1", "lpt9"]) expect(courseFileName({ slug })).toBe(`course-${slug}.slide-course.zip`);
    for (const slug of ["null", "console", "com10", "a-nul", "nul-b"]) expect(courseFileName({ slug })).toBe(`${slug}.slide-course.zip`);
  });

  it("comes back as the same course and the same bytes of every file", async () => {
    const { course, own } = ownCourse();
    const zip = await written(course, own);
    const opened = await open(zip);
    if (!opened.ok) throw new Error(opened.problem);
    expect(opened.text).toBe(fileText(course));
    expect(opened.file).toEqual(JSON.parse(fileText(course)));
    expect(fileText(opened.file.course)).toBe(fileText(course));
    expect(opened.upgradedFrom).toBeUndefined();
    expect(opened.media.map(file => file.src)).toEqual([...own.keys()]);
    for (const file of opened.media) {
      const data = await file.read();
      expect(Buffer.from(data).equals(Buffer.from(own.get(file.src)!)), file.name).toBe(true);
      expect(file.name).toBe(`${sha(data)}.${file.name.split(".")[1]}`);
      expect(file.bytes).toBe(data.length);
    }
    expect(opened.media.map(file => [file.kind, file.type])).toEqual([["audio", "audio/mpeg"], ["captions", "text/vtt"], ["picture", "image/png"], ["document", "application/pdf"]]);
    // Written again from what was opened, it is the same file, byte for byte.
    const again = new Map(await Promise.all(opened.media.map(async file => [file.src, await file.read()] as const)));
    expect(Buffer.from(await written(opened.file.course, again)).equals(Buffer.from(zip))).toBe(true);
  });

  it("unzipped, is what the command line takes, and gives the packages Publish gives", async () => {
    const { course, own } = ownCourse();
    const published = await publishSlideCourse({ course, earlier: [], number: 1, read: reader(own), fixed, zip: NODE_TOOLS, applicationFiles: APPLICATION_FILES });
    if (!published.ok) throw new Error(JSON.stringify(published));
    expect(published.files.map(file => [file.kind, file.name])).toEqual([["web", "planning-a-meeting-web.zip"], ["scorm", "planning-a-meeting-scorm12.zip"], ["course", "planning-a-meeting.slide-course.zip"]]);
    expect(published.files[2].use).toBe(FILE_USES.course);
    // The published course file is the kept version with its files.
    const zip = await bytesOf(published.files[2].data());
    const opened = await openZip(fromBytes(zip), NODE_UNZIP);
    const folder = join(work, "unzipped");
    for (const file of opened.files) {
      mkdirSync(dirname(join(folder, file.name)), { recursive: true });
      writeFileSync(join(folder, file.name), await opened.read(file));
    }
    expect(readFileSync(join(folder, COURSE_ENTRY), "utf8")).toBe(published.text);
    const out = join(work, "dist");
    const exported = await exportSlides(join(folder, "course.slides.json"), { out, media: [join(folder, "media")], env: {} as NodeJS.ProcessEnv });
    for (const [index, kind] of (["web", "scorm"] as const).entries()) {
      const mine = await bytesOf(published.files.find((file: PackageFile) => file.kind === kind)!.data());
      expect(sha(mine), kind).toBe(sha(readFileSync(exported[index].path)));
    }
  });

  it("is not written when an own file is missing, is not the file its name says, or is of a kind it cannot hold", async () => {
    const { course, own, srcOf } = ownCourse();
    const asked: string[] = [];
    own.delete(srcOf.pdf);
    own.set(srcOf.mp3, words("ID3 another recording"));
    const stopped = await courseFile({ file: toFile(course), read: reader(own, asked), zip: NODE_TOOLS, applicationFiles: APPLICATION_FILES });
    if (stopped.ok || stopped.stage !== "files") throw new Error("expected the files to stop it");
    expect(stopped.missing).toEqual([srcOf.pdf]);
    expect(stopped.changed).toEqual([srcOf.mp3]);
    plain(stopped.problems[0]);
    // Only own files are read: the picture the application has is not part of a course file.
    expect(asked.every(src => src.startsWith("bucket:"))).toBe(true);

    const video = ownCourse();
    const film = words("a film");
    video.course.media.push({ id: "mownvid001", kind: "video", src: `bucket:${sha(film)}.mp4`, type: "video/mp4", bytes: film.length, transcript: ["Words."] });
    video.own.set(`bucket:${sha(film)}.mp4`, film);
    const unfit = await courseFile({ file: toFile(video.course), read: reader(video.own), zip: NODE_TOOLS, applicationFiles: APPLICATION_FILES });
    if (unfit.ok) throw new Error("expected the kind to stop it");
    expect(unfit.problems).toEqual(["A course file cannot hold a file of this kind yet:", `bucket:${sha(film)}.mp4`]);
    expect(ownFiles(video.course).unfit).toEqual([`bucket:${sha(film)}.mp4`]);
  });

  it("reads one own file at a time as the zip is written", async () => {
    const { course, own } = ownCourse();
    const events: string[] = [];
    const sources = courseFileSources(toFile(course), async file => { events.push(`read ${file.name.slice(-3)}`); return own.get(file.src)!; });
    expect(events).toEqual([]);
    for await (const part of zipStream(sources, NODE_TOOLS)) events.push(`write ${part.length}`);
    expect(events.map(event => event.startsWith("read") ? event : "write").join(" ")).toBe("write write read mp3 write write read vtt write write read png write write read pdf write write write");
  });
});

describe("a course file from someone else", () => {
  it("opens when it is a plain course file made by hand the same way", async () => {
    const { course, own } = ownCourse();
    const opened = await open(byHand(course, entries()));
    expect(opened.ok).toBe(true);
    expect(Buffer.from(byHand(course, entries())).equals(Buffer.from(await written(course, own)))).toBe(true);
    // A course with no own files is a course file with the course alone.
    const bare = await open(byHand(cleanCourse(), []));
    expect(bare.ok && bare.media).toEqual([]);
  });

  it("is refused, in a sentence, for everything the zip reader refuses", async () => {
    const { course } = ownCourse();
    const hostile: [string, Uint8Array, RegExp][] = [
      ["not a zip", words("{\"format\":\"slide-course\"} and more words to make it long enough"), /It is not a zip file\./],
      ["path traversal", byHand(course, [...entries(), { name: "../../evil.exe", data: words("x") }]), /steps out of the zip's own folder/],
      ["an absolute path", byHand(course, [...entries(), { name: "/Windows/evil.dll", data: words("x") }]), /starts with a slash/],
      ["a drive letter", byHand(course, [...entries(), { name: "C:/evil.dll", data: words("x") }]), /names a drive/],
      ["a backslash", byHand(course, [...entries(), { name: "media\\evil.mp3", data: words("x") }]), /has a backslash/],
      ["a device name", byHand(course, [...entries(), { name: "media/NUL.png", data: OWN.png }]), /Windows keeps for a device/],
      ["a trailing dot", byHand(course, [...entries(), { name: "media/a.png.", data: OWN.png }]), /ends with a dot or a space/],
      ["names that differ by case", byHand(course, [...entries(), { name: "Course.Slides.Json", data: words("{}") }]), /differ only by capital letters/],
      ["a duplicate name", byHand(course, [...entries(), entries()[2]]), /Two files in the zip are named/],
      ["an encrypted file", byHand(course, entries().map((item, index) => index === 0 ? { ...item, flags: 1 } : item)), /locked with a password/],
      ["another method", byHand(course, entries().map((item, index) => index === 0 ? { ...item, method: 14 } : item)), /packed in a way that cannot be opened here \(method 14\)/],
      ["zip64", byHand(course, entries(), { locator64: true }), /zip64/],
      ["a symbolic link", byHand(course, entries().map((item, index) => index === 2 ? { ...item, madeBy: (3 << 8) | 20, external: (0o120777 << 16) >>> 0 } : item)), /is a link to another file/],
      ["headers that disagree", byHand(course, entries().map((item, index) => index === 2 ? { ...item, local: { crc: 5 } } : item)), /in two places, and the two do not agree/],
      ["data after the end", byHand(course, entries(), { after: words("extra") }), /something after its end/],
      ["a size that is too small", byHand(course, entries(), { course: { size: 10 } }), /is said to be larger packed than a file of its size can be\. It was not opened\./],
      ["a size that is a little too small", byHand(course, entries(), { course: { size: Buffer.byteLength(fileText(course)) - 3 } }), /It was not unpacked/],
      ["a size that is too large", byHand(course, entries(), { course: { size: Buffer.byteLength(fileText(course)) + 3 } }), /but it does not unpack to that/],
      ["too many files", rawZip([{ name: COURSE_ENTRY, data: words(fileText(course)), method: 8 }, ...Array.from({ length: 4096 }, (_, index) => ({ name: `media/${index}.png`, data: OWN.png }))]), /holds 4,097 files\. The most that can be opened is 4,096\./],
    ];
    for (const [label, data, sentence] of hostile) {
      const opened = await refused(data);
      expect(opened.problem, label).toMatch(sentence);
    }
  });

  it("is refused when it holds no course, or anything that is not the course or one of its files", async () => {
    const { course } = ownCourse();
    expect((await refused(rawZip(entries()))).problem).toBe("This course file cannot be opened. It holds no course: there is no course.slides.json in it.");
    expect((await refused(rawZip([]))).problem).toBe("This course file cannot be opened. It holds no course: there is no course.slides.json in it.");
    const strays = ["readme.txt", "media/evil.exe", `media/${sha(OWN.png)}.html`, `media/${sha(OWN.png)}.svg`, `media/${sha(OWN.png)}.mp4`, `media/more/${sha(OWN.png)}.png`, `${sha(OWN.png)}.png`, `media/${sha(words("another")).toUpperCase()}.png`, `media/${sha(OWN.png).slice(1)}.png`, "media/course.slides.json", "autorun.inf", "index.html"];
    for (const name of strays) {
      const opened = await refused(byHand(course, [...entries(), { name, data: OWN.png }]));
      expect(opened.reason, name).toBe("stray");
      expect(opened.problem, name).toMatch(/does not belong in a course file\. A course file holds the course and the files the course names, and nothing else\.$/);
    }
  });

  it("is refused when one of its files is packed, so no small file can swell on disk", async () => {
    const { course } = ownCourse();
    let inflated = 0;
    const counting: UnzipTools = { inflate: (data, limit) => { inflated++; return NODE_UNZIP.inflate(data, limit); }, crc32: NODE_UNZIP.crc32 };
    const opened = await refused(byHand(course, entries().map((item, index) => index === 1 ? { ...item, method: 8 } : item)), {}, counting);
    expect(opened.reason).toBe("packed");
    expect(opened.problem).toMatch(/is packed\. A course file keeps each picture, recording, captions file and document as it is\.$/);
    expect(inflated).toBe(0);
  });

  it("is refused when its course is larger than a course can be, before the course is unpacked", async () => {
    const { course } = ownCourse();
    let inflated = 0;
    const counting: UnzipTools = { inflate: (data, limit) => { inflated++; return NODE_UNZIP.inflate(data, limit); }, crc32: NODE_UNZIP.crc32 };
    const opened = await refused(byHand(course, entries()), { courseBytes: 2000 }, counting);
    expect(opened.reason).toBe("course-size");
    expect(opened.problem).toMatch(/^This course file cannot be opened\. Its course is \d+ KB\. The most a course can be is 2 KB\.$/);
    expect(inflated).toBe(0);
    expect(COURSE_FILE_LIMITS.courseBytes).toBe(8 * 1024 * 1024);
  });

  it("is refused when its course cannot be read as a course", async () => {
    const { course } = ownCourse();
    const cases: [string, string | Uint8Array, string, RegExp][] = [
      ["bytes that are not text", new Uint8Array([0x7b, 0xff, 0xfe, 0xc0, 0x7d]), "course-text", /Its course is not kept as text that can be read\./],
      ["text that is not JSON", "{ format: slide-course", "course-text", /Its course is not kept as text that can be read\./],
      ["a page course", JSON.stringify({ format: "course", version: 2, course: {} }), "course-format", /This file holds "course", not a slide course\./],
      ["something else", JSON.stringify(["a", "list"]), "course-format", /This file does not hold a slide course\./],
      ["a newer format", JSON.stringify({ format: "slide-course", version: 9, course }), "course-format", /saved by a newer version of the Slide builder \(format version 9\)/],
    ];
    for (const [label, text, reason, sentence] of cases) {
      const opened = await refused(byHand(text, entries()));
      expect(opened.reason, label).toBe(reason);
      expect(opened.problem, label).toMatch(sentence);
    }
  });

  it("is refused when its course does not fit the format, with what does not fit", async () => {
    const { course } = ownCourse();
    const broken = JSON.parse(fileText(course));
    broken.course.onload = "alert(1)";
    broken.course.sections[0].slides[0].objects[1].paragraphs[0].runs[0].link = "javascript:alert(1)";
    broken.course.media[0].src = "https://example.com/tracker.png";
    broken.course.sections[0].slides[1].title = "";
    const opened = await refused(byHand(JSON.stringify(broken), entries()));
    expect(opened.reason).toBe("course-format");
    expect(opened.problem).toBe("This course file cannot be opened. Its course does not fit the slide course format:");
    expect(opened.details.length).toBeGreaterThanOrEqual(3);
    expect(opened.details.join("\n")).toMatch(/"onload" is not a field of the slide course format\./);
    expect(opened.details.join("\n")).toMatch(/media item mpicture01/);
    // A long list is cut, and says how much more there is.
    const many = JSON.parse(fileText(course));
    for (const item of many.course.media) item.extra = true;
    for (const slide of many.course.sections[0].slides) for (const object of slide.objects) object.extra = true;
    const cut = await refused(byHand(JSON.stringify(many), entries()));
    expect(cut.details.length).toBe(9);
    expect(cut.details.at(-1)).toMatch(/^And \d+ more\.$/);
  });

  it("shows a hostile course's own words safely: no control or direction characters, and never at length", async () => {
    const { course } = ownCourse();
    const hostile = JSON.parse(fileText(course));
    hostile.course.sections[0].title = `A\u0007\u202e${"x".repeat(5000)}`;
    hostile.course.sections[0].slides[0].title = `T\u001b[31m\n${"y".repeat(5000)}`;
    hostile.course.sections[0].slides[0].more = 1;
    hostile.course.sections[0].slides[0].objects[1].name = `N\u0000\u2066${"z".repeat(3000)}`;
    hostile.course.sections[0].slides[0].objects[1].more = 1;
    hostile.course[`k\u0007\u200f${"w".repeat(4000)}`] = 1;
    const opened = await refused(byHand(JSON.stringify(hostile), entries()));
    expect(opened.reason).toBe("course-format");
    expect(opened.details.length).toBeGreaterThanOrEqual(4);
    for (const line of opened.details) {
      expect([...line].length, line).toBeLessThanOrEqual(241);
      expect(line, line).not.toMatch(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/);
    }
    expect(opened.details.some(line => line.endsWith("…"))).toBe(true);
    // A format's name is the file's own word too.
    const named = await refused(byHand(JSON.stringify({ format: `slide\u202e\u0007${"f".repeat(3000)}`, version: 1, course: {} }), entries()));
    expect(named.reason).toBe("course-format");
    expect(named.problem).toBe("This course file cannot be opened. This file does not hold a slide course.");
  });

  it("is refused when its course names files that are not in it", async () => {
    const { course, srcOf } = ownCourse();
    const one = await refused(byHand(course, entries().slice(1)));
    expect(one.reason).toBe("missing");
    expect(one.problem).toBe("This course file cannot be opened. Its course names a file that is not in it:");
    expect(one.details).toEqual([srcOf.mp3.slice(7)]);
    const two = await refused(byHand(course, entries().slice(2)));
    expect(two.problem).toBe("This course file cannot be opened. Its course names 2 files that are not in it:");
    expect(two.details).toEqual([srcOf.mp3.slice(7), srcOf.vtt.slice(7)]);
  });

  it("is refused when it holds a file its course does not name", async () => {
    const { course } = ownCourse();
    const other = words("ID3 a recording nobody asked for");
    const opened = await refused(byHand(course, [...entries(), entry(other, "mp3")]));
    expect(opened.reason).toBe("unused");
    expect(opened.problem).toMatch(new RegExp(`^This course file cannot be opened\\. It holds a file its course does not use: "media/${sha(other).slice(0, 12)}….mp3"\\.$`));
  });

  it("is refused when a file is not the file its name says", async () => {
    const { course } = ownCourse();
    const changed = entries().map((item, index) => index === 0 ? { ...item, data: words("ID3 another recording in its place") } : item);
    const opened = await refused(byHand(course, changed));
    expect(opened.reason).toBe("changed");
    expect(opened.problem).toMatch(/^This course file cannot be opened\. "media\/[a-f0-9]{12}….mp3" was changed or damaged after the course file was made: it is not the file the course names\.$/);
  });

  it("is refused when a file's first bytes are not the kind its name says", async () => {
    // A program saved under a recording's name, with the hash to match. The course names it as its recording.
    const program = words("MZ\u0090\u0000 this program cannot be run in DOS mode");
    for (const [ending, data, sentence] of [
      ["mp3", program, /is not a picture, recording, captions file or document a course can hold\.$/],
      ["mp3", OWN.png, /has a name that ends in \.mp3, but it holds a picture \(PNG\)\.$/],
      ["png", words("<html><script>alert(1)</script></html>"), /is not a picture, recording, captions file or document a course can hold\.$/],
      ["vtt", words("<html><script>alert(1)</script></html>"), /is not a picture, recording, captions file or document a course can hold\.$/],
      ["pdf", new Uint8Array(), /is empty\.$/],
    ] as const) {
      const { course } = ownCourse({ [ending]: data });
      const opened = await refused(byHand(course, entries({ [ending]: data })));
      expect(opened.reason, ending).toBe("kind");
      expect(opened.problem, ending).toMatch(sentence);
    }
  });

  it("is refused when the course calls a file another kind or type than it is", async () => {
    const { course } = ownCourse();
    const audio = course.media.find(item => item.id === "maudio0001")!;
    // A picture file the course plays as its recording.
    const swapped = ownCourse({ mp3: OWN.png });
    swapped.course.media.find(item => item.id === "maudio0001")!.src = `bucket:${sha(OWN.png)}.png`;
    const first = await refused(byHand(swapped.course, entries().slice(1)));
    expect(first.reason).toBe("kind");
    expect(first.problem).toMatch(/^This course file cannot be opened\. The course uses "media\/[a-f0-9]{12}….png" as a recording, but it is a picture\.$/);
    audio.type = "text/html";
    const second = await refused(byHand(course, entries()));
    expect(second.reason).toBe("kind");
    expect(second.problem).toMatch(/The course gives "media\/[a-f0-9]{12}….mp3" the type text\/html, but it is audio\/mpeg\.$/);
    // A type is the file's own word, and may be any length.
    audio.type = `text/${"a".repeat(5000)}`;
    expect((await refused(byHand(course, entries()))).problem.length).toBeLessThan(400);
  });

  it("is refused when a file is larger than its kind may be, without reading the file", async () => {
    const { course } = ownCourse();
    expect(COURSE_FILE_LIMITS.kindBytes).toEqual({ picture: 15 * 1024 * 1024, audio: 60 * 1024 * 1024, captions: 1024 * 1024, document: 25 * 1024 * 1024 });
    const opened = await refused(byHand(course, entries()), { kindBytes: { ...COURSE_FILE_LIMITS.kindBytes, picture: 20 } });
    expect(opened.reason).toBe("file-size");
    expect(opened.problem).toMatch(/^This course file cannot be opened\. "media\/[a-f0-9]{12}….png" is 38 bytes\. The most a picture may be is 20 bytes\.$/);
    // The real limit: a captions file of 1.5 MB is refused, and its bytes are never asked for.
    const long = words(`WEBVTT\n\n00:00.000 --> 00:02.000\n${"Words. ".repeat(225000)}\n`);
    expect(long.length).toBeGreaterThan(1.5 * 1024 * 1024);
    const heavy = ownCourse({ vtt: long });
    const data = byHand(heavy.course, entries({ vtt: long }));
    const asked: number[] = [];
    const real = await open({ size: data.length, read: (at, length) => { asked.push(length); return data.subarray(at, at + length); } });
    if (real.ok) throw new Error("expected the size to stop it");
    expect(real.reason).toBe("file-size");
    expect(real.problem).toMatch(/is 1\.5 MB\. The most a captions file may be is 1 MB\.$/);
    expect(Math.max(...asked)).toBeLessThan(70 * 1024);
  });

  it("gives back nothing to write until every file has passed", async () => {
    const { course } = ownCourse();
    // The last file is the wrong one: the files before it were read to be checked, and none is handed over.
    const changed = entries().map((item, index) => index === 3 ? { ...item, data: words("%PDF-1.4 another sheet") } : item);
    const data = byHand(course, changed);
    const asked: number[] = [];
    const opened = await open({ size: data.length, read: (at, length) => { asked.push(at); return data.subarray(at, at + length); } });
    expect(opened.ok).toBe(false);
    expect("media" in opened).toBe(false);
  });

  it("checks a file again each time it is read", async () => {
    const { course, own } = ownCourse();
    const data = await written(course, own);
    let swap = false;
    const png = Buffer.from(data).indexOf(Buffer.from(OWN.png));
    const source = { size: data.length, read: (at: number, length: number) => {
      const part = data.slice(at, at + length);
      // After the file was opened, the picture on disk is changed under it.
      if (swap && at <= png && png < at + length) part[png - at + 12] ^= 0xff;
      return part;
    } };
    const opened = await open(source);
    if (!opened.ok) throw new Error(opened.problem);
    swap = true;
    await expect(opened.media[2].read()).rejects.toThrow(/its contents do not match its checksum|was changed or damaged/);
    expect((await opened.media[0].read()).length).toBe(OWN.mp3.length);
  });

  it("checks a file against its name again, even where the zip's own checksum would not notice", async () => {
    // A checksum can be made to match on purpose. With one that always matches, the SHA-256 is what is left.
    const { course } = ownCourse();
    const blind: UnzipTools = { inflate: NODE_UNZIP.inflate, crc32: () => 0 };
    const data = byHand(course, entries().map(item => ({ ...item, crc: 0 })), { course: { crc: 0 } });
    const png = Buffer.from(data).indexOf(Buffer.from(OWN.png));
    let swap = false;
    const source = { size: data.length, read: (at: number, length: number) => {
      const part = data.slice(at, at + length);
      if (swap && at <= png && png < at + length) part[png - at + 12] ^= 0xff;
      return part;
    } };
    const opened = await open(source, blind);
    if (!opened.ok) throw new Error(opened.problem);
    swap = true;
    await expect(opened.media[2].read()).rejects.toThrow(/^"media\/[a-f0-9]{12}….png" was changed or damaged after the course file was made: it is not the file the course names\.$/);
  });

  it("is refused when its course names an added file of a kind a course file cannot hold", async () => {
    const { course } = ownCourse();
    const film = words("a film");
    course.media.push({ id: "mownvid001", kind: "video", src: `bucket:${sha(film)}.mp4`, type: "video/mp4", bytes: film.length, transcript: ["Words."] });
    const opened = await refused(byHand(course, entries()));
    expect(opened.reason).toBe("kind");
    expect(opened.problem).toBe("This course file cannot be opened. Its course names a file of a kind a course file cannot hold:");
    expect(opened.details).toEqual([`bucket:${sha(film)}.mp4`]);
    // And the file itself, were it sent along, does not belong.
    expect((await refused(byHand(course, [...entries(), { name: `media/${sha(film)}.mp4`, data: film }]))).reason).toBe("stray");
  });

  it("states its limits", () => {
    expect(COURSE_ROOM).toEqual({ courseBytes: 8 * 1024 * 1024, textCharacters: 100_000, listItems: 10_000, values: 300_000, depth: 40, kindBytes: { picture: 15 * 1024 * 1024, audio: 60 * 1024 * 1024, captions: 1024 * 1024, document: 25 * 1024 * 1024 } });
    expect(COURSE_FILE_LIMITS).toEqual({ ...UNZIP_LIMITS, ...COURSE_ROOM });
  });
});

/** A course's text packed so that it grows less than 200 times: whoever makes a hostile file chooses how it is packed. */
const packedLoosely = (text: string) => ({ course: { body: new Uint8Array(deflateRawSync(words(text), { level: 0 })) } });
/** The own course as text, with one change made to the parsed file before it is written. */
function changedText(change: (file: { course: SlideCourse & Record<string, unknown> }) => void): string {
  const file = JSON.parse(fileText(ownCourse().course));
  change(file);
  return JSON.stringify(file);
}
/** Refused, in a sentence, within a few seconds, without the process growing by hundreds of megabytes. */
async function turnedAway(text: string, media = entries()) {
  const zip = byHand(text, media, packedLoosely(text));
  const before = process.memoryUsage().rss, started = performance.now();
  const opened = await refused(zip);
  expect(performance.now() - started, `${Math.round(performance.now() - started)} ms`).toBeLessThan(3000);
  expect(process.memoryUsage().rss - before).toBeLessThan(400 * 1024 * 1024);
  return { opened, zip };
}

describe("a course file made to be slow, large or sly", () => {
  it("is turned away at once when one script is very long: a 20 KB file must not hold the opener for minutes", async () => {
    for (const repeats of [100_000, 1_000_000]) {
      const text = changedText(file => { file.course.sections[0].slides[0].narration!.script = "1. ".repeat(repeats); });
      const { opened } = await turnedAway(text);
      expect(opened.reason).toBe("course-shape");
      expect(opened.problem).toBe(`This course file cannot be opened. One piece of text in the course is ${(repeats * 3).toLocaleString("en-US")} characters long. The most one piece of text can be is 100,000 characters.`);
    }
    // Packed as tightly as it can be, the same file is 5 KB, and is refused before it is unpacked.
    const tight = changedText(file => { file.course.sections[0].slides[0].narration!.script = "1. ".repeat(1_000_000); });
    expect((await refused(byHand(tight, entries()))).reason).toBe("ratio");
  });

  it("is turned away before the format is checked when it holds far more than a course does: a 44 KB file must not use up the memory", async () => {
    const zeros = (count: number) => changedText(() => {}).replace('"media":[', `"media":[${"0,".repeat(count)}`);
    const long = await turnedAway(zeros(4_200_000));
    expect(long.zip.length).toBeGreaterThan(8 * 1024 * 1024);
    expect(long.opened.reason).toBe("course-size");
    const list = await turnedAway(zeros(1_000_000));
    expect(list.opened.reason).toBe("course-shape");
    expect(list.opened.problem).toMatch(/^This course file cannot be opened\. One list in the course has 1,000,0\d\d items\. The most one list can have is 10,000\.$/);
    expect(list.opened.details).toEqual([]);
    // No one list is too long, but there are too many values in all.
    const many = await turnedAway(changedText(file => { file.course.padding = Array.from({ length: 40 }, () => Array.from({ length: 9_000 }, () => 0)); }));
    expect(many.opened.problem).toBe("This course file cannot be opened. The course holds more than 300,000 separate values (its words, numbers, lists and settings). That is the most a course file can hold.");
    // Lists inside lists, far deeper than the check could follow.
    for (const depth of [41, 5_000, 2_000_000]) {
      const deep = await turnedAway(`{"format":"slide-course","version":1,"course":${"[".repeat(depth)}${"]".repeat(depth)}}`);
      expect(["course-shape", "course-text"], String(depth)).toContain(deep.opened.reason);
    }
    expect((await turnedAway(`{"format":"slide-course","version":1,"course":${"[".repeat(41)}${"]".repeat(41)}}`)).opened.problem).toBe("This course file cannot be opened. The course holds lists inside lists more deeply than a slide course does.");
    // A part with a great many fields, and one field with a very long name.
    const fields = await turnedAway(changedText(file => { for (let n = 0; n < 10_001; n++) file.course[`f${n}`] = 0; }));
    expect(fields.opened.problem).toMatch(/One list in the course has 10,0\d\d items\./);
    const name = await turnedAway(changedText(file => { file.course["n".repeat(100_001)] = 0; }));
    expect(name.opened.problem).toMatch(/One name in the course is 100,001 characters long\./);
  });

  it("is turned away when thousands of media items name one file, and opens at once with as many as a course can have", async () => {
    const naming = (count: number) => changedText(file => {
      const first = file.course.media.find(item => item.id === "mownpic001")!;
      for (let n = 0; n < count; n++) file.course.media.push({ ...first, id: `m${n.toString(36).padStart(9, "0")}` });
    });
    const { opened } = await turnedAway(naming(40_000));
    expect(opened.reason).toBe("course-shape");
    expect(opened.problem).toMatch(/One list in the course has 40,0\d\d items\./);
    // Just inside the room: 9,900 items naming one picture. It opens, and quickly.
    const text = naming(9_900), started = performance.now();
    const within = await open(byHand(text, entries(), packedLoosely(text)));
    expect(within.ok && within.media.length).toBe(4);
    expect(performance.now() - started).toBeLessThan(5000);
  });

  it("does not let the most a course in the room can ask of the check take more than seconds", async () => {
    // Every slide's script as long as a piece of text may be, made of list numbers, then of short forms, then of stops.
    for (const unit of ["1. ", "e.g. ", "a. ", ".\" "]) {
      const text = changedText(file => {
        const slide = file.course.sections[0].slides[0];
        slide.narration!.script = unit.repeat(Math.floor(100_000 / unit.length));
        for (let n = 0; n < 60; n++) file.course.sections[0].slides.push({ ...structuredClone(slide), id: `slide${String(n).padStart(5, "0")}`, number: 1000 + n });
        file.course.nextNumber = 2000;
      });
      expect(text.length).toBeLessThan(8 * 1024 * 1024);
      const started = performance.now();
      const opened = await open(byHand(text, entries(), packedLoosely(text)));
      expect(opened.ok, opened.ok ? "" : opened.problem).toBe(false);
      expect(performance.now() - started, unit).toBeLessThan(6000);
    }
  });

  it("is refused when its course names a path outside the application's own files, however the path is written", async () => {
    const naming = (src: string) => changedText(file => { file.course.media.push({ id: "mtravers01", kind: "document", src, type: "application/pdf", bytes: 10, title: "A sheet" }); });
    const sly = ["/../package.json", "/../../../../Users/someone/Documents/secret.pdf", "/..\\..\\..\\Windows\\win.ini", "/C:/Windows/win.ini", "/%2e%2e/%2e%2e/secret.html", "/a//b.pdf", "/a/./b.pdf", "/a/.hidden", "/a/b.pdf.", "/nul", "/a/COM1.pdf", "/a/b.pdf?x=1", "/a/b.pdf#x", `/${"a".repeat(400)}`, "/a/b\u202e.pdf"];
    for (const src of sly) {
      // Refused even when the caller's own list holds the same words: a path that is not plain is never the application's.
      for (const list of [KNOWN, [...KNOWN, src]]) {
        const opened = await refused(byHand(naming(src), entries()), {}, NODE_UNZIP, list);
        expect(opened.reason, src).toBe("path");
        expect(opened.problem, src).toBe("This course file cannot be opened. Its course names a file that is not one of this application's own files and is not in the course file:");
        expect(opened.details).toHaveLength(1);
      }
    }
    // A plain path the application does not have is refused; the same path opens once the application lists it.
    const plainText = naming("/downloads/other/sheet.pdf");
    const unknown = await refused(byHand(plainText, entries()));
    expect(unknown.reason).toBe("path");
    expect(unknown.details).toEqual(["/downloads/other/sheet.pdf"]);
    expect((await open(byHand(plainText, entries()), NODE_UNZIP, {}, [...KNOWN, "/downloads/other/sheet.pdf"])).ok).toBe(true);
    // An application that says nothing has no files of its own: a course may then name only what the course file holds.
    const two = changedText(file => { file.course.media.push({ id: "mother0001", kind: "document", src: "/downloads/other/sheet.pdf", type: "application/pdf", bytes: 10, title: "A sheet" }); });
    const none = await refused(byHand(two, entries()), {}, NODE_UNZIP, []);
    expect(none.reason).toBe("path");
    expect(none.problem).toBe("This course file cannot be opened. Its course names 2 files that are not this application's own files and are not in the course file:");
    expect(none.details).toEqual(["/images/leading-others/guides/5.webp", "/downloads/other/sheet.pdf"]);
  });

  it("shows nothing of a hostile course that cannot be seen, turns the text or piles marks on a letter", async () => {
    const sly = "A\u2028B\u2029C\u{e0041}D\u3164E\u180eF\ufe0fG\ufff9H\ud800I\u00a0J" + "e" + "\u0301".repeat(300);
    const text = changedText(file => {
      file.course.sections[0].title = sly;
      (file.course.sections[0].slides[0] as Record<string, unknown>).unknown = 1;
      file.course.media[0].type = `text/${"a".repeat(50)}`;
    });
    const opened = await refused(byHand(text, entries()));
    expect(opened.reason).toBe("course-format");
    // A line end or a space of any kind is one plain space; what cannot be seen is left out.
    expect(opened.details[0]).toMatch(/^Section 1 "A B CDEFGHI Je\u0301{3}"/);
    for (const line of [opened.problem, ...opened.details]) {
      expect(line).not.toMatch(/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}]|\p{M}{4}/u);
      expect(line).not.toMatch(/\u00a0/);
    }
    // The format's name is the file's own word, and may be markup. It is never repeated.
    const markup = await refused(byHand(JSON.stringify({ format: "<img src=x onerror=alert(1)>", version: 1, course: {} }), entries()));
    expect(markup.problem).toBe("This course file cannot be opened. This file does not hold a slide course.");
  });

  it("keeps the words of every language whole when it makes them safe to show", () => {
    // A Persian word written with a joiner that keeps two letters apart, a Hindi one with a joiner that binds them,
    // a family made of four picture characters, and a heart in its color form.
    for (const words of ["می\u200cخواهم", "क्\u200dष", "\u{1f468}\u200d\u{1f469}\u200d\u{1f467}\u200d\u{1f466}", "\u2764\ufe0f", "Tiếng Việt", "Af-Soomaali", "Hmoob", "ကညီ", "العربية", "计划会议"]) {
      expect(tidy(`Section ${words} here`), words).toBe(`Section ${words} here`);
    }
    // The same joiners where they join nothing are left out, as is everything that turns the text or cannot be seen.
    expect(tidy("a \u200d b\u200c\u200c\u200cc \u200cd\u200c")).toBe("a bc d");
    expect(tidy("safe\u202egnp.exe \u2066x\u2069 \u061cy \ufeffz \ufe0fw")).toBe("safegnp.exe x y z w");
    expect(tidy("a\u0000b\tc\r\nd\u2028e\u3000f")).toBe("a b c d e f");
    expect(tidy(`e${"\u0301".repeat(300)}`)).toBe("e\u0301\u0301\u0301");
    expect(tidy("\ud83d \udc00 \uffff\ufdd0 ok")).toBe("ok");
    expect(tidy("x".repeat(500))).toBe(`${"x".repeat(240)}…`);
    expect(tidy("\u{1f600}".repeat(300), 10)).toBe(`${"\u{1f600}".repeat(10)}…`);
    expect(tidy("<b>&amp;</b>")).toBe("<b>&amp;</b>");
  });

  it("gives back the course's text as a course file is written, not the text the file held", async () => {
    const real = fileText(ownCourse().course);
    // The same name twice in one part: the last one is the one that is read, so the first can say anything.
    const doubled = `{"format":"other","version":7,"course":{"sly":true},${real.trimStart().slice(1)}`;
    const opened = await open(byHand(doubled, entries()));
    if (!opened.ok) throw new Error(opened.problem);
    expect(opened.text).toBe(real);
    expect(opened.text).not.toContain("sly");
    expect(fileText(opened.file.course)).toBe(real);
  });

  it("is refused when its course is text with bytes that are not UTF-8 inside it", async () => {
    const { course } = ownCourse();
    const text = Buffer.from(fileText(course), "utf8");
    const at = text.indexOf(course.title);
    expect(at).toBeGreaterThan(0);
    // One byte of the title is no longer text. Read loosely it would become a mark of doubt, and the course would open.
    text[at + 2] = 0xff;
    const opened = await refused(byHand(new Uint8Array(text), entries()));
    expect(opened.reason).toBe("course-text");
  });

  it("is refused, not thrown, when the bytes cannot be read from the disk", async () => {
    const data = byHand(ownCourse().course, entries());
    for (const failAt of [0, 1, 2, 3]) {
      let reads = 0;
      const source: ByteSource = { size: data.length, read: (at, length) => { if (reads++ === failAt) throw new Error("EIO: i/o error, read \u0007 C:\\Users\\someone\\course.zip"); return data.subarray(at, at + length); } };
      const opened = await refused(source);
      expect(opened.reason, String(failAt)).toBe("read");
      expect(opened.problem).toBe("This course file cannot be opened. It could not be read from where it is kept. Try again, or copy the file to this computer first.");
    }
  });
});

describe("a course on its own, as text (.slides.json)", () => {
  /** Opens a course's text as an application that has the example course's own files would. */
  const openText = (text: string | Uint8Array | ByteSource, applicationFiles: Iterable<string> = KNOWN, limits: Partial<CourseFileLimits> = {}) =>
    openCourseText(typeof text === "string" ? fromBytes(words(text)) : text instanceof Uint8Array ? fromBytes(text) : text, { applicationFiles, limits });
  async function turnedDown(text: string | Uint8Array | ByteSource, limits: Partial<CourseFileLimits> = {}) {
    const opened = await openText(text, KNOWN, limits);
    if (opened.ok) throw new Error("The course was opened, and should not have been.");
    plain(opened.problem);
    expect(opened.problem.startsWith("This course file cannot be opened. "), opened.problem).toBe(true);
    return opened;
  }

  it("opens as the course it is, and says which files it names that are not with it", async () => {
    const { course, own } = ownCourse();
    const opened = await openText(fileText(course));
    if (!opened.ok) throw new Error(opened.problem);
    expect(opened.text).toBe(fileText(course));
    expect(opened.file).toEqual(JSON.parse(fileText(course)));
    expect(opened.upgradedFrom).toBeUndefined();
    // Each added file once, in the order the course first names them. The application's own files are not missing.
    expect(opened.missing).toEqual([...own.keys()]);
    const whole = await openText(fileText(cleanCourse()));
    expect(whole.ok && whole.missing).toEqual([]);
    // A plain path the application does not have is missing too: nothing is read by it, and the file can be added again.
    const none = await openText(fileText(cleanCourse()), []);
    expect(none.ok && none.missing).toEqual(["/images/leading-others/guides/5.webp", "/audio/organizational-culture/c1.mp3"]);
    // Saved by a program that puts a mark in front of its text, it is the same course.
    const marked = await openText(new Uint8Array([0xef, 0xbb, 0xbf, ...words(fileText(course))]));
    expect(marked.ok && marked.text).toBe(fileText(course));
  });

  it("is refused by the same rules, in the same sentences, as the course in a course file", async () => {
    const { course } = ownCourse();
    const cases: [string, string | Uint8Array][] = [
      ["course-text", new Uint8Array([0x7b, 0xff, 0xfe, 0xc0, 0x7d])], ["course-text", ""], ["course-text", "{ format: slide-course"],
      ["course-format", JSON.stringify({ format: "course", version: 2, course: {} })], ["course-format", JSON.stringify(["a", "list"])], ["course-format", JSON.stringify({ format: "slide-course", version: 9, course })],
      ["course-format", changedText(file => { file.course.onload = "alert(1)"; file.course.sections[0].slides[1].title = ""; })],
      ["course-shape", changedText(file => { file.course.sections[0].slides[0].narration!.script = "1. ".repeat(100_000); })],
      ["kind", changedText(file => { file.course.media.push({ id: "mownvid001", kind: "video", src: `bucket:${"a".repeat(64)}.mp4`, type: "video/mp4", bytes: 6, transcript: ["Words."] }); })],
    ];
    for (const [reason, text] of cases) {
      const opened = await turnedDown(text), zipped = await refused(byHand(text, entries(), typeof text === "string" ? packedLoosely(text) : {}));
      expect(opened.reason).toBe(reason);
      expect({ problem: opened.problem, details: opened.details }).toEqual({ problem: zipped.problem, details: zipped.details });
    }
  });

  it("is refused when it names a path that is not plain, whatever the application has", async () => {
    for (const src of ["/../package.json", "/..\\..\\Windows\\win.ini", "/C:/Windows/win.ini", "/%2e%2e/secret.html", "/a//b.pdf", "/a/.hidden", "/nul", "/a/b.pdf?x=1"]) {
      const text = changedText(file => { file.course.media.push({ id: "mtravers01", kind: "document", src, type: "application/pdf", bytes: 10, title: "A sheet" }); });
      const opened = await openText(text, [...KNOWN, src]);
      if (opened.ok) throw new Error(`${src} was taken`);
      expect(opened.reason, src).toBe("path");
      expect(opened.problem, src).toBe("This course file cannot be opened. Its course names a file that is not one of this application's own files and is not in the course file:");
      expect(opened.details).toHaveLength(1);
    }
  });

  it("is refused when it is larger than a course can be, before any of it is read, and when it cannot be read", async () => {
    let reads = 0;
    const large = await turnedDown({ size: 9 * 1024 * 1024, read: () => { reads++; return new Uint8Array(); } });
    expect(large.reason).toBe("course-size");
    expect(large.problem).toBe("This course file cannot be opened. Its course is 9 MB. The most a course can be is 8 MB.");
    expect(reads).toBe(0);
    const failing = await turnedDown({ size: 100, read: () => { throw new Error("EIO: i/o error, read C:\\Users\\someone\\course.slides.json"); } });
    expect(failing.reason).toBe("read");
    expect(failing.problem).toBe("This course file cannot be opened. It could not be read from where it is kept. Try again, or copy the file to this computer first.");
  });
});
