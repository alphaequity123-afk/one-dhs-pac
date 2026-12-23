/**
 * The command that packs a slide course (scripts/courses/pack.ts): it takes a course that names its pictures,
 * recordings, captions and documents by where the website keeps them, and writes one course file with each of them
 * inside. Every website file here is made in the test, in a public folder of its own.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import { fileText } from "../lib/slides/draft";
import { openCourseFile } from "../lib/slides/open-course-file";
import type { CourseFileInput } from "../lib/slides/publish";
import type { SlideCourse } from "../lib/slides/schema";
import { packCourse } from "../scripts/courses/pack";
import { NODE_UNZIP } from "../scripts/courses/package/node-tools";
import { fromBytes } from "../scripts/courses/package/unzip";
import { cleanCourse } from "./fixtures/slides/check-courses";
import { words } from "./zip-raw";

const EXAMPLE = "docs/slide-courses/clear-team-check-ins.slides.json";
/** One of the player's own files (SLIDE_KIT): every copy of the application has it. */
const LOGO = "/equity-toolkit-player/logo-3x.webp";

const work = mkdtempSync(join(tmpdir(), "slide-course-pack-"));
afterAll(() => rmSync(work, { recursive: true, force: true }));

const sha = (data: Uint8Array) => createHash("sha256").update(data).digest("hex");

/** The website's files the course names. Their first bytes are what each kind is known by. */
const SITE = {
  "/photos/team.webp": words("RIFF\u0000\u0000\u0000\u0000WEBPVP8 a team at a table"),
  "/audio/welcome.mp3": words("ID3\u0003\u0000\u0000\u0000\u0000\u0000\u0000 a recording of the welcome"),
  "/audio/choosing-a-time.vtt": words("WEBVTT\n\n00:00.000 --> 00:10.416\nChoose a time that works for the people\nwho most need to be there.\n"),
  "/downloads/planning-sheet.pdf": words("%PDF-1.4\n% a planning sheet\n"),
  [LOGO]: words("RIFF\u0000\u0000\u0000\u0000WEBPVP8 the logo"),
};

/**
 * A course that names all of them by their paths: the picture as its cover too, and the document as a download. The
 * captions of its first slide are kept as words in the course, with no file, and its text has a link to the document
 * on the website.
 */
function siteCourse(): SlideCourse {
  const course = cleanCourse();
  const at = (src: keyof typeof SITE) => ({ src, bytes: SITE[src].length });
  const [picture, recording, , captions] = course.media;
  Object.assign(picture, at("/photos/team.webp"));
  Object.assign(recording, at("/audio/welcome.mp3"));
  delete captions.cues;
  Object.assign(captions, at("/audio/choosing-a-time.vtt"));
  course.media.push(
    { id: "mdocument1", kind: "document", type: "application/pdf", title: "Planning sheet", ...at("/downloads/planning-sheet.pdf") },
    { id: "mlogo00001", kind: "picture", type: "image/webp", width: 600, height: 200, alt: "The department's logo.", ...at(LOGO) },
  );
  course.cover = { media: "mpicture01" };
  course.downloads.push({ id: "download01", title: "Planning sheet", media: "mdocument1" });
  const text = course.sections[0].slides[0].objects[1];
  if (text.kind === "text") text.paragraphs[0].runs.push({ text: " Get the planning sheet.", href: "/downloads/planning-sheet.pdf" });
  // The numbers a course has once slides were moved and deleted. A learner's saved place depends on them.
  course.sections[0].slides[0].number = 7;
  course.sections[0].slides[1].number = 4;
  course.nextNumber = 12;
  return course;
}

let places = 0;
/** A folder for one test: a public folder with these files, the course beside it, and where the course file is to go. */
function place(course: SlideCourse = siteCourse(), files: Record<string, Uint8Array> = SITE) {
  const folder = join(work, `place-${++places}`), site = join(folder, "public");
  for (const [src, data] of Object.entries(files)) {
    mkdirSync(dirname(join(site, src)), { recursive: true });
    writeFileSync(join(site, src), data);
  }
  const source = join(folder, "course.slides.json");
  writeFileSync(source, fileText(course));
  return { folder, site, source, out: join(folder, "out", "planning-a-meeting.slide-course.zip") };
}

/** Opens a course file as an application would that has the player's logo and none of the website's other files. */
async function opened(path: string) {
  const file = await openCourseFile(fromBytes(new Uint8Array(readFileSync(path))), NODE_UNZIP, { applicationFiles: [LOGO] });
  if (!file.ok) throw new Error([file.problem, ...file.details].join("\n"));
  return file;
}

describe("packing a slide course", () => {
  it("puts each website file the course names inside, named by what it holds, and changes nothing else", async () => {
    const { source, site, out } = place();
    const packed = await packCourse(source, site, out);

    const expected = siteCourse();
    const named: Record<string, string> = {
      mpicture01: `bucket:${sha(SITE["/photos/team.webp"])}.webp`,
      maudio0001: `bucket:${sha(SITE["/audio/welcome.mp3"])}.mp3`,
      mcaption02: `bucket:${sha(SITE["/audio/choosing-a-time.vtt"])}.vtt`,
      mdocument1: `bucket:${sha(SITE["/downloads/planning-sheet.pdf"])}.pdf`,
    };
    for (const item of expected.media) if (named[item.id]) item.src = named[item.id];

    const file = await opened(out);
    // The logo and the link are still the paths they were, the first slide's captions are still words, and every other
    // word and number is there.
    expect(file.file.course).toEqual(expected);
    expect(file.media.map(item => item.src)).toEqual(Object.values(named));
    expect(packed).toEqual({ path: out, bytes: statSync(out).size, slides: 2, files: 4 });
  });

  it("gives each file the size it has, where the course had another: learners see it beside a download", async () => {
    const course = siteCourse(), sheet = course.media.find(item => item.id === "mdocument1")!;
    sheet.bytes = 84_411;
    const { source, site, out } = place(course);
    await packCourse(source, site, out);
    expect((await opened(out)).file.course.media.find(item => item.id === "mdocument1")!.bytes).toBe(28);
  });

  it("takes a picture named .JPEG, and names it .jpg as a course file does", async () => {
    const course = siteCourse(), photo = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, ...words("a photograph")]);
    Object.assign(course.media[0], { src: "/photos/team.JPEG", type: "image/jpeg" });
    const { source, site, out } = place(course, { ...SITE, "/photos/team.JPEG": photo });
    await packCourse(source, site, out);
    expect((await opened(out)).file.course.media[0].src).toBe(`bucket:${sha(photo)}.jpg`);
  });

  it("keeps the example course, which names no file, word for word", async () => {
    const out = join(work, "clear-team-check-ins.slide-course.zip");
    const packed = await packCourse(EXAMPLE, "public", out);
    expect((await opened(out)).text).toBe(readFileSync(EXAMPLE, "utf8"));
    expect(packed).toEqual({ path: out, bytes: statSync(out).size, slides: 5, files: 0 });
  });

  it("gives the same bytes for the same course and files, wherever they are and whenever they were saved", async () => {
    const first = place(), second = place();
    for (const src of Object.keys(SITE)) utimesSync(join(second.site, src), new Date("2020-01-01"), new Date("2020-01-01"));
    await packCourse(first.source, first.site, first.out);
    await packCourse(second.source, second.site, second.out);
    expect(sha(readFileSync(second.out))).toBe(sha(readFileSync(first.out)));
  });
});

/** What packing says when it stops. Nothing may be left where the course file was to go. */
async function refusal({ source, site, out }: ReturnType<typeof place>): Promise<string[]> {
  const said = await packCourse(source, site, out).then(() => { throw new Error("The course was packed, and should not have been."); }, (error: Error) => error.message);
  expect(existsSync(dirname(out)) ? readdirSync(dirname(out)) : []).toEqual([]);
  const [first, ...reasons] = said.split("\n");
  expect(first).toBe("The course file was not made.");
  return reasons.map(line => line.trim());
}

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...words("a picture of another kind")]);

describe("packing a slide course stops, and writes nothing", () => {
  it("at a path that climbs out of the public folder, though there is a picture where it leads", async () => {
    const course = siteCourse();
    course.media[0].src = "/photos/../../private.webp";
    const at = place(course);
    writeFileSync(join(at.folder, "private.webp"), SITE["/photos/team.webp"]);
    expect(await refusal(at)).toEqual(['"/photos/../../private.webp" leads outside the public folder.']);
  });

  it("at a link in the public folder to a file outside it", async () => {
    const at = place();
    writeFileSync(join(at.folder, "private.webp"), SITE["/photos/team.webp"]);
    rmSync(join(at.site, "photos/team.webp"));
    symlinkSync(join(at.folder, "private.webp"), join(at.site, "photos/team.webp"));
    expect(await refusal(at)).toEqual(['"/photos/team.webp" leads outside the public folder.']);
  });

  it("at a file that is not what its ending says", async () => {
    expect(await refusal(place(siteCourse(), { ...SITE, "/photos/team.webp": PNG }))).toEqual(['"/photos/team.webp" has a name that ends in .webp, but it holds a picture (PNG).']);
    expect(await refusal(place(siteCourse(), { ...SITE, "/audio/welcome.mp3": words("<!doctype html><title>Not found</title>") }))).toEqual(['"/audio/welcome.mp3" is not a picture, recording, captions file or document a course can hold.']);
  });

  it("at a kind of file a course file cannot hold yet", async () => {
    const course = siteCourse();
    course.media.push({ id: "mvideo0001", kind: "video", src: "/video/tour.mp4", type: "video/mp4", bytes: 12, transcript: ["A walk around the office."] });
    expect(await refusal(place(course, { ...SITE, "/video/tour.mp4": words("a short tour") }))).toEqual(['A course file cannot hold a file of this kind yet: "/video/tour.mp4".']);
  });

  it("at files that are not there, and names every file that is wrong, each once", async () => {
    const course = siteCourse();
    course.media.push({ ...course.media[0], id: "mpicture02" });
    const { "/photos/team.webp": _, ...rest } = SITE;
    expect(await refusal(place(course, { ...rest, "/downloads/planning-sheet.pdf": PNG }))).toEqual([
      '"/photos/team.webp" is not in the public folder.',
      '"/downloads/planning-sheet.pdf" has a name that ends in .pdf, but it holds a picture (PNG).',
    ]);
  });

  it("at a file that was added to the course, which the website's folder does not have", async () => {
    const course = siteCourse(), added = `bucket:${sha(PNG)}.png`;
    course.media.push({ id: "madded0001", kind: "picture", src: added, type: "image/png", bytes: PNG.length, width: 4, height: 4, alt: "Another picture." });
    expect(await refusal(place(course))).toEqual(["A file this version names is not there:", added]);
  });
});

describe("a packed course is opened again before it is kept", () => {
  it("and when it does not open, the refusal is given and an earlier course file stays as it was", async () => {
    const { source, site, out } = place();
    await packCourse(source, site, out);
    const earlier = sha(readFileSync(out));

    // A disk that changes one byte of the recording as the course file is written.
    vi.resetModules();
    vi.doMock("../lib/slides/publish", async original => {
      const real = await original<typeof import("../lib/slides/publish")>();
      const courseFile = async (input: CourseFileInput) => {
        const made = await real.courseFile(input);
        if (!made.ok) return made;
        return { ok: true, file: { ...made.file, async *data() {
          for await (const piece of made.file.data()) {
            const bad = piece.slice(), at = Buffer.from(bad).indexOf("a recording of the welcome");
            if (at >= 0) bad[at] ^= 0xff;
            yield bad;
          }
        } } };
      };
      return { ...real, courseFile };
    });
    try {
      const { packCourse: onBadDisk } = await import("../scripts/courses/pack");
      await expect(onBadDisk(source, site, out)).rejects.toThrow(/^The course file was not made\.\n {2}This course file cannot be opened\. .*checksum/);
    } finally {
      vi.doUnmock("../lib/slides/publish");
      vi.resetModules();
    }
    expect(sha(readFileSync(out))).toBe(earlier);
    expect(readdirSync(dirname(out))).toEqual(["planning-a-meeting.slide-course.zip"]);
  });
});

describe("npm run course:pack", () => {
  const pack = (...given: string[]) => spawnSync(process.execPath, ["scripts/courses/pack.ts", ...given], { encoding: "utf8" });

  it("writes the course file and says where it is, how large it is and that it opens", () => {
    const { source, site, out } = place();
    const { status, stdout, stderr } = spawnSync("npm", ["run", "--silent", "course:pack", "--", source, site, out], { encoding: "utf8" });
    expect({ status, stderr }).toEqual({ status: 0, stderr: "" });
    expect(stdout).toBe(`${out}  2 KB\nOpened again and checked: 2 slides, 4 files.\n`);
    expect(existsSync(out)).toBe(true);
  });

  it("gives the message alone when it stops", () => {
    const { source, site, out } = place(siteCourse(), { ...SITE, "/photos/team.webp": PNG });
    const { status, stdout, stderr } = pack(source, site, out);
    expect({ status, stdout }).toEqual({ status: 1, stdout: "" });
    expect(stderr).toBe('The course file was not made.\n  "/photos/team.webp" has a name that ends in .webp, but it holds a picture (PNG).\n');
  });

  it("asks for all three when one is left out, and says which one is not there", () => {
    const { source, site, out, folder } = place();
    for (const given of [[], [source, site], [source, site, out, "more"]]) expect(pack(...given).stderr).toMatch(/^Give the course, the public folder .*: npm run course:pack -- .*\n$/);
    expect(pack("none.slides.json", site, out).stderr).toBe("There is no slide course file at none.slides.json.\n");
    expect(pack(source, join(folder, "pubic"), out).stderr).toBe(`There is no folder at ${join(folder, "pubic")}.\n`);
    expect(existsSync(out)).toBe(false);
  });

  it("writes only to a name a course file has, so a mistyped one never replaces another file", () => {
    const { source, site } = place(), before = readFileSync(source, "utf8");
    const { status, stderr } = pack(source, site, source);
    expect(status).toBe(1);
    expect(stderr).toBe("Give the course file a name that ends in .slide-course.zip, such as planning-a-meeting.slide-course.zip.\n");
    expect(readFileSync(source, "utf8")).toBe(before);
  });
});
