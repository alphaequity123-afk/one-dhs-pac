import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { crc32, inflateRawSync } from "node:zlib";
import { afterAll, describe, expect, it } from "vitest";
import { checks, placesOf, stopping, unusedFiles, type CourseFiles } from "@/lib/courses/builder/checks";
import { apply, newCourse, openFile, toCourse, toFile, type Action, type Draft } from "@/lib/courses/builder/draft";
import {
  fileEntries, FILE_TYPES, fitsName, fromBase64, inFileAddress, m4aSeconds, mp3Seconds, nameFor, pdfPages, readFiles, recordingSeconds, rewriteInFile, toBase64, usedNames, type InFile,
} from "@/lib/courses/builder/in-file";
import { mp3Seconds as nodeMp3Seconds, readMedia } from "@/lib/courses/builder/media";
import { BROWSER_ZIP, makePackages, packageEntries } from "@/lib/courses/builder/publish";
import { addCourse, copyCourse, deleteCourse, downloadText, fileText, memoryStore, recordOf } from "@/lib/courses/builder/store";
import { packages } from "@/lib/courses/engine/packages";
import { course as courseSchema } from "@/lib/courses/schema";
import { addCourse as addToApplication } from "@/scripts/courses/add";
import { coursePackages, exportCourse, kitFiles, NODE_ZIP, readSource } from "@/scripts/courses/export";
import { zip } from "@/scripts/courses/package/zip";

/** The photographs, recordings and documents an author adds in the builder, kept inside the course (in-file.ts). */
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const photoBytes = readFileSync("public/equity-toolkit-player/photos/lesson-01-960.webp");
const mp3 = readFileSync("public/equity-toolkit-player/audio/lesson-01-introduction.mp3");
const docx = readFileSync("public/equity-toolkit-player/downloads/Equity-Analysis-Planning-Sheet.docx");
const pdf = readFileSync("public/equity-toolkit-player/downloads/Equity-Analysis-Planning-Sheet.pdf");
const own: Record<string, InFile> = {
  "team-meeting-1a2b3c4d.webp": { type: "image/webp", name: "Team meeting.jpg", data: new Uint8Array(photoBytes) },
  "welcome-5e6f7a8b.mp3": { type: "audio/mpeg", name: "Welcome.mp3", data: new Uint8Array(mp3) },
  "planning-sheet-9c0d1e2f.docx": { type: DOCX, name: "Planning sheet.docx", data: new Uint8Array(docx) },
};
const [PHOTO, RECORDING, WORD] = Object.keys(own);
const seconds = recordingSeconds(own[RECORDING].data, "audio/mpeg");

const must = (draft: Draft, action: Action): Draft => { const result = apply(draft, action); if (result.refused) throw new Error(result.refused); return result.draft; };
const opened = (value: unknown, options?: { kept?: boolean }) => { const result = openFile(value, options); if (!result.ok) throw new Error(result.problem); return result; };
const keyOf = (draft: Draft, kind: string) => draft.course.lessons[0].blocks.find(entry => entry.block.kind === kind)!.key;

/** A course with the author's own photograph, recording and Word document, each well described. */
function withOwnFiles(): Draft {
  let draft = newCourse("Meeting a new colleague");
  for (const kind of ["image", "recording", "downloads"] as const) draft = must(draft, { type: "addBlock", lesson: "lesson-1", index: draft.course.lessons[0].blocks.length, kind });
  const target = (kind: string) => ({ at: "block" as const, lesson: "lesson-1", block: keyOf(draft, kind) });
  draft = must(draft, { type: "set", target: target("image"), path: ["photo"], value: { src: inFileAddress(PHOTO), alt: "Two colleagues talking over coffee at a small table.", width: 960, height: 640 } });
  draft = must(draft, { type: "set", target: target("recording"), path: ["recording"], value: { title: "Welcome", src: inFileAddress(RECORDING), seconds, transcript: [Array.from({ length: seconds }, () => "word").join(" ")] } });
  draft = must(draft, { type: "set", target: target("downloads"), path: ["items"], value: [{ title: "First-week planning sheet", type: "Word", pages: 2, href: inFileAddress(WORD) }] });
  return draft;
}

describe("a course file with the author's own files (version 2)", () => {
  it("opens as the same course, with the same bytes for every file", () => {
    const draft = withOwnFiles();
    const file = toFile(draft, own);
    expect(file.version).toBe(2);
    expect(Object.keys(file.media!).sort()).toEqual(Object.keys(own).sort());
    expect(file.media![WORD]).toMatchObject({ type: DOCX, name: "Planning sheet.docx" });
    const back = opened(JSON.parse(JSON.stringify(file)));
    expect(toFile(back.draft)).toEqual(toFile(draft));
    for (const [name, item] of Object.entries(own)) {
      expect(back.files[name].type).toBe(item.type);
      expect(back.files[name].name).toBe(item.name);
      expect(Buffer.from(back.files[name].data).equals(Buffer.from(item.data)), name).toBe(true);
    }
  });

  it("holds only the files the course uses", () => {
    const draft = withOwnFiles();
    const extra = { ...own, "left-over-00000000.png": { type: "image/png", name: "Left over.png", data: new Uint8Array([1, 2, 3]) } };
    expect(Object.keys(toFile(draft, extra).media!)).not.toContain("left-over-00000000.png");
  });

  it("still opens a version 1 file unchanged", () => {
    const draft = newCourse("Meeting a new colleague");
    const earlier = { ...toFile(draft), version: 1 };
    const back = opened(JSON.parse(JSON.stringify(earlier)));
    expect(toCourse(back.draft)).toEqual(toCourse(draft));
    expect(back.files).toEqual({});
  });

  it("stops with a plain message when an address has no file, or a file is of a kind a course cannot hold", () => {
    const file = JSON.parse(JSON.stringify(toFile(withOwnFiles(), own)));
    delete file.media[WORD];
    const missing = openFile(file);
    expect(missing.ok).toBe(false);
    expect(!missing.ok && missing.problem).toContain(`The course names a file the course file does not hold: ${WORD}.`);
    // A course this browser keeps has its files beside it, so its file opens without them.
    expect(openFile(file, { kept: true }).ok).toBe(true);

    const wrong = JSON.parse(JSON.stringify(toFile(withOwnFiles(), own)));
    wrong.media[WORD].type = "application/x-msdownload";
    const refused = openFile(wrong);
    expect(!refused.ok && refused.problem).toBe("“Planning sheet.docx” is a kind of file a course cannot hold. A course holds photographs (JPEG, PNG or WebP), recordings (MP3 or M4A), and Word, PDF, Excel, PowerPoint or plain text documents.");
    const broken = JSON.parse(JSON.stringify(toFile(withOwnFiles(), own)));
    broken.media[PHOTO].data = "not base64 at all!";
    expect(openFile(broken).ok).toBe(false);
  });

  it("names files in a way that fits an address on this site", () => {
    expect(nameFor("Team Meeting (final).JPG", "image/webp", "1a2b3c4d5e6f")).toBe("team-meeting-final-1a2b3c4d.webp");
    expect(nameFor("Résumé.docx", DOCX, "abcdef12")).toBe("resume-abcdef12.docx");
    expect(nameFor("Welcome.mp3", "audio/mpeg", "00ff00ff", name => name === "welcome-00ff00ff.mp3")).toBe("welcome-00ff00ff-2.mp3");
    for (const [name, item] of Object.entries(own)) expect(fitsName(name, item.type), name).toBe(true);
    expect(fitsName("../escape.webp", "image/webp")).toBe(false);
    expect(fitsName("photo.png", "image/webp")).toBe(false);
    expect(Object.values(FILE_TYPES).map(type => type.ending).sort()).toEqual(["doc", "docx", "jpg", "m4a", "mp3", "pdf", "png", "pptx", "txt", "webp", "xlsx"]);
  });

  it("turns bytes into base64 and back", () => {
    const bytes = new Uint8Array(200_000).map((_, i) => (i * 7) % 256);
    expect(toBase64(bytes)).toBe(Buffer.from(bytes).toString("base64"));
    expect(Buffer.from(fromBase64(toBase64(bytes))!).equals(Buffer.from(bytes))).toBe(true);
    expect(fromBase64("%%%")).toBeNull();
    expect(readFiles({ "a-00000000.webp": { type: "image/webp", name: "A.webp", data: toBase64(new Uint8Array([9])) } }).files["a-00000000.webp"].data).toEqual(new Uint8Array([9]));
  });

  it("finds every address of an own file, and changes them all", () => {
    const course = toCourse(withOwnFiles());
    expect(usedNames(course).sort()).toEqual(Object.keys(own).sort());
    const moved = rewriteInFile(course, name => `/course-media/example/${name}`);
    expect(usedNames(moved)).toEqual([]);
    expect(JSON.stringify(moved)).toContain(`/course-media/example/${WORD}`);
    expect(courseSchema.safeParse(moved).success).toBe(true);
  });
});

describe("replacing an own file", () => {
  it("puts the new file everywhere the old one was, keeping descriptions, transcripts and shown names", () => {
    const draft = withOwnFiles();
    const photo = must(draft, { type: "replaceFile", from: inFileAddress(PHOTO), to: inFileAddress("new-photo-00000000.webp"), width: 2560, height: 1440 });
    const image = photo.course.lessons[0].blocks.find(entry => entry.block.kind === "image")!.block;
    expect(image.kind === "image" && image.photo).toEqual({ src: inFileAddress("new-photo-00000000.webp"), alt: "Two colleagues talking over coffee at a small table.", width: 2560, height: 1440 });
    const sound = must(draft, { type: "replaceFile", from: inFileAddress(RECORDING), to: inFileAddress("new-take-00000000.mp3"), seconds: 95 });
    const recording = sound.course.lessons[0].blocks.find(entry => entry.block.kind === "recording")!.block;
    expect(recording.kind === "recording" && [recording.recording.src, recording.recording.seconds, recording.recording.title]).toEqual([inFileAddress("new-take-00000000.mp3"), 95, "Welcome"]);
    const sheet = must(draft, { type: "replaceFile", from: inFileAddress(WORD), to: inFileAddress("sheet-00000000.pdf"), pages: 3, document: "PDF" });
    const downloads = sheet.course.lessons[0].blocks.find(entry => entry.block.kind === "downloads")!.block;
    expect(downloads.kind === "downloads" && downloads.items[0]).toEqual({ title: "First-week planning sheet", type: "PDF", pages: 3, href: inFileAddress("sheet-00000000.pdf") });
    expect(apply(draft, { type: "replaceFile", from: inFileAddress("not-used-00000000.png"), to: inFileAddress("x-00000000.png") }).refused).toBe("Nothing in the course uses that file.");
  });

  it("says where each file is used, as the checks name the place", () => {
    const draft = withOwnFiles();
    const places = placesOf(draft);
    expect(places.get(inFileAddress(PHOTO))).toEqual([{ where: "Lesson 1, Lesson 1: block 2, Photograph", lesson: "lesson-1", block: keyOf(draft, "image") }]);
    expect(places.get(inFileAddress(WORD))?.[0].where).toBe("Lesson 1, Lesson 1: block 4, Download");
  });
});

describe("what the builder reads from a file", () => {
  it("reads a recording's length from its bytes", () => {
    expect(seconds).toBe(Math.round(nodeMp3Seconds(mp3)));
    expect(mp3Seconds(new Uint8Array(mp3))).toBeCloseTo(nodeMp3Seconds(mp3), 3);
    // An M4A recording says its length in its movie header: here 3,000 units at 1,000 a second.
    const box = (type: string, body: number[]) => { const size = 8 + body.length; return [size >>> 24, (size >>> 16) & 255, (size >>> 8) & 255, size & 255, ...[...type].map(c => c.charCodeAt(0)), ...body]; };
    const u32 = (n: number) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
    const mvhd = box("mvhd", [0, 0, 0, 0, ...u32(0), ...u32(0), ...u32(1000), ...u32(183_000), ...new Array(80).fill(0)]);
    const m4a = new Uint8Array([...box("ftyp", [...[..."M4A "].map(c => c.charCodeAt(0)), 0, 0, 0, 0]), ...box("moov", mvhd)]);
    expect(m4aSeconds(m4a)).toBe(183);
    expect(recordingSeconds(m4a, "audio/mp4")).toBe(183);
    expect(recordingSeconds(new Uint8Array([1, 2, 3]), "audio/mp4")).toBe(0);
  });

  it("counts a PDF's pages", () => {
    expect(pdfPages(new Uint8Array(pdf))).toBeGreaterThan(0);
    expect(pdfPages(new Uint8Array([1, 2, 3]))).toBe(0);
  });
});

describe("files kept beside a course in this browser", () => {
  it("keeps the files a course file brought, writes them into the downloaded file, and opens that file again", async () => {
    const store = memoryStore();
    const record = await addCourse(store, withOwnFiles(), "course-1", 1, own);
    const kept = await store.listFiles("course-1");
    expect(kept.map(item => item.file).sort()).toEqual(Object.keys(own).sort());
    expect(kept.every(item => item.data instanceof Blob && item.print.length === 64)).toBe(true);
    const text = await downloadText(record.id, record.file, kept);
    const back = opened(JSON.parse(text));
    expect(Object.keys(back.files).sort()).toEqual(Object.keys(own).sort());
    expect(Buffer.from(back.files[RECORDING].data).equals(mp3)).toBe(true);
    // The fingerprint is taken of the course's own words, which name each file by a name that changes with its bytes.
    expect(record.fingerprint).toBe((await recordOf("course-1", withOwnFiles(), {}, 1)).fingerprint);
    expect(text.startsWith(fileText(record.id, record.file).replace(/\n}\n$/, ""))).toBe(true);
  });

  it("copies the files a course uses into its copy, and removes them with the course", async () => {
    const store = memoryStore();
    await addCourse(store, withOwnFiles(), "course-1", 1, { ...own, "left-over-00000000.png": { type: "image/png", name: "Left over.png", data: new Uint8Array([1]) } });
    const { record } = await copyCourse(store, "course-1", "A copy", 2);
    expect((await store.listFiles(record.id)).map(item => item.file).sort()).toEqual(Object.keys(own).sort());
    await deleteCourse(store, "course-1");
    expect(await store.listFiles("course-1")).toEqual([]);
    expect((await store.listFiles(record.id)).length).toBe(3);
  });
});

describe("checks of an author's own files", () => {
  const kept: CourseFiles = { files: Object.fromEntries(Object.entries(own).map(([name, item]) => [name, { type: item.type, name: item.name }])) };
  const media = readMedia();
  const image = (draft: Draft) => ({ at: "block" as const, lesson: "lesson-1", block: keyOf(draft, "image") });
  const rulesFor = (draft: Draft, block: string, files = kept) => checks(draft, media, {}, files).filter(item => item.block === block).map(item => item.rule);

  it("say nothing of a course whose files are all there and well described", () => {
    const draft = withOwnFiles();
    expect(checks(draft, media, {}, kept).filter(item => !["headings", "empty"].includes(item.rule))).toEqual([]);
  });

  it("notice a photograph with no description, a description that starts 'Image of', or one that is the file name", () => {
    let draft = withOwnFiles();
    const key = keyOf(draft, "image");
    for (const alt of ["Image of two colleagues talking.", "Photo of a desk at work", "team-meeting-1a2b3c4d.webp", "Team meeting.jpg", "Two people"]) {
      draft = must(draft, { type: "set", target: image(draft), path: ["photo", "alt"], value: alt });
      expect(rulesFor(draft, key), alt).toEqual(["description"]);
    }
    const message = checks(must(draft, { type: "set", target: image(draft), path: ["photo", "alt"], value: "Picture of a team" }), media, {}, kept).find(item => item.rule === "description")!.message;
    expect(message).toContain("starts by saying it is a picture");
  });

  it("notice a transcript that looks short for its recording", () => {
    let draft = withOwnFiles();
    const key = keyOf(draft, "recording");
    draft = must(draft, { type: "set", target: { at: "block", lesson: "lesson-1", block: key }, path: ["recording", "seconds"], value: 180 });
    draft = must(draft, { type: "set", target: { at: "block", lesson: "lesson-1", block: key }, path: ["recording", "transcript", 0], value: "Welcome to the team." });
    const found = checks(draft, media, {}, kept).filter(item => item.block === key);
    expect(found.map(item => item.message)).toEqual(["The transcript looks short for a 3-minute recording. Check that it has every word spoken."]);
  });

  it("notice a document whose shown name is still its file name", () => {
    let draft = withOwnFiles();
    const key = keyOf(draft, "downloads");
    draft = must(draft, { type: "set", target: { at: "block", lesson: "lesson-1", block: key }, path: ["items", 0, "title"], value: "Planning sheet.docx" });
    expect(rulesFor(draft, key)).toEqual(["download"]);
  });

  it("list the files nothing uses, unless a kept version still uses them", () => {
    let draft = withOwnFiles();
    draft = must(draft, { type: "deleteBlock", lesson: "lesson-1", block: keyOf(draft, "downloads") });
    expect(unusedFiles(draft, kept)).toEqual([WORD]);
    const unused = checks(draft, media, {}, kept).filter(item => item.rule === "unused");
    expect(unused).toMatchObject([{ file: WORD, message: "“Planning sheet.docx” is kept with this course, and nothing in the course uses it. Remove unused files, in Files, takes it away." }]);
    expect(unusedFiles(draft, { ...kept, inVersions: new Set([WORD]) })).toEqual([]);
  });

  it("stop publishing for a file still to add, naming its block, and for an own file that is not there", () => {
    const fresh = newCourse("A new course");
    const withPhoto = must(fresh, { type: "addBlock", lesson: "lesson-1", index: 1, kind: "image" });
    const stops = stopping(checks(withPhoto, media, {}, kept));
    expect(stops).toMatchObject([{ rule: "file", block: keyOf(withPhoto, "image"), where: expect.stringContaining("Photograph"), message: "No photograph has been chosen for this block yet." }]);
    const lost: CourseFiles = { files: { [PHOTO]: kept.files[PHOTO], [RECORDING]: kept.files[RECORDING] } };
    const gone = stopping(checks(withOwnFiles(), media, {}, lost));
    expect(gone.map(item => item.message)).toEqual([`“First-week planning sheet” names “${WORD}”, which is not kept with this course. Add the file again.`]);
  });
});

/** Reads a zip from its list of files, checking each checksum. */
function unzip(data: Uint8Array): Record<string, Buffer> {
  const buffer = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  const files: Record<string, Buffer> = {};
  const end = buffer.length - 22;
  let at = buffer.readUInt32LE(end + 16);
  for (let i = buffer.readUInt16LE(end + 10); i > 0; i--) {
    const length = buffer.readUInt16LE(at + 28), name = buffer.toString("utf8", at + 46, at + 46 + length), offset = buffer.readUInt32LE(at + 42);
    const packed = buffer.subarray(offset + 30 + length, offset + 30 + length + buffer.readUInt32LE(at + 20));
    files[name] = buffer.readUInt16LE(at + 10) ? inflateRawSync(packed) : packed;
    expect(crc32(files[name]), name).toBe(buffer.readUInt32LE(at + 16));
    at += 46 + length + buffer.readUInt16LE(at + 30) + buffer.readUInt16LE(at + 32);
  }
  return files;
}
const fromPublic = async (address: string) => { const path = join("public", address); return existsSync(path) ? new Uint8Array(readFileSync(path)) : undefined; };

describe("packages of a course with its own files", () => {
  it("hold each own file at course-media/in-file/<name>, in both packages and in the manifest, with the page as before", () => {
    const course = courseSchema.parse(toCourse(withOwnFiles()));
    const made = packages({ id: "meeting", course, look: { backgrounds: {} }, home: "", address: "https://example.org", kit: kitFiles(), file: at => own[at.split("/").pop()!]?.data });
    for (const name of Object.keys(own)) {
      expect(made.web.map(entry => entry.name)).toContain(`course-media/in-file/${name}`);
      expect(made.scorm.map(entry => entry.name)).toContain(`course-media/in-file/${name}`);
    }
    const manifest = new TextDecoder().decode(made.scorm[0].data);
    for (const name of Object.keys(own)) expect(manifest).toContain(`<file href="course-media/in-file/${name}"/>`);
    const page = (entries: typeof made.web) => new TextDecoder().decode(entries.find(entry => entry.name === "index.html")!.data);
    const scripts = (html: string) => [...html.matchAll(/<script src="([^"]+)"><\/script>|<link rel="stylesheet" href="([^"]+)">/g)].map(match => match[1] ?? match[2]);
    expect(scripts(page(made.web))).toEqual(["equity-toolkit-player/style.css", "equity-toolkit-additions/additions.css", "course-copy/copy.css", "course-copy/course-data.js", "course-copy/copy.js", "equity-toolkit-player/app.js"]);
    expect(scripts(page(made.scorm))).toEqual(["equity-toolkit-player/style.css", "equity-toolkit-additions/additions.css", "course-copy/copy.css", "course-copy/course-data.js", "course-copy/scorm.js", "course-copy/copy.js", "equity-toolkit-player/app.js"]);
    const styled = packages({ id: "meeting", course, look: { backgrounds: { "lesson-1": course.lessons[0].blocks.map((_, i) => i === 0 ? "blue" : "white") } }, home: "", address: "https://example.org", kit: kitFiles(), file: at => own[at.split("/").pop()!]?.data });
    expect(scripts(page(styled.scorm))).toEqual(["equity-toolkit-player/style.css", "equity-toolkit-additions/additions.css", "course-copy/copy.css", "course-copy/look.css", "course-copy/course-data.js", "course-copy/look.js", "course-copy/scorm.js", "course-copy/copy.js", "equity-toolkit-player/app.js"]);
  });

  it("are the same files whether the builder makes them in the browser or the command line does (the Toolkit course)", async () => {
    const source = readSource("equity-analysis-toolkit");
    const cli = coursePackages("equity-analysis-toolkit");
    const browser = await packageEntries({ id: source.id, course: source.course, look: source.look, home: "/learn/equity-toolkit", address: "https://dsd.peopleaccessculture.com", files: {}, fetch: fromPublic });
    for (const kind of ["web", "scorm"] as const) {
      expect(browser[kind].map(entry => entry.name)).toEqual(cli[kind].map(entry => entry.name));
      for (const [i, entry] of browser[kind].entries()) expect(Buffer.from(entry.data).equals(cli[kind][i].data), entry.name).toBe(true);
    }
    // Zipped with CompressionStream and the CRC-32 table, they unzip to the same bytes as the command line's zips.
    const zipped = await makePackages({ id: source.id, course: source.course, look: source.look, home: "/learn/equity-toolkit", address: "https://dsd.peopleaccessculture.com", files: {}, fetch: fromPublic, zip: BROWSER_ZIP });
    for (const [kind, data] of [["web", zipped.web], ["scorm", zipped.scorm]] as const) {
      const fromBrowser = unzip(data), fromCli = unzip(zip(cli[kind], NODE_ZIP));
      expect(Object.keys(fromBrowser)).toEqual(Object.keys(fromCli));
      for (const name of Object.keys(fromCli)) expect(fromBrowser[name].equals(fromCli[name]), name).toBe(true);
    }
  }, 120_000);
});

describe("the command line and a course file from the builder", () => {
  const base = mkdtempSync(join(tmpdir(), "course-files-"));
  afterAll(() => rmSync(base, { recursive: true, force: true }));
  const coursePath = join(base, "meeting-a-new-colleague.course.json");
  writeFileSync(coursePath, JSON.stringify({ ...toFile(withOwnFiles(), own), id: "course-1" }));
  const realCourses = readdirSync("data/courses").sort();

  it("course:export puts the own files in both zips", () => {
    const written = exportCourse(coursePath, { out: join(base, "out") });
    expect(written.map(item => item.path.split("/").pop())).toEqual(["meeting-a-new-colleague-web.zip", "meeting-a-new-colleague-scorm12.zip"]);
    for (const { path } of written) {
      const files = unzip(readFileSync(path));
      for (const [name, item] of Object.entries(own)) expect(files[`course-media/in-file/${name}`]?.equals(Buffer.from(item.data)), `${path} ${name}`).toBe(true);
    }
  });

  it("course:add writes the course and its files with their new addresses, and will not overwrite them", () => {
    const added = addToApplication(coursePath, base);
    expect(added.course).toBe("data/courses/meeting-a-new-colleague.json");
    expect(added.files.sort()).toEqual(Object.keys(own).map(name => `public/course-media/meeting-a-new-colleague/${name}`).sort());
    const written = JSON.parse(readFileSync(join(base, added.course), "utf8"));
    expect(usedNames(written)).toEqual([]);
    expect(JSON.stringify(written)).toContain(`"/course-media/meeting-a-new-colleague/${PHOTO}"`);
    expect(courseSchema.safeParse(written).success).toBe(true);
    for (const name of Object.keys(own)) expect(readFileSync(join(base, "public/course-media/meeting-a-new-colleague", name)).equals(Buffer.from(own[name].data))).toBe(true);
    expect(() => addToApplication(coursePath, base)).toThrow("There is already a course named meeting-a-new-colleague in data/courses/.");
    // The course it added exports from data/courses/ like any other.
    expect(coursePackages("meeting-a-new-colleague", base).web.map(entry => entry.name)).toContain(`course-media/meeting-a-new-colleague/${WORD}`);
    // The repository's own courses were not touched.
    expect(readdirSync("data/courses").sort()).toEqual(realCourses);
  });

  it("course:add keeps block backgrounds beside the course, and refuses a name the site uses", () => {
    const draft = must(withOwnFiles(), { type: "background", lesson: "lesson-1", block: keyOf(withOwnFiles(), "image"), value: "blue" });
    const styledPath = join(base, "with-colour.course.json");
    writeFileSync(styledPath, JSON.stringify(toFile(draft, own)));
    const added = addToApplication(styledPath, base);
    expect(added.look).toBe("data/courses/with-colour.look.json");
    expect(readSource("with-colour", base).look).toEqual(toFile(draft).look);
    const reserved = join(base, "in-file.course.json");
    writeFileSync(reserved, JSON.stringify(toFile(withOwnFiles(), own)));
    expect(() => addToApplication(reserved, base)).toThrow("A course cannot be named in-file");
  });

  it("runs from npm, and says what to give it", () => {
    expect(JSON.parse(readFileSync("package.json", "utf8")).scripts["course:add"]).toBe("node scripts/courses/add.ts");
    let said = "";
    try { execFileSync("node", ["scripts/courses/add.ts"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }); } catch (error) { said = String((error as { stderr: string }).stderr); }
    expect(said).toContain("Give the path of a course file: npm run course:add -- path/to/<name>.course.json");
  });
});

it("an own file's bytes survive the course file as JSON", () => {
  const entries = fileEntries(toCourse(withOwnFiles()), own);
  expect(readFiles(JSON.parse(JSON.stringify(entries))).files[PHOTO].data).toEqual(own[PHOTO].data);
});
