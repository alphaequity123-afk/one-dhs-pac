import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { WORDS } from "@/lib/slides/builder-words";
import { allSlides, fileText, newCourse, openCourse, toFile } from "@/lib/slides/draft";
import type { Kept } from "@/lib/slides/host";
import { memoryHost } from "@/lib/slides/memory-host";
import type { MediaItem, SlideCourse } from "@/lib/slides/schema";
import { exampleCourse } from "./slides-player-scripts";

/**
 * The host that keeps everything in memory (lib/slides/memory-host.ts): what the tests of the screens and a plain
 * page run on. It follows the builder's own rules, so what works on it works on the website and in the application.
 */

const course = exampleCourse();
const bytes = (path: string) => new Uint8Array(readFileSync(new URL(`../public/${path}`, import.meta.url)));
const lessons = () => ["lesson-01", "lesson-02"].map(name => JSON.parse(readFileSync(`tests/fixtures/slides/toolkit-script/${name}.json`, "utf8")));
const opened = async (host: ReturnType<typeof memoryHost>, id: string) => {
  const result = await host.open(id);
  if (!result.ok) throw new Error(result.problems.join(" "));
  return result.store;
};
/** The kept course, read back. */
const kept = (host: ReturnType<typeof memoryHost>, id: string): SlideCourse => {
  const read = openCourse(host.kept(id));
  if (!read.ok) throw new Error(read.problems.join(" "));
  return read.course;
};

describe("The courses kept in memory", () => {
  it("start with the ones it is given, newest change first, and nothing deleted", async () => {
    const second = { ...course, id: "second0001", slug: "second-course", title: "Second course" };
    const host = memoryHost({ courses: [toFile(course), fileText(second)], now: () => new Date("2026-01-05T10:00:00Z") });
    const list = await host.courses.list();
    expect(list).toEqual({
      ok: true, deleted: [],
      courses: [
        { id: "second0001", title: "Second course", updatedAt: "2026-01-05T10:00:00.000Z", shownVersion: null },
        { id: course.id, title: course.title, updatedAt: "2026-01-05T10:00:00.000Z", shownVersion: null },
      ],
    });
    expect(host.kept(course.id)).toBe(fileText(course));
  });

  it("refuses to start from a course that does not pass the checks", () => {
    expect(() => memoryHost({ courses: [{ format: "slide-course", version: 1, course: { ...course, sections: [] } } as never] })).toThrow(/does not pass the checks/);
  });

  it("starts a new course with the title given, and opens it", async () => {
    const host = memoryHost();
    const started = await host.courses.start({ start: "new", title: "  Welcoming new staff  " });
    if (!started.ok) throw new Error(started.problems.join(" "));
    expect(started.course.title).toBe("Welcoming new staff");
    expect(started.slides).toBe(1);
    const store = await opened(host, started.course.id);
    expect(store.id).toBe(started.course.id);
    expect(store.file).toBe(host.kept(started.course.id));
    expect((await host.courses.list())).toMatchObject({ ok: true, courses: [{ id: started.course.id }] });
    // No title: the starter's own.
    expect(await host.courses.start({ start: "new", title: "   " })).toMatchObject({ ok: true, course: { title: WORDS.starter.courseTitle } });
  });

  it("gives a course from a file a new id and short name when another course has them", async () => {
    const host = memoryHost({ courses: [toFile(course)] });
    const started = await host.courses.start({ start: "file", file: toFile(course) });
    if (!started.ok) throw new Error(started.problems.join(" "));
    expect(started.course.id).not.toBe(course.id);
    const copy = kept(host, started.course.id);
    expect(copy.id).toBe(started.course.id);
    expect(copy.slug).toBe(`${course.slug}-2`);
    expect(kept(host, course.id).slug).toBe(course.slug);
    expect(await host.courses.start({ start: "file", file: toFile(course) })).toMatchObject({ ok: true });
    expect([...new Set((await host.courses.list() as { courses: { id: string }[] }).courses.map(one => kept(host, one.id).slug))]).toHaveLength(3);
  });

  it("refuses a file that is not a slide course, with the reasons", async () => {
    const host = memoryHost();
    const started = await host.courses.start({ start: "file", file: { format: "something-else" } });
    expect(started.ok).toBe(false);
    expect(!started.ok && started.problems.length).toBeGreaterThan(0);
    expect(await host.courses.list()).toMatchObject({ courses: [] });
  });

  it("starts a course from a slide script, and says how much came in", async () => {
    const host = memoryHost();
    const started = await host.courses.start({ start: "script", lessons: lessons(), title: "From the script" });
    if (!started.ok) throw new Error(started.problems.join(" "));
    const made = kept(host, started.course.id);
    expect(made.title).toBe("From the script");
    expect(started.slides).toBe(allSlides(made).length);
    expect(started.sections).toBe(made.sections.length);
    expect(started.notes).toBeGreaterThan(0);
    expect(await host.courses.start({ start: "script", lessons: [{ nothing: true }] })).toEqual({ ok: false, problems: [WORDS.list.scriptUnreadable] });
    expect(await host.courses.start({ start: "script", lessons: [] })).toEqual({ ok: false, problems: [WORDS.list.scriptUnreadable] });
  });

  it("uses a recording of the library that a slide script names", async () => {
    const recordings = (host: ReturnType<typeof memoryHost>, id: string) => kept(host, id).media.filter(item => item.kind === "audio").map(item => item.src);
    const library: Omit<MediaItem, "id">[] = [{ kind: "audio", src: "/audio/organizational-culture/c1.mp3", type: "audio/mpeg", bytes: 4000, seconds: 12 }];
    const withFile = memoryHost({ library }), without = memoryHost();
    const first = await withFile.courses.start({ start: "script", lessons: lessons() });
    const second = await without.courses.start({ start: "script", lessons: lessons() });
    if (!first.ok || !second.ok) throw new Error("the script did not import");
    expect(recordings(withFile, first.course.id)).toEqual(["/audio/organizational-culture/c1.mp3"]);
    expect(recordings(without, second.course.id)).toEqual([]);
  });

  it("copies a course under a new id, title and short name", async () => {
    const host = memoryHost({ courses: [toFile(course)] });
    const started = await host.courses.start({ start: "copy", id: course.id });
    if (!started.ok) throw new Error(started.problems.join(" "));
    expect(started.course.title).toBe(WORDS.starter.copy(course.title));
    expect(kept(host, started.course.id).slug).toBe(`${course.slug}-copy`);
    expect(await host.courses.start({ start: "copy", id: "nothing000" })).toEqual({ ok: false, problems: [WORDS.refused.notFound] });
  });

  it("deletes a course into the deleted list, and restores it", async () => {
    const host = memoryHost({ courses: [toFile(course)] });
    expect(await host.courses.remove(course.id)).toEqual({ ok: true });
    expect(await host.courses.list()).toMatchObject({ courses: [], deleted: [{ id: course.id }] });
    expect(await host.open(course.id)).toEqual({ ok: false, problems: [WORDS.refused.notFound] });
    expect(await host.courses.remove(course.id)).toEqual({ ok: false, problem: WORDS.refused.notFound });
    expect(await host.courses.restore?.(course.id)).toEqual({ ok: true });
    expect(await host.courses.list()).toMatchObject({ courses: [{ id: course.id }], deleted: [] });
    expect(await host.courses.restore?.("nothing000")).toEqual({ ok: false, problem: WORDS.refused.notFound });
  });

  it("can delete for good instead, once the person has said yes, and then offers no way back", async () => {
    const answers = [false, true];
    const asked: string[] = [];
    const host = memoryHost({ courses: [toFile(course)], deleting: { ask: title => { asked.push(title); return answers.shift() ?? false; } } });
    expect(host.courses.restore).toBeUndefined();
    expect(await host.courses.remove(course.id)).toEqual({ ok: false, canceled: true });
    expect(await host.courses.list()).toMatchObject({ courses: [{ id: course.id }], deleted: [] });
    expect(await host.courses.remove(course.id)).toEqual({ ok: true });
    expect(asked).toEqual([course.title, course.title]);
    expect(await host.courses.list()).toEqual({ ok: true, courses: [], deleted: [] });
    expect(host.kept(course.id)).toBeUndefined();
    expect(await host.courses.remove(course.id)).toEqual({ ok: false, problem: WORDS.refused.notFound });
  });

  it("opens nothing for an id it does not have", async () => {
    expect(await memoryHost().open("nothing000")).toEqual({ ok: false, problems: [WORDS.refused.notFound] });
  });
});

describe("Keeping a course in memory", () => {
  it("keeps a course that passes the checks, and lists it with its new title", async () => {
    const times = ["2026-01-05T10:00:00Z", "2026-01-06T11:30:00Z"];
    const host = memoryHost({ courses: [toFile(course)], now: () => new Date(times.shift() ?? "2026-01-07T00:00:00Z") });
    const store = await opened(host, course.id);
    const changed = { ...course, title: "A changed title" };
    expect(await store.put(toFile(changed))).toEqual({ kept: true });
    expect(host.kept(course.id)).toBe(fileText(changed));
    expect(await host.courses.list()).toMatchObject({ courses: [{ title: "A changed title", updatedAt: "2026-01-06T11:30:00.000Z" }] });
    // The course is opened afresh with what was kept.
    expect((await opened(host, course.id)).file).toBe(fileText(changed));
  });

  it("refuses a course that does not pass the checks, or that is another course, and keeps what it had", async () => {
    const host = memoryHost({ courses: [toFile(course)] });
    const store = await opened(host, course.id);
    const broken = await store.put({ format: "slide-course", version: 1, course: { ...course, sections: [] } } as never);
    expect(broken).toMatchObject({ kept: false, why: "refused" });
    expect(!broken.kept && broken.why === "refused" && broken.problem).toMatch(/^Not saved: /);
    expect(await store.put(toFile({ ...course, id: "another001" }))).toMatchObject({ kept: false, why: "refused" });
    expect(host.kept(course.id)).toBe(fileText(course));
  });

  it("refuses to keep a course that has been deleted", async () => {
    const host = memoryHost({ courses: [toFile(course)] });
    const store = await opened(host, course.id);
    await host.courses.remove(course.id);
    expect(await store.put(toFile({ ...course, title: "Late" }))).toMatchObject({ kept: false, why: "refused" });
    expect(kept(host, course.id).title).toBe(course.title);
  });

  it("can be made to fail, refuse or hold, to show what the screens do then, and keeps nothing when it does", async () => {
    const answers: (Kept | undefined)[] = [{ kept: false, why: "failed", problem: "The disk is full." }, { kept: false, why: "newer" }, undefined];
    const host = memoryHost({ courses: [toFile(course)], put: () => answers.shift() });
    const store = await opened(host, course.id);
    const changed = toFile({ ...course, title: "Changed" });
    expect(await store.put(changed)).toEqual({ kept: false, why: "failed", problem: "The disk is full." });
    expect(await store.put(changed)).toEqual({ kept: false, why: "newer" });
    expect(host.kept(course.id)).toBe(fileText(course));
    expect(await store.put(changed)).toEqual({ kept: true });
    expect(kept(host, course.id).title).toBe("Changed");
  });

  it("puts a copy aside, offers it back while the kept course is the same, and drops it once the course has moved on", async () => {
    const host = memoryHost({ courses: [toFile(course)] });
    const store = await opened(host, course.id);
    expect(await store.aside.get()).toBeNull();
    const unkept = fileText({ ...course, title: "Not kept yet" });
    await store.aside.put(unkept);
    expect(await (await opened(host, course.id)).aside.get()).toBe(unkept);
    await store.aside.clear();
    expect(await store.aside.get()).toBeNull();

    await store.aside.put(unkept);
    await store.put(toFile({ ...course, title: "Kept from somewhere else" }));
    expect(await (await opened(host, course.id)).aside.get()).toBeNull();
  });
});

describe("A course's files in memory", () => {
  const png = bytes("images/dhs-logo.png"), mp3 = bytes("equity-toolkit-additions/audio/karen.mp3");
  const sha = (data: Uint8Array) => createHash("sha256").update(data).digest("hex");

  it("checks a file by its contents and names it by its SHA-256, as an upload is", async () => {
    const { media } = await opened(memoryHost({ courses: [toFile(course)] }), course.id);
    expect(media.adding).toBe("field");
    const picture = await media.add(new File([png], "Our logo.png"));
    expect(picture).toMatchObject({ ok: true, item: { kind: "picture", src: `bucket:${sha(png)}.png`, type: "image/png", bytes: png.length, title: "Our logo.png" } });
    expect(picture.ok && picture.item.width).toBeGreaterThan(0);
    const recording = await media.add(new File([mp3], "karen.mp3"), ["audio"]);
    expect(recording).toMatchObject({ ok: true, item: { kind: "audio", src: `bucket:${sha(mp3)}.mp3`, type: "audio/mpeg", bytes: mp3.length } });
    expect(recording.ok && recording.item.seconds).toBeGreaterThan(1);
  });

  it("refuses a file by what it is, not by its name, in plain words", async () => {
    const { media } = await opened(memoryHost({ courses: [toFile(course)] }), course.id);
    expect(await media.add(new File([new Uint8Array([77, 90, 144, 0, 3, 0, 0, 0])], "setup.png"))).toEqual({ ok: false, why: "refused", problems: [WORDS.uploads.refusedType] });
    expect(await media.add(new File([], "nothing.png"))).toEqual({ ok: false, why: "refused", problems: [WORDS.uploads.empty] });
    expect(await media.add(new File([png], "photo.jpg"))).toMatchObject({ ok: false, why: "refused" });
    expect(await media.add(null)).toEqual({ ok: false, why: "refused", problems: [WORDS.uploads.noFile] });
    // A picture where a recording was asked for.
    expect(await media.add(new File([png], "logo.png"), ["audio"])).toEqual({ ok: false, why: "refused", problems: [WORDS.uploads.refusedType] });
  });

  it("opens the host's own window when files are chosen that way, and adds nothing when the person closes it", async () => {
    const wanted: unknown[] = [];
    const choices: (File | null)[] = [new File([mp3], "karen.mp3"), null];
    const host = memoryHost({ courses: [toFile(course)], adding: "window", choose: async kinds => { wanted.push(kinds); return choices.shift() ?? null; } });
    const { media } = await opened(host, course.id);
    expect(media.adding).toBe("window");
    expect(await media.add(null, ["audio"])).toMatchObject({ ok: true, item: { kind: "audio" } });
    expect(await media.add(null)).toEqual({ ok: false, why: "canceled" });
    expect(wanted).toEqual([["audio"], undefined]);
  });

  it("adds nothing where files cannot be added", async () => {
    const { media } = await opened(memoryHost({ courses: [toFile(course)], adding: null }), course.id);
    expect(media.adding).toBeNull();
    expect(await media.add(new File([png], "logo.png"))).toEqual({ ok: false, why: "refused", problems: [WORDS.media.noBucket] });
  });

  it("lists its library without the files themselves, and gives the media item for one", async () => {
    const item: Omit<MediaItem, "id"> = { kind: "audio", src: "/audio/welcome.mp3", type: "audio/mpeg", bytes: 1200, seconds: 4 };
    const { media } = await opened(memoryHost({ courses: [toFile(course)], library: [item] }), course.id);
    expect(await media.library()).toEqual([{ src: "/audio/welcome.mp3", kind: "audio", bytes: 1200 }]);
    expect(await media.fromLibrary("/audio/welcome.mp3")).toEqual({ ok: true, item });
    expect(await media.fromLibrary("/nothing.mp3")).toEqual({ ok: false, why: "refused", problems: [WORDS.uploads.notSiteFile] });
  });

  it("gives a file of the site its address under the site, and never a place on disk", async () => {
    const { media } = await opened(memoryHost({ courses: [toFile(course)], site: "https://example.org" }), course.id);
    expect(media.address("/audio/welcome.mp3")).toBe("https://example.org/audio/welcome.mp3");
    const added = await media.add(new File([png], "logo.png"));
    const address = media.address(added.ok ? added.item.src! : "");
    expect(address).toMatch(/^(blob:|data:)/);
    expect(media.address("bucket:0000.png")).toBe("data:,");
  });

  it("reads back the captions it keeps", async () => {
    const vtt = "WEBVTT\n\n00:00.000 --> 00:02.000\nWelcome to the course.\n";
    const { media } = await opened(memoryHost({ courses: [toFile(course)] }), course.id);
    const added = await media.add(new File([vtt], "welcome.vtt"));
    expect(added).toMatchObject({ ok: true, item: { kind: "captions" } });
    expect(await media.captions(added.ok ? added.item.src! : "")).toContain("Welcome to the course.");
    expect(await media.captions("bucket:0000.vtt")).toBeNull();
  });
});

describe("Publishing in memory", () => {
  // A course with nothing that stops publishing: the starter, one slide with a title.
  const plain = newCourse("A plain course");

  it("numbers each version, newest first, and names the latest in the list", async () => {
    const host = memoryHost({ courses: [toFile(plain)], now: () => new Date("2026-01-05T10:00:00Z") });
    const store = await opened(host, plain.id);
    expect(await store.publishing.versions()).toEqual({ versions: [], shown: null });
    const first = await store.publishing.publish();
    if (!first.ok) throw new Error(first.problems.join(" "));
    expect(first.version).toEqual({ number: 1, createdAt: "2026-01-05T10:00:00.000Z", title: plain.title, slug: plain.slug, slides: allSlides(plain).length });
    expect(first.versions).toEqual([first.version]);
    expect(first.renumbered).toBe(0);
    await store.put(toFile({ ...plain, title: "Second edition" }));
    const second = await store.publishing.publish();
    expect(second).toMatchObject({ ok: true, version: { number: 2, title: "Second edition" } });
    expect((await store.publishing.versions()).versions.map(version => version.number)).toEqual([2, 1]);
    expect(await host.courses.list()).toMatchObject({ courses: [{ shownVersion: 2 }] });
  });

  it("publishes the course as it is kept, not changes that were never kept", async () => {
    const host = memoryHost({ courses: [toFile(plain)], put: () => ({ kept: false, why: "failed" }) });
    const store = await opened(host, plain.id);
    await store.put(toFile({ ...plain, title: "Never kept" }));
    expect(await store.publishing.publish()).toMatchObject({ ok: true, version: { title: plain.title } });
  });

  it("stops when the check finds something that stops publishing, says what, and publishes nothing", async () => {
    // The example course has a recording with no captions, which stops publishing.
    const host = memoryHost({ courses: [toFile(course)] });
    const store = await opened(host, course.id);
    const result = await store.publishing.publish();
    expect(result).toMatchObject({ ok: false, why: "failed" });
    expect(!result.ok && result.problems.join(" ")).toMatch(/The recording has no captions/);
    expect(await store.publishing.versions()).toEqual({ versions: [], shown: null });
    expect(await host.courses.list()).toMatchObject({ courses: [{ shownVersion: null }] });
  });

  it("offers no package files and no showing to learners: those belong to hosts that have them", async () => {
    const { publishing } = await opened(memoryHost({ courses: [toFile(plain)] }), plain.id);
    expect(publishing.packages).toBeUndefined();
    expect(publishing.showing).toBeUndefined();
  });
});

describe("The rest of the in-memory host", () => {
  it("shows every screen in one page: no screen has an address, and going to one is heard", () => {
    const host = memoryHost();
    expect(host.nav.address({ screen: "editor", course: course.id })).toBeNull();
    expect(host.nav.place()).toEqual({ screen: "list" });
    const heard: string[] = [];
    const stop = host.nav.watch(() => heard.push(host.nav.place().screen));
    host.nav.go({ screen: "editor", course: course.id });
    host.nav.go({ screen: "preview", course: course.id, slide: "slide1" });
    stop();
    host.nav.go({ screen: "list" });
    expect(heard).toEqual(["editor", "preview"]);
  });

  it("names the pages its frames draw, which a page can set", () => {
    expect(memoryHost().frames.canvas).toBe("slide-canvas.html");
    const host = memoryHost({ canvas: "/canvas", preview: at => `/preview/${at.course}/${at.start}/${at.view}` });
    expect(host.frames.canvas).toBe("/canvas");
    expect(host.frames.preview({ course: "abc", start: "s1", view: "reading" })).toBe("/preview/abc/s1/reading");
  });

  it("records each file it is asked to save, asking for the contents only then", async () => {
    const host = memoryHost();
    let asked = 0;
    expect(await host.save("course.slides.json", "application/json", () => { asked++; return "{}"; })).toEqual({ saved: true });
    expect(await host.save("captions.vtt", "text/vtt", () => ["WEBVTT\n\n", new TextEncoder().encode("00:00.000 --> 00:01.000\nHello\n")])).toEqual({ saved: true });
    expect(asked).toBe(1);
    expect(host.saved).toEqual([
      { name: "course.slides.json", type: "application/json", text: "{}" },
      { name: "captions.vtt", type: "text/vtt", text: "WEBVTT\n\n00:00.000 --> 00:01.000\nHello\n" },
    ]);
    expect(await host.save("broken.json", "application/json", () => { throw new Error("no"); })).toMatchObject({ saved: false, why: "failed" });
  });

  it("remembers what the open editor told it about leaving, until the editor stops", () => {
    const host = memoryHost();
    const work = { unkept: () => true, keep: async () => false };
    const stop = host.leaving(work);
    expect(host.work).toBe(work);
    stop();
    expect(host.work).toBeNull();
  });
});
