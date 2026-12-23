import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { runChecks } from "@/lib/slides/checks";
import { allSlides, apply, fileText } from "@/lib/slides/draft";
import { openCourseFile } from "@/lib/slides/open-course-file";
import { FILE_USES, PIECE_BYTES } from "@/lib/slides/publish";
import type { SlideCourse } from "@/lib/slides/schema";
import { NODE_UNZIP } from "@/scripts/courses/package/node-tools";
import { SLIDE_KIT } from "@/scripts/courses/package/slides";
import { fromBytes, openZip } from "@/scripts/courses/package/unzip";
import { problemCourse } from "@/tests/fixtures/slides/check-courses";
import { words } from "@/tests/zip-raw";
import { disk } from "../../main/atomic";
import { LONGEST_PUBLISHED } from "../../main/names";
import { PUBLISHED, SLIDES } from "../../slides/main/slide-store";
import { failure, filesWith, NO_WAITS, scratch } from "./help";
import { authored, nameOf, programFiles, put, sha, held, website, written } from "./slides-authored";
import { joined, saidBy, type Joined } from "./slides-joined";

// Publishing in Slide Builder. The main process does all of it: it reads the course as it is kept, checks it, keeps it
// as the next version, and only then writes that version's files into the course's folder under Published. The page
// sends the course's id and the word it holds for the kept course, and is told what became of it.
const folder = scratch();
const app = programFiles(folder());
const FILES = ["planning-a-meeting-web.zip", "planning-a-meeting-scorm12.zip", "planning-a-meeting.slide-course.zip"];
const TITLE = "Planning a team meeting";
const UNFINISHED = /\.[0-9a-f]{12}\.tmp$/;
const said = (call: Promise<unknown>) => call.then(() => "it was not refused", saidBy);
const bytesOf = (path: string) => readFileSync(path);
const prints = (path: string) => Object.fromEntries(readdirSync(path).sort().map(name => [name, sha(bytesOf(join(path, name)))]));
const change = (course: SlideCourse, ...changes: Parameters<typeof apply>[1][]) => changes.reduce((current, next) => { const made = apply(current, next); if (!made.ok) throw new Error(made.problem); return made.course; }, course);

/** Opens the course file of a course, so it is kept with its files; gives the word for the course as it is kept. */
async function start(at: Joined, course: SlideCourse): Promise<string> {
  at.answers.courseFile = put(folder(), "course.slide-course.zip", await written(course));
  expect(await at.page.slideOpenFile()).toMatchObject({ opened: true, course: { id: course.id } });
  return (await at.page.slideOpen(course.id))!.print;
}
/** Keeps a course over the one kept now, as the page does. */
async function keep(at: Joined, course: SlideCourse, since: string): Promise<string> {
  const answer = await at.page.slidePut(course.id, fileText(course), since);
  if (!answer.kept) throw new Error(JSON.stringify(answer));
  return answer.print;
}
async function published(at: Joined, id: string, since: string) {
  const answer = await at.page.slidePublishNow(id, since);
  if (!answer.published) throw new Error(JSON.stringify(answer));
  return answer;
}

describe("publishing a slide course", () => {
  it("keeps it as version 1 and writes its three files into the course's folder, the same bytes as the website's", async () => {
    const root = folder(), at = joined(root, { app }), { page } = at, course = authored(), print = await start(at, course), into = join(root, PUBLISHED, TITLE);
    const answer = await page.slidePublishNow(course.id, print);
    const version = { number: 1, time: expect.any(Number), title: TITLE, slug: "planning-a-meeting", slides: 2 };
    expect(answer).toEqual({
      published: true, version, versions: [version], renumbered: 0, folder: { grant: expect.stringMatching(/^[a-f0-9]{32}$/), path: into }, notes: [],
      files: (["web", "scorm", "course"] as const).map((kind, n) => ({ kind, name: FILES[n], use: FILE_USES[kind], bytes: statSync(join(into, FILES[n])).size })),
    });
    // The folder holds those three and nothing else, and the version is the course as it was kept.
    expect(readdirSync(into).sort()).toEqual([...FILES].sort());
    const text = (await page.slidePublishedGet(course.id, 1))!, site = website(text);
    expect(text).toBe(fileText(course));
    expect(sha(bytesOf(join(into, FILES[0])))).toBe(sha(site.web));
    expect(sha(bytesOf(join(into, FILES[1])))).toBe(sha(site.scorm));
    expect(await openCourseFile(fromBytes(new Uint8Array(bytesOf(join(into, FILES[2])))), NODE_UNZIP, { applicationFiles: Object.values(SLIDE_KIT) })).toMatchObject({ ok: true, text });
    // The course itself is as it was, and the list says it is published.
    expect((await page.slideOpen(course.id))!.print).toBe(print);
    expect((await page.slideList()).courses).toEqual([expect.objectContaining({ id: course.id, published: 1 })]);
    // The folder can be shown, by its word: also long after.
    if (!answer.published) throw new Error("not published");
    await page.openFolder(answer.folder.grant);
    expect(at.shown).toEqual([into]);
  });

  it("says of each file what it is for, in Slide Builder's own name", () => {
    expect(FILE_USES.course).toBe("The course file. Keep it: it opens in Slide Builder again at any time, with everything in the course.");
    for (const use of Object.values(FILE_USES)) expect(use).not.toMatch(/Course Builder/);
    // The longest name there can be: a short name of 60, and a course file's ending.
    expect(60 + ".slide-course.zip".length).toBeLessThanOrEqual(LONGEST_PUBLISHED);
  });

  it("as version 2 keeps the slide numbers version 1 gave, replaces the files, and leaves version 1 as it was", async () => {
    const root = folder(), at = joined(root, { app }), { page } = at, course = authored(), into = join(root, PUBLISHED, TITLE);
    // Version 1 has a third slide. The course then goes back to two and another third slide is added, which would take
    // the number version 1 gave a different slide.
    const third = { do: "add-slide", design: "title-and-text", after: allSlides(course)[1].id } as const, first = change(course, third), second = change(course, third);
    expect(allSlides(second)[2].number).toBe(allSlides(first)[2].number);
    let print = await keep(at, first, await start(at, course));
    await published(at, course.id, print);
    const one = (await page.slidePublishedGet(course.id, 1))!, before = prints(into);
    print = await keep(at, second, print);
    const answer = await published(at, course.id, print);
    expect(answer).toMatchObject({ version: { number: 2, slides: 3 }, versions: [{ number: 2 }, { number: 1 }], renumbered: 1, folder: { path: into } });
    const two = (await page.slidePublishedGet(course.id, 2))!, slides = allSlides((JSON.parse(two) as { course: SlideCourse }).course);
    expect(slides.map(slide => slide.number)).toEqual([1, 2, allSlides(first)[2].number + 1]);
    expect(await page.slidePublishedGet(course.id, 1)).toBe(one);
    const site = website(two), after = prints(into);
    expect(Object.keys(after)).toEqual(Object.keys(before));
    expect(after[FILES[0]]).toBe(sha(site.web));
    expect(after[FILES[1]]).toBe(sha(site.scorm));
    for (const name of FILES) expect(after[name], name).not.toBe(before[name]);
    // The course keeps its own numbers: publishing changes nothing in it.
    expect((await page.slideOpen(course.id))!.file).toBe(fileText(second));
  });

  it("says whose course each file is by what the course says, and One DSD when it says nothing", async () => {
    for (const [application, name, address] of [[undefined, "One DSD", "https://dsd.peopleaccessculture.com"], ["dhs", "One DHS", "https://dhs.peopleaccessculture.com"]] as const) {
      const root = folder(), at = joined(root, { app }), course = authored(made => { if (application) made.application = application; });
      await published(at, course.id, await start(at, course));
      for (const file of FILES.slice(0, 2)) {
        const page = new TextDecoder().decode(await (await openZip(fromBytes(new Uint8Array(bytesOf(join(root, PUBLISHED, TITLE, file)))), NODE_UNZIP)).read("index.html"));
        expect(page, `${name} ${file}`).toContain(`data-site="${address}"`);
        expect(page, `${name} ${file}`).toContain(`<strong>${name}</strong>`);
      }
      expect(sha(bytesOf(join(root, PUBLISHED, TITLE, FILES[0])))).toBe(sha(website((await at.page.slidePublishedGet(course.id, 1))!).web));
    }
  });

  it("asked for twice at the same moment is two versions, and the folder holds the later one whole", async () => {
    const root = folder(), at = joined(root, { app }), course = authored(), print = await start(at, course);
    const answers = await Promise.all([at.page.slidePublishNow(course.id, print), at.page.slidePublishNow(course.id, print)]);
    expect(answers.map(answer => answer.published && answer.version.number)).toEqual([1, 2]);
    expect(readdirSync(join(root, PUBLISHED, TITLE)).sort()).toEqual([...FILES].sort());
    expect((await at.page.slidePublishedList(course.id)).map(version => version.number)).toEqual([2, 1]);
  });

  it("gives the disk a long recording in pieces, and never a whole file at once", async () => {
    const root = folder(), sizes: number[] = [];
    const at = joined(root, { app, fs: filesWith({ open: async (name, ...rest) => {
      const handle = await disk.open(name, ...rest);
      if (String(name).includes(`${PUBLISHED}`) && UNFINISHED.test(String(name))) { const write = handle.write.bind(handle) as (...values: unknown[]) => Promise<unknown>; handle.write = ((data: Uint8Array, ...values: unknown[]) => { sizes.push(data.length); return write(data, ...values); }) as typeof handle.write; }
      return handle;
    } }) }), { page } = at;
    let course = authored();
    let print = await start(at, course);
    at.answers.open = put(folder(), "Long.mp3", Buffer.concat([Buffer.from("ID3\u0004\u0000\u0000\u0000\u0000\u0000\u0000", "latin1"), randomBytes(9 * 1024 * 1024)]));
    const added = await page.slideAddChosen(course.id);
    if (!added.ok) throw new Error(JSON.stringify(added));
    course = { ...course, media: course.media.map(item => item.id === "maudio0001" ? { ...item, ...added.item, id: item.id } : item) };
    print = await keep(at, course, print);
    const answer = await published(at, course.id, print);
    expect(Math.max(...sizes)).toBe(PIECE_BYTES);
    expect(sizes.length).toBeGreaterThanOrEqual(9);
    expect(answer.files.map(file => file.bytes).every(bytes => bytes > 9 * 1024 * 1024)).toBe(true);
  });
});

describe("a course that is not published", () => {
  /** Nothing was kept and nothing was made: no version, and no folder. */
  const nothing = async (at: Joined, root: string, id: string) => {
    expect(await at.page.slidePublishedList(id)).toEqual([]);
    expect(readdirSync(root)).toEqual([SLIDES]);
    expect(existsSync(join(root, SLIDES, id, "published"))).toBe(false);
  };

  it("is told in the check's own words what stops it", async () => {
    const root = folder(), at = joined(root, { app }), course = problemCourse(), started = await at.page.slideStart(fileText(course));
    if (!started.started) throw new Error("not started");
    const stops = runChecks(course).filter(item => item.stops);
    expect(stops.length).toBeGreaterThan(1);
    expect(await at.page.slidePublishNow(course.id, started.print)).toEqual({ published: false, stage: "check", problems: stops.map(item => `${item.where}: ${item.words}`) });
    await nothing(at, root, course.id);
  });

  it("is told which of its files is not there or not the one that was added, by the name the person knows it by", async () => {
    const gone = "A file this version names is not there:", other = "A file the course names is not the file that was added to it. Add it to the course again:";
    const cases: [string, (files: string) => void, string[]][] = [
      ["a document that is gone", files => rmSync(join(files, nameOf("pdf"))), [gone, "“Planning sheet”"]],
      // A picture with no name of its own is said by where it is.
      ["a picture that is another", files => writeFileSync(join(files, nameOf("png")), "another picture"), [other, "a picture on the slide “Choosing a time”"]],
      ["a recording cut short", files => writeFileSync(join(files, nameOf("mp3")), held.get(`bucket:${nameOf("mp3")}`)!.slice(0, 900)), [other, "a recording on the slide “Welcome”"]],
      // The right file, but a link to it somewhere else: only the course's own folder is read.
      ["a link out of the folder", files => { const away = join(folder(), "away.pdf"); renameSync(join(files, nameOf("pdf")), away); symlinkSync(away, join(files, nameOf("pdf"))); }, [gone, "“Planning sheet”"]],
    ];
    for (const [label, spoil, problems] of cases) {
      const root = folder(), at = joined(root, { app }), course = authored(), print = await start(at, course);
      spoil(join(root, SLIDES, course.id, "files"));
      expect(await at.page.slidePublishNow(course.id, print), label).toEqual({ published: false, stage: "files", problems });
      await nothing(at, root, course.id);
    }
  });

  it("is told of captions that cannot be read, and of a file that is not there and no slide uses, by where each one is", async () => {
    const cut = words("WEBVTT\n\n00:05.000 --> 00:01.000\nWords\n"), src = `bucket:${sha(cut)}.vtt`, root = folder(), at = joined(root, { app });
    held.set(src, cut);
    const course = authored(made => { Object.assign(made.media.find(item => item.id === "mcaption02")!, { src, bytes: cut.length }); }), print = await start(at, course);
    expect(await at.page.slidePublishNow(course.id, print)).toEqual({ published: false, stage: "files", problems: ["A captions file on the slide “Choosing a time” could not be read. This cue ends before it starts: 00:05.000 --> 00:01.000"] });
    // Captions the course's folder never had, and a kind of file Slide Builder does not keep: each is one of the course's own all the same.
    const video = { ...course, media: [...authored().media, { id: "mvideo0001", kind: "video" as const, src: `bucket:${"a".repeat(64)}.mp4`, type: "video/mp4", bytes: 10 }] };
    expect(await at.page.slidePublishNow(course.id, await keep(at, video, print))).toEqual({ published: false, stage: "files", problems: ["2 files this version names are not there:", "a captions file on the slide “Choosing a time”", "a video in Course media"] });
    await nothing(at, root, course.id);
  });

  it("is not published when it names a file that is neither its own nor the program's", async () => {
    const root = folder(), at = joined(root, { app }), { page } = at;
    writeFileSync(join(root, "letter.pdf"), "%PDF-1.4 a letter");
    for (const src of ["/images/welcome/opening-dsd.webp", "/index.html", "/slide-player/../../letter.pdf"]) {
      const course = authored(made => { made.id = `course${sha(Buffer.from(src)).slice(0, 6)}`; made.media.push({ id: "msite00001", kind: "document", src, type: "application/pdf", bytes: 10 }); });
      const started = await page.slideStart(fileText(course));
      if (!started.started) throw new Error("not started");
      expect(await page.slidePublishNow(course.id, started.print), src).toEqual({ published: false, stage: "files", problems: ["The course names a file that is not one of this application's own files and was not added to the course:", src] });
    }
    expect(existsSync(join(root, PUBLISHED))).toBe(false);
  });

  it("is not published while a version before it cannot be read: a slide could be given a number another had", async () => {
    const root = folder(), at = joined(root, { app }), course = authored(), print = await start(at, course), into = join(root, PUBLISHED, TITLE), kept = join(root, SLIDES, course.id, "published");
    for (const _ of [1, 2, 3]) await published(at, course.id, print);
    const before = prints(into), two = readFileSync(join(kept, "2.json"));
    const unread = (version: number) => ({ published: false, stage: "earlier", problems: [`Version ${version} of this course, published before, could not be read, so this version was not published. Each slide keeps the number earlier versions gave it, and that takes every one of them.`] });
    writeFileSync(join(kept, "2.json"), two.subarray(0, 300));
    expect(await at.page.slidePublishNow(course.id, print)).toEqual(unread(2));
    rmSync(join(kept, "2.json"));
    expect(await at.page.slidePublishNow(course.id, print)).toEqual(unread(2));
    writeFileSync(join(kept, "2.json"), two);
    // A number nobody published: looked for in order, so it is answered at once.
    writeFileSync(join(kept, "999999999.json"), "{}");
    expect(await at.page.slidePublishNow(course.id, print)).toEqual(unread(4));
    rmSync(join(kept, "999999999.json"));
    expect(prints(into)).toEqual(before);
    expect(await published(at, course.id, print)).toMatchObject({ version: { number: 4 } });
  });

  it("is only ever the course the page has: one changed elsewhere, deleted or never here is not published", async () => {
    const root = folder(), at = joined(root, { app }), { page } = at, course = authored(), print = await start(at, course);
    const newer = await keep(at, { ...course, title: "Changed on another computer" }, print);
    expect(await page.slidePublishNow(course.id, print)).toEqual({ published: false, stage: "changed", problems: ["The course kept on this computer has changed since it was opened here, so nothing was published. Open it again from the list of courses, then publish."] });
    await nothing(at, root, course.id);
    const gone = { published: false, stage: "gone", problems: ["This course is not kept here any more."] };
    await page.slideRemove(course.id);
    expect(await page.slidePublishNow(course.id, newer)).toEqual(gone);
    expect(await page.slidePublishNow("abcd1234ef", newer)).toEqual(gone);
    await nothing(at, root, course.id);
  });

  it("is told what does not fit when it is not a whole slide course", async () => {
    const root = folder(), at = joined(root, { app }), course = authored(), broken = { ...course, sections: [{ ...course.sections[0], slides: [{ ...course.sections[0].slides[0], design: "no such design" }] }] };
    const started = await at.page.slideStart(JSON.stringify({ format: "slide-course", version: 1, course: broken }));
    if (!started.started) throw new Error("not started");
    const answer = await at.page.slidePublishNow(course.id, started.print);
    expect(answer).toMatchObject({ published: false, stage: "format", problems: [expect.stringMatching(/^Section 1 "Planning", slide 1 "Welcome": design: /)] });
    await nothing(at, root, course.id);
  });

  it("is refused before anything is kept when the program's own files are not whole, or the files would be more than a zip can hold", async () => {
    const root = folder(), damaged = programFiles(folder()), at = joined(root, { app: damaged }), course = authored(), print = await start(at, course);
    rmSync(join(damaged, "course-copy/scorm.js"));
    expect(await said(at.page.slidePublishNow(course.id, print))).toBe("Slide Builder is missing one of its own files (course-copy/scorm.js), so it cannot make the course's files. Install Slide Builder again.");
    await nothing(at, root, course.id);
    const small = joined(root, { app, most: 80_000 });
    expect(await small.page.slidePublishNow(course.id, print)).toEqual({ published: false, stage: "files", problems: ["This course's pictures and recordings come to 88 KB. The most the web copy or the TrainLink file can hold is 78 KB. Leave some of them out, or make them smaller."] });
    await nothing(small, root, course.id);
  });
});

describe("files that cannot be written", () => {
  const remedy = "Then publish again, which makes a new version, or download this version's web copy and TrainLink file under Published versions.";

  it("leave the ones that were there, whole; the version is kept, and the person is told what to do", async () => {
    const root = folder(), course = authored(), into = join(root, PUBLISHED, TITLE);
    let full = false;
    const at = joined(root, { app, fs: filesWith({ open: async (name, ...rest) => {
      const handle = await disk.open(name, ...rest);
      if (full && /scorm12\.zip\.[0-9a-f]{12}\.tmp$/.test(String(name))) handle.write = (async () => { throw failure("ENOSPC"); }) as typeof handle.write;
      return handle;
    } }) }), { page } = at;
    let print = await start(at, course);
    await published(at, course.id, print);
    const before = prints(into);
    print = await keep(at, { ...course, title: "Planning a team meeting", summary: "Another summary, for version 2." }, print);
    full = true;
    const answer = await page.slidePublishNow(course.id, print);
    expect(answer).toEqual({
      published: false, stage: "not-written", version: expect.objectContaining({ number: 2 }), versions: [expect.objectContaining({ number: 2 }), expect.objectContaining({ number: 1 })],
      problems: ["This computer's disk is full. Make room on it.", `Not written: ${FILES.join(", ")}.`, remedy],
    });
    // Version 1's files are as they were, and nothing half-written is beside them.
    expect(prints(into)).toEqual(before);
    full = false;
    expect(await published(at, course.id, print)).toMatchObject({ version: { number: 3 } });
  });

  it("are named when another program has one of them open: the others are in place", async () => {
    const root = folder(), course = authored(), into = join(root, PUBLISHED, TITLE);
    let open = false;
    const at = joined(root, { app, waits: NO_WAITS, fs: filesWith({ rename: async (from, to) => { if (open && String(to).endsWith("-scorm12.zip")) throw failure("EPERM"); return disk.rename(from, to); } }) });
    let print = await start(at, course);
    await published(at, course.id, print);
    const before = prints(into);
    print = await keep(at, { ...course, summary: "Another summary, for version 2." }, print);
    open = true;
    expect(await at.page.slidePublishNow(course.id, print)).toMatchObject({
      published: false, stage: "not-written", version: { number: 2 },
      problems: [`${FILES[1]} is open in another program, or the folder cannot be written in. Close it there.`, `Not written: ${FILES[1]}.`, remedy],
    });
    const after = prints(into), site = website((await at.page.slidePublishedGet(course.id, 2))!);
    expect(Object.keys(after)).toEqual(Object.keys(before));
    expect(after[FILES[1]]).toBe(before[FILES[1]]);
    expect(after[FILES[0]]).toBe(sha(site.web));
    expect(after[FILES[2]]).not.toBe(before[FILES[2]]);
  });

  it("are not made from a file that changed after it was checked: it is named, and nothing is put in place", async () => {
    const root = folder(), course = authored(), kept = join(root, SLIDES, course.id);
    let spoil = false;
    // The version has just been kept when the recording is written over by something else.
    const at = joined(root, { app, fs: filesWith({ rename: async (from, to) => { await disk.rename(from, to); if (spoil && String(to).endsWith("1.json")) writeFileSync(join(kept, "files", nameOf("mp3")), "gone"); } }) });
    const print = await start(at, course);
    spoil = true;
    expect(await at.page.slidePublishNow(course.id, print)).toMatchObject({
      published: false, stage: "not-written", version: { number: 1 },
      problems: ["A file of this course changed or went away while it was being read: a recording on the slide “Welcome”. Add it to the course again.", `Not written: ${FILES.join(", ")}.`, remedy],
    });
    expect(readdirSync(join(root, PUBLISHED, TITLE))).toEqual([]);
  });

  it("are cleared away when the program closes while they are being written", async () => {
    const root = folder(), course = authored();
    let reached = () => {}, release = () => {};
    const arrived = new Promise<void>(done => { reached = done; }), hold = new Promise<void>(done => { release = done; });
    const at = joined(root, { app, fs: filesWith({ open: async (name, ...rest) => { const handle = await disk.open(name, ...rest); if (/scorm12\.zip\.[0-9a-f]{12}\.tmp$/.test(String(name))) { reached(); await hold; } return handle; } }) });
    const print = await start(at, course), publishing = at.page.slidePublishNow(course.id, print);
    await arrived;
    expect(at.main.busy()).toBe(true);
    await at.main.stop();
    release();
    expect(await publishing).toMatchObject({ published: false, stage: "not-written" });
    expect(readdirSync(join(root, PUBLISHED, TITLE))).toEqual([]);
    expect(at.main.busy()).toBe(false);
  });

  it("do not count a course file that would not open again: it is left out, with why, and an earlier one is not taken for it", async () => {
    const root = folder(), at = joined(root, { app }), course = authored(), into = join(root, PUBLISHED, TITLE);
    let print = await start(at, course);
    // The course says the document is another type of file than it is, which the opener refuses.
    const wrong = { ...course, media: course.media.map(item => item.id === "mowndoc001" ? { ...item, type: "application/msword" } : item) };
    print = await keep(at, wrong, print);
    const why = "The course file was not made. The course gives “Planning sheet” the type application/msword, but it is application/pdf.";
    const first = await published(at, course.id, print);
    expect(first.notes).toEqual([why]);
    expect(first.files.map(file => file.kind)).toEqual(["web", "scorm"]);
    expect(readdirSync(into).sort()).toEqual(FILES.slice(0, 2).sort());
    print = await keep(at, course, print);
    expect((await published(at, course.id, print)).notes).toEqual([]);
    const file = sha(bytesOf(join(into, FILES[2])));
    print = await keep(at, wrong, print);
    expect((await published(at, course.id, print)).notes).toEqual([why, `Still in the folder, from an earlier version: ${FILES[2]}.`]);
    expect(sha(bytesOf(join(into, FILES[2])))).toBe(file);
  });

  it("are not taken for those of an earlier version under another short name: what that one left is said, and stays", async () => {
    const root = folder(), at = joined(root, { app }), course = authored(), into = join(root, PUBLISHED, TITLE);
    let print = await start(at, course);
    await published(at, course.id, print);
    const before = prints(into);
    writeFileSync(join(into, "my notes.txt"), "the person's own");
    print = await keep(at, { ...course, slug: "meetings" }, print);
    const answer = await published(at, course.id, print), now = ["meetings-web.zip", "meetings-scorm12.zip", "meetings.slide-course.zip"];
    expect(answer.files.map(file => file.name)).toEqual(now);
    expect(answer.notes).toEqual([`Still in the folder, from an earlier version: ${FILES.join(", ")}.`]);
    expect(readdirSync(into).sort()).toEqual([...FILES, ...now, "my notes.txt"].sort());
    for (const name of FILES) expect(sha(bytesOf(join(into, name))), name).toBe(before[name]);
  });
});

describe("publishing and a move of the courses", () => {
  it("never cross: neither starts while the other is at work", async () => {
    const root = folder(), to = folder(), course = authored();
    let hold: Promise<void> | undefined, reached = () => {}, release = () => {};
    const gate = () => { const arrived = new Promise<void>(done => { reached = done; }); hold = new Promise<void>(done => { release = () => { hold = undefined; done(); }; }); return arrived; };
    const at = joined(root, { app, fs: filesWith({
      open: async (name, ...rest) => { if (/web\.zip\.[0-9a-f]{12}\.tmp$/.test(String(name)) && hold) { reached(); await hold; } return disk.open(name, ...rest); },
      copyFile: async (...args) => { if (hold) { reached(); await hold; } return disk.copyFile(...args); },
    }) }), { page } = at, print = await start(at, course);
    at.answers.folder = to;
    const plan = (await page.planMove())!;
    let arrived = gate();
    const publishing = page.slidePublishNow(course.id, print);
    await arrived;
    expect(await said(page.move(plan.grant, "move"))).toBe("A course is still being opened, added to or published. Wait for it to finish, then move the courses.");
    release();
    expect(await publishing).toMatchObject({ published: true });
    arrived = gate();
    const moving = page.move(plan.grant, "move");
    await arrived;
    const wait = "The courses are being moved to another folder. Wait for that to finish, then try again.";
    expect(await said(page.slidePublishNow(course.id, print))).toBe(wait);
    at.answers.save = join(folder(), FILES[0]);
    expect(await said(page.slideSavePackage(course.id, 1, "web"))).toBe(wait);
    expect(await said(page.slideSaveCourseFile(course.id, print))).toBe(wait);
    release();
    expect(await moving).toEqual({ path: plan.path, left: false });
    expect(await published(at, course.id, print)).toMatchObject({ version: { number: 2 }, folder: { path: join(plan.path, PUBLISHED, TITLE) } });
  });
});

describe("saving a published version's files", () => {
  it("writes the package of the version asked for where the person chooses, the same bytes as the website's", async () => {
    const root = folder(), out = folder(), at = joined(root, { app }), { page } = at, course = authored();
    let print = await start(at, course);
    await published(at, course.id, print);
    print = await keep(at, { ...course, slug: "meetings", summary: "Another summary, for version 2." }, print);
    await published(at, course.id, print);
    const one = website((await page.slidePublishedGet(course.id, 1))!), two = website((await page.slidePublishedGet(course.id, 2))!);
    for (const [number, kind, name, bytes] of [[1, "web", FILES[0], one.web], [1, "scorm12", FILES[1], one.scorm], [2, "scorm12", "meetings-scorm12.zip", two.scorm]] as const) {
      at.answers.save = join(out, `mine ${number} ${kind}.zip`);
      at.asked.length = 0;
      expect(await page.slideSavePackage(course.id, number, kind)).toEqual({ saved: true });
      expect(at.asked).toEqual([`save ${name}`]);
      expect(sha(bytesOf(at.answers.save)), name).toBe(sha(bytes));
    }
    expect(readdirSync(out)).toHaveLength(3);
    at.answers.save = undefined;
    expect(await page.slideSavePackage(course.id, 1, "web")).toEqual({ saved: false, why: "canceled" });
    expect(readdirSync(out)).toHaveLength(3);
  });

  it("says why it could not, and leaves what was in that place", async () => {
    const root = folder(), out = folder(), course = authored();
    let fail = "";
    const at = joined(root, { app, waits: NO_WAITS, fs: filesWith({ rename: async (from, to) => { if (fail && String(to).startsWith(out)) throw failure(fail); return disk.rename(from, to); } }) }), { page } = at;
    await published(at, course.id, await start(at, course));
    const place = at.answers.save = put(out, "mine.zip", "what was there");
    const failed = async (problem: string) => {
      expect(await page.slideSavePackage(course.id, 1, "web")).toEqual({ saved: false, why: "failed", problem });
      expect(readdirSync(out)).toEqual(["mine.zip"]);
      expect(readFileSync(place, "utf8")).toBe("what was there");
    };
    fail = "ENOSPC";
    await failed("This computer's disk is full. Make room on it, then try again.");
    fail = "EPERM";
    await failed("mine.zip is open in another program, or the folder cannot be written in. Close it there, then try again.");
    fail = "";
    rmSync(join(root, SLIDES, course.id, "files", nameOf("pdf")));
    await failed("A file this version names is not there: “Planning sheet”.");
    // A version that was never published, or cannot be read, is said before a place is asked for.
    at.asked.length = 0;
    expect(await page.slideSavePackage(course.id, 2, "web")).toEqual({ saved: false, why: "failed", problem: "Version 2 of this course is not here, or cannot be read." });
    expect(await page.slideSavePackage("abcd1234ef", 1, "web")).toEqual({ saved: false, why: "failed", problem: "Version 1 of this course is not here, or cannot be read." });
    expect(at.asked).toEqual([]);
  });
});

describe("saving the course as a course file", () => {
  it("writes the course as it is kept now, with its files, though it could not be published yet", async () => {
    const root = folder(), out = folder(), at = joined(root, { app }), { page } = at, course = authored();
    const draft = { ...course, title: "Planning a meeting, unfinished", media: course.media.map(item => item.id === "mpicture01" ? { ...item, alt: undefined } : item) };
    const print = await keep(at, draft, await start(at, course));
    expect(await page.slidePublishNow(course.id, print)).toMatchObject({ published: false, stage: "check" });
    const place = at.answers.save = join(out, "mine.slide-course.zip");
    at.asked.length = 0;
    expect(await page.slideSaveCourseFile(course.id, print)).toEqual({ saved: true });
    expect(at.asked).toEqual([`save ${FILES[2]}`]);
    expect(readdirSync(out)).toEqual(["mine.slide-course.zip"]);
    // On another computer it is the same course, with everything in it.
    const other = joined(folder(), { app });
    other.answers.courseFile = place;
    expect(await other.page.slideOpenFile()).toMatchObject({ opened: true, course: { id: course.id }, notes: [] });
    expect((await other.page.slideOpen(course.id))!.file).toBe((await page.slideOpen(course.id))!.file);
    expect(await other.page.slideFiles(course.id)).toHaveLength(4);
    at.answers.save = undefined;
    expect(await page.slideSaveCourseFile(course.id, print)).toEqual({ saved: false, why: "canceled" });
    expect(existsSync(join(root, PUBLISHED))).toBe(false);
  });

  it("is only ever the course the page has, whole", async () => {
    const root = folder(), out = folder(), at = joined(root, { app }), { page } = at, course = authored(), print = await start(at, course);
    at.answers.save = join(out, "mine.slide-course.zip");
    at.asked.length = 0;
    const newer = await keep(at, { ...course, title: "Changed on another computer" }, print);
    expect(await page.slideSaveCourseFile(course.id, print)).toEqual({ saved: false, why: "failed", problem: "The course kept on this computer has changed since it was opened here, so no file was saved. Open it again from the list of courses, then save the file." });
    expect(await page.slideSaveCourseFile("abcd1234ef", print)).toEqual({ saved: false, why: "failed", problem: "This course is not kept here any more." });
    expect(at.asked).toEqual([]);
    rmSync(join(root, SLIDES, course.id, "files", nameOf("pdf")));
    writeFileSync(join(root, SLIDES, course.id, "files", nameOf("png")), "another picture");
    expect(await page.slideSaveCourseFile(course.id, newer)).toEqual({ saved: false, why: "failed", problem: "A file this version names is not there: “Planning sheet”. A file the course names is not the file that was added to it. Add it to the course again: a picture on the slide “Choosing a time”." });
    expect(readdirSync(out)).toEqual([]);
  });
});
