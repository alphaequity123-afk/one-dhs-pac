import { existsSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COURSES, courseScript } from "@/scripts/courses/build";
import { courseFiles } from "@/scripts/courses/export";
import { course as anyCourse, PHOTO_WIDTHS, WEBP_WIDTHS, toolkitCourse, type Recording } from "@/lib/courses/schema";

const text = readFileSync("data/courses/equity-analysis-toolkit.json", "utf8");
const course = toolkitCourse.parse(JSON.parse(text));
const app = readFileSync("browser/equity-toolkit-player/app.ts", "utf8");
const served = (href: string) => `public${href}`;
const recordings = course.lessons.flatMap(l => [l.introduction!, ...(l.narration ? [l.narration] : []), ...l.blocks.flatMap(b => b.kind === "recording" ? [b.recording] : [])]);

/** Length of an MP3 with a constant bit rate, from its first frame header. */
function mp3Seconds(path: string): number {
  const data = readFileSync(path);
  let at = data.toString("latin1", 0, 3) === "ID3" ? 10 + ((data[6] << 21) | (data[7] << 14) | (data[8] << 7) | data[9]) : 0;
  let seconds = 0;
  while (at + 4 <= data.length) {
    if (data[at] !== 0xff || (data[at + 1] & 0xe0) !== 0xe0) { at++; continue; }
    const v1 = (data[at + 1] >> 3 & 3) === 3;
    const kbps = (v1 ? [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320] : [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160])[data[at + 2] >> 4];
    const rate = [44100, 48000, 32000][data[at + 2] >> 2 & 3] / (v1 ? 1 : (data[at + 1] >> 3 & 3) === 2 ? 2 : 4);
    if (!kbps || !rate) { at++; continue; }
    const samples = v1 ? 1152 : 576;
    seconds += samples / rate;
    at += Math.floor(samples / 8 * kbps * 1000 / rate) + (data[at + 2] >> 1 & 1);
  }
  return seconds;
}

describe("The Equity Analysis Toolkit course", () => {
  it("fits the course format, and the script the player loads is written from it", () => {
    expect(course.lessons).toHaveLength(14);
    for (const entry of COURSES) expect(readFileSync(entry.output, "utf8"), entry.output).toBe(courseScript(entry));
  });

  it("refuses a course that breaks the format", () => {
    const broken = (change: (copy: typeof course) => void) => { const copy = structuredClone(course); change(copy); return toolkitCourse.safeParse(copy).success; };
    expect(broken(() => {})).toBe(true);
    expect(broken(c => { c.lessons[1].id = c.lessons[0].id; })).toBe(false);
    expect(broken(c => { c.lessons[0].introduction!.transcript = []; })).toBe(false);
    expect(broken(c => { c.lessons[1].blocks.push(c.lessons[0].blocks.find(b => b.kind === "image")!); })).toBe(false);
  });

  it("opens every lesson with a recording and its exact words", () => {
    for (const [index, lesson] of course.lessons.entries()) {
      expect(lesson.introduction!.src).toBe(`/equity-toolkit-player/audio/lesson-${String(index + 1).padStart(2, "0")}-introduction.mp3`);
      expect(lesson.introduction!.transcript.join(" ").split(/\s+/).length, lesson.title).toBeGreaterThan(70);
    }
    const lengths = (r: Recording) => [r.src, r.seconds, Math.round(mp3Seconds(served(r.src)))] as const;
    for (const recording of recordings) {
      const [src, stated, actual] = lengths(recording);
      expect(Math.abs(stated - actual), `${src} says ${stated} seconds, is ${actual}`).toBeLessThanOrEqual(1);
    }
    expect(new Set(recordings.map(r => r.src)).size).toBe(recordings.length);
    expect(course.lessons[0].introduction!.note).toMatch(/music plays/i);
    expect(app).not.toMatch(/autoplay/i);
    expect(app).toContain("Read the transcript");
  });

  it("shows one photograph in each of lessons 1 to 13, never the same one twice", () => {
    // Every photograph in this course is kept in several sizes.
    const photos = course.lessons.map(l => l.blocks.flatMap(b => b.kind === "image" && "base" in b.photo ? [b.photo] : []));
    expect(photos.map(p => p.length)).toEqual([...Array(13).fill(1), 0]);
    const all = photos.flat();
    expect(new Set(all.map(p => p.base)).size).toBe(13);
    const contents = new Set<string>();
    for (const photo of all) {
      expect(photo.width / photo.height).toBe(1.5);
      for (const width of PHOTO_WIDTHS) expect(statSync(served(`${photo.base}-${width}.avif`)).size).toBeGreaterThan(5000);
      for (const width of WEBP_WIDTHS) expect(statSync(served(`${photo.base}-${width}.webp`)).size).toBeGreaterThan(5000);
      contents.add(readFileSync(served(`${photo.base}-960.avif`)).toString("base64"));
    }
    expect(contents.size).toBe(13);
    // The player asks for exactly the sizes that are made.
    expect(app).toContain(`set('avif',[${PHOTO_WIDTHS.join(",")}])`);
    expect(app).toContain(`set('webp',[${WEBP_WIDTHS.join(",")}])`);
  });

  it("says equity professional, names no reader and uses none of the retired words", () => {
    for (const source of [text, app]) {
      expect(source).not.toMatch(/equity directors?/i);
      expect(source).not.toMatch(/knowledge check|passing score|pass mark|fictional/i);
    }
    expect(text).not.toMatch(/\bKelly\b|\bpilot\b|sign[- ]in\b/i);
    expect(course.lessons[9].title).toBe("Align with your equity professional, before the decision");
  });

  it("ends with unscored practice, the planning sheet, the closing words and the music credit", () => {
    const last = course.lessons[13];
    expect(last.title).toBe("Put It Together");
    expect(last.blocks.map(b => b.kind)).toEqual(["text", ...Array(6).fill("check"), "downloads", "useAtWork", "note", "recording", "credit"]);
    const downloads = last.blocks.find(b => b.kind === "downloads")!;
    expect(downloads.heading).toBe("Try it on your own work");
    expect(downloads.items.map(i => [i.type, i.pages])).toEqual([["Word", 4], ["PDF", 4]]);
    for (const item of downloads.items) expect(existsSync(served(item.href)), item.href).toBe(true);
    const start = (href: string) => readFileSync(served(href)).toString("latin1", 0, 4);
    expect(start(downloads.items[0].href).slice(0, 2)).toBe("PK");
    expect(start(downloads.items[1].href)).toBe("%PDF");
    const credit = last.blocks.find(b => b.kind === "credit")!;
    expect(credit.parts.map(p => p.text).join("")).toBe("Music: “Smooth Lovin” by Kevin MacLeod (incompetech.com), licensed under Creative Commons Attribution 4.0.");
  });
});

describe("The course format's choices for any course", () => {
  const lesson = course.lessons[0];
  const { introduction: _spoken, ...silent } = lesson;
  const small = { ...course, lessons: [silent, course.lessons[1]] };
  const { full: _full, scan: _scan, mapping: _mapping, ...plain } = small;

  it("lets a lesson leave out its spoken introduction (owner decision: it is optional)", () => {
    expect(anyCourse.safeParse(plain).success).toBe(true);
    expect(toolkitCourse.safeParse(small).success).toBe(true);
    // Leaving it out is not the same as an empty one: a recording that is there still needs its words.
    expect(anyCourse.safeParse({ ...plain, lessons: [{ ...silent, introduction: { ...lesson.introduction!, transcript: [] } }] }).success).toBe(false);
  });

  it("names no file for an introduction that is not there", () => {
    const files = courseFiles(anyCourse.parse(plain));
    expect(files).not.toContain(lesson.introduction!.src);
    expect(files).toContain(course.lessons[1].introduction!.src);
  });

  it("offers three cover layouts, and a cover with no photograph carries none", () => {
    for (const layout of ["beside", "above", "none"]) expect(anyCourse.safeParse({ ...plain, coverLayout: layout }).success, layout).toBe(true);
    expect(anyCourse.safeParse({ ...plain, coverLayout: "left" }).success).toBe(false);
    // A photograph no lesson of this small course uses.
    const cover = { base: "/equity-toolkit-player/photos/lesson-05", alt: "A team reviews a proposal together.", width: 3840, height: 2560 };
    const pictured = anyCourse.parse({ ...plain, cover });
    expect(courseFiles(pictured)).toContain(`${cover.base}-1600.webp`);
    expect(courseFiles({ ...pictured, coverLayout: "above" })).toContain(`${cover.base}-1600.webp`);
    expect(courseFiles({ ...pictured, coverLayout: "none" }).some(file => file.startsWith(cover.base))).toBe(false);
    // The Toolkit course keeps its cover as it is: beside the title, the layout it has always had.
    expect("coverLayout" in course).toBe(false);
  });
});
