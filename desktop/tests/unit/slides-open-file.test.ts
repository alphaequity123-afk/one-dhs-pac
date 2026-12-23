import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { crc32, deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { COURSE_ENTRY, ENDINGS } from "@/lib/slides/course-file";
import { fileText, toFile } from "@/lib/slides/draft";
import { courseFile } from "@/lib/slides/publish";
import type { MediaItem, SlideCourse } from "@/lib/slides/schema";
import { SLIDE_KIT } from "@/scripts/courses/package/slides";
import { cleanCourse } from "@/tests/fixtures/slides/check-courses";
import { rawZip, words, type RawEntry } from "@/tests/zip-raw";
import { FULL } from "../../shared/bridge";
import { disk } from "../../main/atomic";
import { REMOVING } from "../../main/store";
import { SLIDES } from "../../slides/main/slide-store";
import { SLIDE_FILE, slideKeptAddress } from "../../slides/shared/bridge";
import { failure, filesWith, scratch } from "./help";
import { joined, saidBy } from "./slides-joined";

// Opening a course file in Slide Builder. The main process reads the file, checks all of it, writes what it holds as
// a new course's own files and answers with that course as the list shows it. The page never reads the file and never
// learns where it was. A file that is refused is refused in a sentence, and leaves nothing behind.
const folder = scratch();
const TOKEN = "0123456789abcdef0123456789abcdef";
const CANNOT = "This course file cannot be opened.";
const UNREAD = `${CANNOT} It could not be read from where it is kept. Try again, or copy the file to this computer first.`;
const sha = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const png = (width: number, height: number) => { const bytes = Buffer.alloc(64, 7); bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]); bytes.writeUInt32BE(width, 16); bytes.writeUInt32BE(height, 20); return new Uint8Array(bytes); };

/** What the author of the course below added to it: a picture, a recording, a captions file and a document. */
const ADDED = {
  png: { bytes: png(640, 480), type: "image/png", is: { kind: "picture", width: 640, height: 480 } },
  mp3: { bytes: new Uint8Array(readFileSync(new URL("../../../public/audio/organizational-culture/c1.mp3", import.meta.url))), type: "audio/mpeg", is: { kind: "audio", seconds: expect.closeTo(10.4, 0) } },
  vtt: { bytes: words("WEBVTT\n\n00:00.000 --> 00:10.416\nChoose a time that works for the people\nwho most need to be there.\n"), type: "text/vtt", is: { kind: "captions" } },
  pdf: { bytes: words("%PDF-1.4\n% a planning sheet\n"), type: "application/pdf", is: { kind: "document", title: "Planning sheet" } },
} as const;
const nameOf = (ending: keyof typeof ADDED) => `${sha(ADDED[ending].bytes)}.${ending}`;
const NAMES = (["mp3", "png", "vtt", "pdf"] as const).map(nameOf);

/** A course that names only its author's own files. */
function authored(change: (course: SlideCourse) => void = () => undefined): SlideCourse {
  const course = cleanCourse(), at = (id: string) => course.media.find(item => item.id === id)!;
  const own = (item: MediaItem, ending: keyof typeof ADDED) => Object.assign(item, { src: `bucket:${nameOf(ending)}`, type: ADDED[ending].type, bytes: ADDED[ending].bytes.length });
  own(at("mpicture01"), "png");
  own(at("maudio0001"), "mp3");
  delete own(at("mcaption02"), "vtt").cues;
  course.media.push(own({ id: "mowndoc001", kind: "document", type: "", bytes: 0, title: "Planning sheet" }, "pdf"));
  course.downloads.push({ id: "download01", title: "Planning sheet", media: "mowndoc001" });
  change(course);
  return course;
}
const held = new Map(Object.entries(ADDED).map(([ending, file]) => [`bucket:${nameOf(ending as keyof typeof ADDED)}`, file.bytes as Uint8Array]));
/** The course file Publish writes for a course. */
async function written(course: SlideCourse): Promise<Uint8Array> {
  const made = await courseFile({ file: toFile(course), read: async item => held.get(item.src!), applicationFiles: Object.values(SLIDE_KIT), zip: { deflate: async data => deflateRawSync(data, { level: 9 }), crc32: data => crc32(data) } });
  if (!made.ok) throw new Error(made.problems.join("\n"));
  const parts: Uint8Array[] = [];
  for await (const part of made.file.data()) parts.push(part.slice());
  return new Uint8Array(Buffer.concat(parts));
}
/** A course file made by hand, to be wrong in one way. */
const byHand = (course: SlideCourse | string, media: RawEntry[] = NAMES.map(name => ({ name: `media/${name}`, data: held.get(`bucket:${name}`)! }))) => rawZip([{ name: COURSE_ENTRY, data: words(typeof course === "string" ? course : fileText(course)), method: 8 }, ...media]);
const put = (at: string, name: string, bytes: Uint8Array | string) => { writeFileSync(join(at, name), bytes); return join(at, name); };
/** What is in the folder of courses: nothing but the courses that were opened. */
const inFolder = (root: string) => readdirSync(join(root, SLIDES)).sort();
const said = (call: Promise<unknown>) => call.then(() => "it was not refused", saidBy);

describe("a course file", () => {
  it("is opened from the place the person chose as a new course with the files it holds, and the list shows it", async () => {
    const root = folder(), from = folder(), at = joined(root), { page } = at, course = authored(), zip = await written(course);
    const path = at.answers.courseFile = put(from, "planning-a-meeting.slide-course.zip", zip);
    const answer = await page.slideOpenFile();
    expect(answer).toEqual({ opened: true, course: { id: course.id, title: "Planning a team meeting", slides: 2, changed: expect.any(Number), published: null }, notes: [] });
    expect(at.asked).toEqual(["open a course file"]);
    expect(await page.slideList()).toEqual({ courses: [answer.opened && answer.course], deleted: [] });
    expect((await page.slideOpen(course.id))!.file).toBe(fileText(course));
    // Its files are the course's own, each under the name the course has for it, byte for byte, with what each is beside it.
    const kept = join(root, SLIDES, course.id);
    expect(readdirSync(kept).sort()).toEqual(["about", "course.json", "files"]);
    expect(readdirSync(join(kept, "files")).sort()).toEqual([...NAMES].sort());
    for (const name of NAMES) expect(readFileSync(join(kept, "files", name)).equals(Buffer.from(held.get(`bucket:${name}`)!)), name).toBe(true);
    const files = await page.slideFiles(course.id);
    for (const [ending, file] of Object.entries(ADDED)) expect(files.find(item => item.src.endsWith(`.${ending}`)), ending).toEqual({ src: `bucket:${nameOf(ending as keyof typeof ADDED)}`, type: file.type, bytes: file.bytes.length, ...file.is });
    expect((await at.ask(slideKeptAddress(course.id, nameOf("png")))).status).toBe(200);
    // The file the person chose is as it was, and the page is not told where it is.
    expect(readFileSync(path).equals(Buffer.from(zip))).toBe(true);
    expect(JSON.stringify(answer)).not.toContain(from);
  });

  it("is a new course each time it is opened: never in place of one that is kept, changed or deleted", async () => {
    const root = folder(), at = joined(root), { page } = at, course = authored();
    at.answers.courseFile = put(folder(), "course.slide-course.zip", await written(course));
    const first = await page.slideOpenFile();
    if (!first.opened) throw new Error(JSON.stringify(first));
    const opened = (await page.slideOpen(course.id))!, mine = fileText({ ...course, title: "Changed here since" });
    expect(await page.slidePut(course.id, mine, opened.print)).toMatchObject({ kept: true });
    const second = await page.slideOpenFile();
    if (!second.opened) throw new Error(JSON.stringify(second));
    expect(second.course.id).not.toBe(course.id);
    expect(second.course.title).toBe("Planning a team meeting");
    expect((await page.slideOpen(course.id))!.file).toBe(mine);
    // The same course under its new id, and nothing else about it changed.
    expect((await page.slideOpen(second.course.id))!.file).toBe(fileText({ ...course, id: second.course.id }));
    expect((await page.slideFiles(second.course.id)).map(file => file.src.slice(7)).sort()).toEqual([...NAMES].sort());
    // A deleted course can still be restored, so its id is still its own.
    await page.slideRemove(course.id);
    const third = await page.slideOpenFile();
    if (!third.opened) throw new Error(JSON.stringify(third));
    expect(new Set([course.id, second.course.id, third.course.id]).size).toBe(3);
    expect(await page.slideRestore(course.id)).toBe(true);
    expect((await page.slideOpen(course.id))!.file).toBe(mine);
    expect((await page.slideList()).courses).toHaveLength(3);
    // Two at the same moment are two courses.
    const both = await Promise.all([page.slideOpenFile(), page.slideOpenFile()]);
    expect(new Set(both.map(answer => answer.opened && answer.course.id)).size).toBe(2);
    expect((await page.slideList()).courses).toHaveLength(5);
  });

  it("chosen from the menu is opened by the word the page was told, once, and no window is shown for it", async () => {
    const root = folder(), at = joined(root), { page } = at, course = authored();
    at.chosen.set(TOKEN, { path: put(folder(), "course.slide-course.zip", await written(course)), name: "course.slide-course.zip" });
    expect(await page.slideOpenFile(TOKEN)).toMatchObject({ opened: true, course: { id: course.id } });
    const again = { opened: false, why: "refused", problem: "That course file was chosen too long ago, or has been opened already. Choose it again." };
    expect(await page.slideOpenFile(TOKEN)).toEqual(again);
    expect(await page.slideOpenFile("f".repeat(32))).toEqual(again);
    expect(at.asked).toEqual([]);
    expect(inFolder(root)).toEqual([course.id]);
  });

  it("is not opened when the person chooses none, and nothing is asked while the courses folder cannot be opened", async () => {
    const root = folder(), at = joined(root), { page } = at;
    expect(await page.slideOpenFile()).toEqual({ opened: false, why: "canceled" });
    expect(await page.slideList()).toEqual({ courses: [], deleted: [] });
    const gone = joined(join(root, "gone"), { last: join(root, "gone") });
    expect(await said(gone.page.slideOpenFile())).toBe("The courses folder is not where it was.");
    expect(gone.asked).toEqual([]);
  });

  it("may name the program's own files, and brings nothing for them", async () => {
    const root = folder(), at = joined(root), { page } = at;
    const course = authored(made => { made.media.push({ id: "mlogo00001", kind: "picture", src: "/equity-toolkit-player/logo-3x.webp", type: "image/webp", bytes: 7000, width: 600, height: 200, alt: "Minnesota Department of Human Services" }); });
    at.answers.courseFile = put(folder(), "course.slide-course.zip", await written(course));
    expect(await page.slideOpenFile()).toMatchObject({ opened: true, notes: [] });
    expect(readdirSync(join(root, SLIDES, course.id, "files")).sort()).toEqual([...NAMES].sort());
  });

  it("keeps every ending a course file can hold under a name the program gives its own files", () => {
    for (const ending of ENDINGS) expect(SLIDE_FILE.test(`${"a1".repeat(32)}.${ending}`), ending).toBe(true);
  });
});

describe("a course file that is refused", () => {
  it("is refused in one sentence that says why, as text, and nothing is made", async () => {
    const root = folder(), from = folder(), at = joined(root), { page } = at, course = authored();
    const sly = authored(made => { made.sections[0].title = "<img src=x onerror=alert(1)> & more"; made.sections[0].slides[1].title = ""; (made.sections[0].slides[0] as Record<string, unknown>).more = 1; });
    const other = words("ID3 a recording nobody asked for");
    const cases: [string, Uint8Array | string, string | RegExp][] = [
      ["a text.zip", "these are only words", `${CANNOT} It is not a zip file.`],
      ["empty.zip", "", `${CANNOT} It is not a zip file.`],
      ["empty.slides.json", "", `${CANNOT} Its course is not kept as text that can be read.`],
      ["climbs.zip", rawZip([{ name: COURSE_ENTRY, data: words(fileText(course)), method: 8 }, { name: "../../evil.exe", data: words("x") }]), /steps out of the zip's own folder/],
      ["no course.zip", rawZip([{ name: `media/${nameOf("png")}`, data: ADDED.png.bytes }]), `${CANNOT} It holds no course: there is no course.slides.json in it.`],
      // The website's own pictures are not this program's.
      ["names another place.zip", byHand(authored(made => { made.media.push({ id: "msite00001", kind: "picture", src: "/images/welcome/opening-dsd.webp", type: "image/webp", bytes: 10, width: 4, height: 4, alt: "A picture." }); })), `${CANNOT} Its course names a file that is not one of this application's own files and is not in the course file: /images/welcome/opening-dsd.webp.`],
      ["without two.zip", byHand(course, NAMES.slice(2).map(name => ({ name: `media/${name}`, data: held.get(`bucket:${name}`)! }))), `${CANNOT} Its course names 2 files that are not in it: ${nameOf("png")}, ${nameOf("mp3")}.`],
      ["one too many.zip", byHand(course, [...NAMES.map(name => ({ name: `media/${name}`, data: held.get(`bucket:${name}`)! })), { name: `media/${sha(other)}.mp3`, data: other }]), /It holds a file its course does not use/],
      ["page course.json", JSON.stringify({ format: "course", version: 2, course: {} }), `${CANNOT} This file holds "course", not a slide course.`],
      ["another program's.json", "[1, 2, 3]", `${CANNOT} This file does not hold a slide course.`],
      ["hostile.zip", byHand(JSON.stringify(toFile(sly))), /^This course file cannot be opened\. Its course does not fit the slide course format: Section 1 "<img src=x onerror=alert\(1\)> & more".+\.$/s],
    ];
    for (const [name, bytes, sentence] of cases) {
      at.answers.courseFile = put(from, name, bytes);
      const answer = await page.slideOpenFile();
      expect(answer, name).toEqual({ opened: false, why: "refused", problem: typeof sentence === "string" ? sentence : expect.stringMatching(sentence) });
      expect(JSON.stringify(answer), name).not.toContain(from);
    }
    // Not there any more, and not a file at all.
    at.answers.courseFile = join(from, "gone.slide-course.zip");
    expect(await page.slideOpenFile()).toEqual({ opened: false, why: "refused", problem: UNREAD });
    mkdirSync(join(from, "a folder.zip"));
    at.answers.courseFile = join(from, "a folder.zip");
    expect(await page.slideOpenFile()).toEqual({ opened: false, why: "refused", problem: UNREAD });
    expect(inFolder(root)).toEqual([]);
    expect(await page.slideList()).toEqual({ courses: [], deleted: [] });
  });

  it("leaves nothing when the disk fills or fails part-way, and says so", async () => {
    const root = folder(), course = authored(), path = put(folder(), "course.slide-course.zip", await written(course));
    for (const code of ["ENOSPC", "EIO"]) {
      let files = 0;
      const at = joined(root, { fs: filesWith({ open: async (name, ...rest) => { if (/[\\/]files[\\/][^\\/]+\.tmp$/.test(String(name)) && ++files === 3) throw failure(code); return disk.open(name, ...rest); } }) });
      at.answers.courseFile = path;
      const words = await said(at.page.slideOpenFile());
      expect(files, code).toBe(3);
      if (code === "ENOSPC") expect(words).toBe(FULL); else expect(words).toMatch(/^The disk could not give or take one of the course's files\./);
      expect(inFolder(root), code).toEqual([]);
      expect(await at.page.slideList()).toEqual({ courses: [], deleted: [] });
    }
  });

  it("stopped part-way, with nothing put right, is a folder the next start clears away: never a course without its files", async () => {
    const root = folder(), course = authored();
    let files = 0;
    // The computer stops: what is on the disk stays, and nothing after it is done.
    const stops = async (): Promise<never> => { throw failure("EIO"); };
    const at = joined(root, { fs: filesWith({ open: async (name, ...rest) => { if (/[\\/]files[\\/][^\\/]+\.tmp$/.test(String(name)) && ++files === 3) await stops(); return disk.open(name, ...rest); }, rm: stops }) });
    at.answers.courseFile = put(folder(), "course.slide-course.zip", await written(course));
    await said(at.page.slideOpenFile());
    expect(inFolder(root)).toEqual([course.id]);
    expect(existsSync(join(root, SLIDES, course.id, REMOVING))).toBe(true);
    expect(existsSync(join(root, SLIDES, course.id, "course.json"))).toBe(false);
    expect(await at.page.slideList()).toEqual({ courses: [], deleted: [] });
    const next = joined(root);
    expect(await next.page.slideList()).toEqual({ courses: [], deleted: [] });
    expect(inFolder(root)).toEqual([]);
  });

  it("is refused when it is changed on the disk after it was checked, and what was written of it goes", async () => {
    const root = folder(), course = authored(), zip = await written(course), path = put(folder(), "course.slide-course.zip", zip);
    const altered = Buffer.from(zip), last = altered.indexOf(Buffer.from(ADDED.pdf.bytes));
    altered[last + 12] ^= 0xff;
    let changed = false;
    const at = joined(root, { fs: filesWith({ mkdir: (async (name: string, options: { recursive: true }) => { if (!changed && String(name).endsWith(course.id)) { changed = true; writeFileSync(path, altered); } return disk.mkdir(name, options); }) as typeof disk.mkdir }) });
    at.answers.courseFile = path;
    expect(await at.page.slideOpenFile()).toEqual({ opened: false, why: "refused", problem: `${CANNOT} It was changed, or could not be read, while it was being opened. Try again, or copy the file to this computer first.` });
    expect(changed).toBe(true);
    expect(inFolder(root)).toEqual([]);
  });
});

describe("a course on its own (.slides.json)", () => {
  const one = "One file this course uses did not come with it: a .slides.json file holds only the words and the layout. Add that file again in the course, or open the course's .slide-course.zip file, which holds everything.";
  const four = "4 files this course uses did not come with it: a .slides.json file holds only the words and the layout. Add each one again in the course, or open the course's .slide-course.zip file, which holds everything.";

  it("is opened as a new course, with a note when files it uses did not come with it", async () => {
    const root = folder(), from = folder(), at = joined(root), { page } = at, course = authored();
    at.answers.courseFile = put(from, "Course.SLIDES.JSON", fileText(course));
    expect(await page.slideOpenFile()).toMatchObject({ opened: true, course: { id: course.id }, notes: [four] });
    expect((await page.slideOpen(course.id))!.file).toBe(fileText(course));
    expect(readdirSync(join(root, SLIDES, course.id))).toEqual(["course.json"]);
    // A file has the name its bytes give it, so the same picture added again is the one the course already names.
    at.answers.open = put(from, "Team.png", ADDED.png.bytes);
    expect(await page.slideAddChosen(course.id)).toMatchObject({ ok: true, item: { src: `bucket:${nameOf("png")}` } });
    expect((await at.ask(slideKeptAddress(course.id, nameOf("png")))).status).toBe(200);
    // One file missing; a picture of the website's is missing too, as it is not this program's.
    const site = authored(made => { made.media = made.media.filter(item => item.id === "mcaption01"); made.sections[0].slides[1].objects.pop(); made.downloads = []; for (const slide of made.sections[0].slides) delete slide.narration; made.media.push({ id: "msite00001", kind: "picture", src: "/images/welcome/opening-dsd.webp", type: "image/webp", bytes: 10, width: 4, height: 4, alt: "A picture." }); });
    at.answers.courseFile = put(from, "site.slides.json", fileText(site));
    expect(await page.slideOpenFile()).toMatchObject({ opened: true, notes: [one] });
  });

  it("is opened with nothing to say when it uses no files: the sample course is", async () => {
    const root = folder(), at = joined(root), { page } = at, sample = new URL("../../../docs/slide-courses/clear-team-check-ins.slides.json", import.meta.url);
    // Whatever its name ends in: what it holds says what it is.
    for (const name of ["clear-team-check-ins.slides.json", "clear-team-check-ins.zip"]) {
      at.answers.courseFile = put(folder(), name, readFileSync(sample));
      expect(await page.slideOpenFile(), name).toMatchObject({ opened: true, notes: [] });
    }
    const { courses } = await page.slideList();
    expect(courses).toHaveLength(2);
    expect(courses.map(course => course.id)).toContain(JSON.parse(readFileSync(sample, "utf8")).course.id);
  });

  it("is a course file all the same when a zip has its name", async () => {
    const root = folder(), at = joined(root), { page } = at, course = authored();
    at.answers.courseFile = put(folder(), "course.slides.json", await written(course));
    expect(await page.slideOpenFile()).toMatchObject({ opened: true, notes: [] });
    expect(readdirSync(join(root, SLIDES, course.id, "files"))).toHaveLength(4);
  });
});

describe("a course file and a move of the courses", () => {
  it("never cross: neither starts while the other is at work, and each can be asked for again", async () => {
    const root = folder(), to = folder(), course = authored(), path = put(folder(), "course.slide-course.zip", await written(course));
    let hold: Promise<void> | undefined, reached = () => {}, release = () => {};
    const gate = () => { const arrived = new Promise<void>(done => { reached = done; }); hold = new Promise<void>(done => { release = () => { hold = undefined; done(); }; }); return arrived; };
    const at = joined(root, { fs: filesWith({
      open: async (name, ...rest) => { if (name === path && hold) { reached(); await hold; } return disk.open(name, ...rest); },
      copyFile: async (...args) => { if (hold) { reached(); await hold; } return disk.copyFile(...args); },
    }) }), { page } = at;
    at.answers.courseFile = path;
    at.answers.folder = to;
    await page.slideList();
    const plan = (await page.planMove())!;
    let arrived = gate();
    const opening = page.slideOpenFile();
    await arrived;
    expect(await said(page.move(plan.grant, "move"))).toBe("A course is still being opened, added to or published. Wait for it to finish, then move the courses.");
    release();
    expect(await opening).toMatchObject({ opened: true, course: { id: course.id } });
    // A file the page is still handing over holds a move back too.
    const adding = await page.slideAddBegin(course.id, "Team.png", ADDED.png.bytes.length);
    expect(await said(page.move(plan.grant, "move"))).toMatch(/^A course is still being opened, added to or published\./);
    await page.slideAddCancel(adding);
    arrived = gate();
    const moving = page.move(plan.grant, "move");
    await arrived;
    const wait = "The courses are being moved to another folder. Wait for that to finish, then try again.";
    expect(await said(page.slideOpenFile())).toBe(wait);
    expect(await said(page.slideStart(fileText({ ...course, id: "anothercourse" }), course.id))).toBe(wait);
    expect(await said(page.slideAddBegin(course.id, "Team.png", 64))).toBe(wait);
    release();
    expect(await moving).toEqual({ path: plan.path, left: false });
    expect(await page.slideOpenFile()).toMatchObject({ opened: true });
    expect((await page.slideList()).courses).toHaveLength(2);
    expect(readdirSync(join(plan.path, SLIDES))).toHaveLength(2);
  });
});
