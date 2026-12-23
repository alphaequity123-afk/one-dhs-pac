import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WORDS } from "@/lib/slides/builder-words";
import { fileText, toFile } from "@/lib/slides/draft";
import { webAddress, webHost } from "@/lib/slides/web-host";
import { exampleCourse } from "./slides-player-scripts";

/**
 * The website's host (lib/slides/web-host.ts) asks for exactly the addresses the screens used to ask for, in the same
 * way, and turns each answer of the server into what the screens are told. No request leaves the test: `send` is a
 * stand-in that records what was asked and gives the next answer.
 */

type Asked = { address: string; method: string; headers: Record<string, string>; body: unknown };

function site(answers: (Response | Error)[] = []) {
  const asked: Asked[] = [];
  const send = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : init?.body ?? null;
    asked.push({ address: String(input), method: init?.method ?? "GET", headers: (init?.headers ?? {}) as Record<string, string>, body });
    const next = answers.shift() ?? json({});
    if (next instanceof Error) throw next;
    return next;
  }) as typeof fetch;
  const pushed: string[] = [];
  const host = webHost({ push: address => pushed.push(address), uploads: true, send });
  return { host, asked, pushed, answers };
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const course = exampleCourse();
const text = fileText(course);
const API = "/manage/slide-builder/api";
const ONE = `${API}/courses/${course.id}`;

/** A stand-in for the browser's window: its storage, and where it was sent. */
function page() {
  const kept = new Map<string, string>();
  const went: string[] = [];
  const localStorage = {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => { kept.set(key, value); },
    removeItem: (key: string) => { kept.delete(key); },
  };
  vi.stubGlobal("window", { localStorage, location: { assign: (address: string) => went.push(address) } });
  return { kept, went };
}
afterEach(() => { vi.unstubAllGlobals(); });

describe("The pages of the website", () => {
  it("each have their address", () => {
    expect(webAddress({ screen: "list" })).toBe("/manage/slide-builder");
    expect(webAddress({ screen: "editor", course: "abc123" })).toBe("/manage/slide-builder/abc123");
    expect(webAddress({ screen: "editor", course: "abc123", slide: "slide9" })).toBe("/manage/slide-builder/abc123?slide=slide9");
    expect(webAddress({ screen: "preview", course: "abc123" })).toBe("/manage/slide-builder/abc123/preview");
    expect(webAddress({ screen: "preview", course: "abc123", slide: "slide9" })).toBe("/manage/slide-builder/abc123/preview?slide=slide9");
  });

  it("are reached through the site's router, and the preview by loading it afresh", () => {
    const { went } = page();
    const { host, pushed } = site();
    expect(host.nav.address({ screen: "editor", course: "abc123" })).toBe("/manage/slide-builder/abc123");
    host.nav.go({ screen: "list" });
    host.nav.go({ screen: "editor", course: "abc123" });
    expect(pushed).toEqual(["/manage/slide-builder", "/manage/slide-builder/abc123"]);
    expect(went).toEqual([]);
    host.nav.go({ screen: "preview", course: "abc123", slide: "slide9" });
    expect(went).toEqual(["/manage/slide-builder/abc123/preview?slide=slide9"]);
    expect(pushed).toHaveLength(2);
  });

  it("draw the canvas and the preview from the site's own pages", () => {
    const { host } = site();
    expect(host.frames.canvas).toBe(`${API}/canvas`);
    expect(host.frames.preview({ course: course.id, start: "slide9", view: "reading" })).toBe(`${ONE}/preview?start=slide9&view=reading`);
  });
});

describe("The list of courses on the website", () => {
  it("is read from the courses address", async () => {
    const listed = { id: course.id, title: course.title, updatedAt: "2026-01-05T10:00:00.000Z", shownVersion: 2 };
    const { host, asked } = site([json({ courses: [listed], deleted: [] })]);
    expect(await host.courses.list()).toEqual({ ok: true, courses: [listed], deleted: [] });
    expect(asked).toEqual([{ address: `${API}/courses`, method: "GET", headers: {}, body: null }]);
  });

  it("answers a problem when the server does not answer", async () => {
    expect(await site([json({}, 500)]).host.courses.list()).toEqual({ ok: false, problem: WORDS.list.failed });
    expect(await site([new Error("offline")]).host.courses.list()).toEqual({ ok: false, problem: WORDS.list.failed });
  });

  it("starts a course by posting how it starts, as the list always did", async () => {
    const listed = { id: "new123", title: "A new slide course", updatedAt: "2026-01-05T10:00:00.000Z", shownVersion: null };
    const { host, asked } = site([json({ course: listed }, 201), json({ course: listed, slides: 12, sections: 3, notes: 2 }, 201), json({ problems: ["The file is not a slide course."] }, 422)]);
    expect(await host.courses.start({ start: "new", title: "A new slide course" })).toMatchObject({ ok: true, course: listed });
    expect(await host.courses.start({ start: "script", lessons: [{ lesson: 1 }] })).toEqual({ ok: true, course: listed, slides: 12, sections: 3, notes: 2 });
    expect(await host.courses.start({ start: "file", file: { nothing: true } })).toEqual({ ok: false, problems: ["The file is not a slide course."] });
    expect(asked.map(one => [one.method, one.address, one.headers, one.body])).toEqual([
      ["POST", `${API}/courses`, { "content-type": "application/json" }, { start: "new", title: "A new slide course" }],
      ["POST", `${API}/courses`, { "content-type": "application/json" }, { start: "script", lessons: [{ lesson: 1 }] }],
      ["POST", `${API}/courses`, { "content-type": "application/json" }, { start: "file", file: { nothing: true } }],
    ]);
  });

  it("deletes and restores at the course's own addresses", async () => {
    const { host, asked } = site([json({}), json({}), json({}, 404)]);
    expect(await host.courses.remove("abc123")).toEqual({ ok: true });
    expect(await host.courses.restore?.("abc123")).toEqual({ ok: true });
    expect(await host.courses.restore?.("gone99")).toEqual({ ok: false, problem: WORDS.list.failed });
    expect(asked.map(one => [one.method, one.address])).toEqual([
      ["DELETE", `${API}/courses/abc123`], ["POST", `${API}/courses/abc123/restore`], ["POST", `${API}/courses/gone99/restore`],
    ]);
  });

  it("opens a course by reading its file and revision", async () => {
    const { host, asked } = site([json({ file: text, revision: 7 }), json({ problems: ["This course was not found."] }, 404)]);
    const opened = await host.open(course.id);
    expect(opened.ok && opened.store.id).toBe(course.id);
    expect(opened.ok && opened.store.file).toBe(text);
    expect(asked[0]).toMatchObject({ address: ONE, method: "GET", headers: { accept: "application/json" } });
    expect(await host.open("gone99")).toEqual({ ok: false, problems: ["This course was not found."] });
  });
});

describe("Saving a course on the website", () => {
  it("puts the course file with the revision it started from, then with the revision the server gave", async () => {
    const { host, asked } = site([json({ revision: 8 }), json({ revision: 9 })]);
    const store = host.opened(course.id, text, 7);
    expect(await store.put(toFile(course))).toEqual({ kept: true });
    expect(await store.put(toFile({ ...course, title: "Changed" }))).toEqual({ kept: true });
    expect(asked[0]).toEqual({ address: ONE, method: "PUT", headers: { "content-type": "application/json" }, body: { file: JSON.parse(JSON.stringify(toFile(course))), revision: 7 } });
    expect(asked[1].body).toMatchObject({ revision: 8, file: { course: { title: "Changed" } } });
  });

  it("answers failed, never kept, when the server is down, cannot be reached or answers nonsense", async () => {
    for (const answer of [json({}, 500), json({}, 503), new Error("offline"), new Response("<html>", { status: 200 })]) {
      const { host } = site([answer]);
      expect(await host.opened(course.id, text, 7).put(toFile(course))).toEqual({ kept: false, why: "failed" });
    }
  });

  it("answers refused, with the server's reason, for a course the server will not take", async () => {
    const { host } = site([json({ problems: [WORDS.editor.slugTaken] }, 422), json({}, 400), json({}, 401)]);
    const store = host.opened(course.id, text, 7);
    expect(await store.put(toFile(course))).toEqual({ kept: false, why: "refused", problem: `Not saved: ${WORDS.editor.slugTaken}` });
    expect(await store.put(toFile(course))).toEqual({ kept: false, why: "refused", problem: `Not saved: ${WORDS.list.failed}` });
    expect(await store.put(toFile(course))).toEqual({ kept: false, why: "refused", problem: WORDS.editor.signedOut });
  });

  it("answers newer when another window saved first, and keeps this copy over it at the other window's revision", async () => {
    const { host, asked } = site([json({ revision: 12 }, 409), json({ revision: 13 }), json({ revision: 14 })]);
    const store = host.opened(course.id, text, 7);
    expect(await store.put(toFile(course))).toEqual({ kept: false, why: "newer" });
    expect(await store.put(toFile(course), { over: true })).toEqual({ kept: true });
    expect(await store.put(toFile(course))).toEqual({ kept: true });
    expect(asked.map(one => (one.body as { revision: number }).revision)).toEqual([7, 12, 13]);
  });

  it("opens the newer copy and saves from its revision afterwards", async () => {
    const theirs = fileText({ ...course, title: "Theirs" });
    const { host, asked } = site([json({ revision: 12 }, 409), json({ file: theirs, revision: 12 }), json({ revision: 13 })]);
    const store = host.opened(course.id, text, 7);
    await store.put(toFile(course));
    expect(await store.newer?.()).toEqual({ ok: true, file: theirs });
    expect(asked[1]).toMatchObject({ address: ONE, method: "GET" });
    await store.put(toFile(course));
    expect((asked[2].body as { revision: number }).revision).toBe(12);
  });

  it("does not open a newer copy that cannot be read", async () => {
    const { host } = site([json({ file: "{}", revision: 12 }), json({}, 500)]);
    const store = host.opened(course.id, text, 7);
    expect(await store.newer?.()).toEqual({ ok: false, problem: WORDS.list.failed });
    expect(await store.newer?.()).toEqual({ ok: false, problem: WORDS.list.failed });
  });
});

describe("The safety copy in the browser", () => {
  const KEY = `slide-builder-safety:${course.id}`;
  let browser: ReturnType<typeof page>;
  beforeEach(() => { browser = page(); });

  it("is kept under the course's key with the revision it was made against", async () => {
    const { host } = site([json({ revision: 8 })]);
    const store = host.opened(course.id, text, 7);
    await store.aside.put("first");
    expect(JSON.parse(browser.kept.get(KEY)!)).toEqual({ revision: 7, file: "first" });
    await store.put(toFile(course));
    await store.aside.put("second");
    expect(JSON.parse(browser.kept.get(KEY)!)).toEqual({ revision: 8, file: "second" });
    await store.aside.clear();
    expect(browser.kept.has(KEY)).toBe(false);
  });

  it("is offered back while the server still has the revision it was made against", async () => {
    browser.kept.set(KEY, JSON.stringify({ revision: 7, file: "unsaved work" }));
    expect(await site().host.opened(course.id, text, 7).aside.get()).toBe("unsaved work");
    expect(browser.kept.has(KEY)).toBe(true);
  });

  it("is dropped once the server has a later revision", async () => {
    browser.kept.set(KEY, JSON.stringify({ revision: 7, file: "old work" }));
    expect(await site().host.opened(course.id, text, 9).aside.get()).toBeNull();
    expect(browser.kept.has(KEY)).toBe(false);
  });

  it("is nothing when the browser keeps nothing, or keeps something unreadable", async () => {
    expect(await site().host.opened(course.id, text, 7).aside.get()).toBeNull();
    browser.kept.set(KEY, "not json");
    expect(await site().host.opened(course.id, text, 7).aside.get()).toBeNull();
    vi.stubGlobal("window", {});
    const store = site().host.opened(course.id, text, 7);
    expect(await store.aside.get()).toBeNull();
    await expect(store.aside.put("x")).resolves.toBeUndefined();
    await expect(store.aside.clear()).resolves.toBeUndefined();
  });
});

describe("A course's files on the website", () => {
  it("load from the media address when uploaded, and from the site itself otherwise", () => {
    const { media } = site().host.opened(course.id, text, 7);
    expect(media.address("bucket:0a1b.mp3")).toBe(`${API}/media/0a1b.mp3`);
    expect(media.address("/audio/welcome.mp3")).toBe("/audio/welcome.mp3");
  });

  it("are added through a field where uploads are set up, and not at all where they are not", () => {
    expect(site().host.opened(course.id, text, 7).media.adding).toBe("field");
    const without = webHost({ push: () => undefined, uploads: false, send: (async () => json({})) as typeof fetch });
    expect(without.opened(course.id, text, 7).media.adding).toBeNull();
    expect(webHost({ push: () => undefined }).opened(course.id, text, 7).media.adding).toBeNull();
  });

  it("are uploaded as a form with the file in it", async () => {
    const item = { kind: "audio", src: "bucket:0a1b.mp3", type: "audio/mpeg", bytes: 3, seconds: 2, title: "welcome.mp3" };
    const { host, asked } = site([json({ item }, 201), json({ problems: ["This file is not one the builder takes."] }, 422), new Error("offline")]);
    const { media } = host.opened(course.id, text, 7);
    const file = new File([new Uint8Array([1, 2, 3])], "welcome.mp3", { type: "audio/mpeg" });
    expect(await media.add(file)).toEqual({ ok: true, item });
    expect(asked[0]).toMatchObject({ address: `${API}/media`, method: "POST", headers: {} });
    expect((asked[0].body as FormData).get("file")).toBe(file);
    expect(await media.add(file)).toEqual({ ok: false, why: "refused", problems: ["This file is not one the builder takes."] });
    expect(await media.add(file)).toEqual({ ok: false, why: "refused", problems: [WORDS.uploads.failed] });
    expect(await media.add(null)).toEqual({ ok: false, why: "refused", problems: [WORDS.uploads.noFile] });
    expect(asked).toHaveLength(3);
  });

  it("lists the site's own files, and uses one by posting its place on the site", async () => {
    const files = [{ src: "/audio/welcome.mp3", kind: "audio", bytes: 1200 }];
    const item = { kind: "audio", src: "/audio/welcome.mp3", type: "audio/mpeg", bytes: 1200, seconds: 4 };
    const { host, asked } = site([json({ files }), json({ item }), json({ problems: ["Not a file of the site."] }, 422), json({}, 500)]);
    const { media } = host.opened(course.id, text, 7);
    expect(await media.library()).toEqual(files);
    expect(await media.fromLibrary("/audio/welcome.mp3")).toEqual({ ok: true, item });
    expect(await media.fromLibrary("/nothing.mp3")).toEqual({ ok: false, why: "refused", problems: ["Not a file of the site."] });
    expect(await media.library()).toEqual([]);
    expect(asked.map(one => [one.method, one.address, one.body])).toEqual([
      ["GET", `${API}/media`, null],
      ["POST", `${API}/media`, { site: "/audio/welcome.mp3" }],
      ["POST", `${API}/media`, { site: "/nothing.mp3" }],
      ["GET", `${API}/media`, null],
    ]);
  });
});

describe("Publishing on the website", () => {
  const version = { number: 3, createdAt: "2026-01-05T10:00:00.000Z", title: course.title, slug: course.slug, slides: 9 };

  it("lists the versions and the one shown", async () => {
    const { host, asked } = site([json({ versions: [version], shown: 3 }), json({}, 500)]);
    const { publishing } = host.opened(course.id, text, 7);
    expect(await publishing.versions()).toEqual({ versions: [version], shown: 3 });
    expect(asked[0]).toMatchObject({ address: `${ONE}/versions`, method: "GET", headers: { accept: "application/json" } });
    await expect(publishing.versions()).rejects.toThrow();
  });

  it("publishes the revision the server last saved from this window", async () => {
    const { host, asked } = site([json({ revision: 8 }), json({ version, versions: [version], renumbered: 2 }, 201)]);
    const store = host.opened(course.id, text, 7);
    await store.put(toFile(course));
    expect(await store.publishing.publish()).toEqual({ ok: true, version, versions: [version], renumbered: 2 });
    expect(asked[1]).toEqual({ address: `${ONE}/versions`, method: "POST", headers: { "content-type": "application/json" }, body: { revision: 8 } });
  });

  it("says the course is not kept when the server has another revision, and gives the check's reasons when it stops", async () => {
    const { host } = site([json({}, 409), json({ problems: ["Slide 2: the picture has no description."] }, 422), new Error("offline")]);
    const { publishing } = host.opened(course.id, text, 7);
    expect(await publishing.publish()).toEqual({ ok: false, why: "not-kept", problems: [] });
    expect(await publishing.publish()).toEqual({ ok: false, why: "failed", problems: ["Slide 2: the picture has no description."] });
    expect(await publishing.publish()).toEqual({ ok: false, why: "failed", problems: [] });
  });

  it("downloads each package from its address", () => {
    const { packages } = site().host.opened(course.id, text, 7).publishing;
    expect(packages && "address" in packages && [packages.address(3, "web"), packages.address(3, "scorm12")]).toEqual([`${ONE}/versions/3/web.zip`, `${ONE}/versions/3/scorm12.zip`]);
  });

  it("shows a version to learners, and stops showing it, at the shown address", async () => {
    const { host, asked } = site([json({ course: { shownVersion: 3 } }), json({ course: { shownVersion: null } }), json({ problems: ["That version is not there."] }, 404), new Error("offline")]);
    const { showing } = host.opened(course.id, text, 7).publishing;
    expect(showing?.address("clear-team-check-ins")).toBe("/learn/course/clear-team-check-ins");
    expect(await showing?.set(3)).toEqual({ ok: true, shown: 3 });
    expect(await showing?.set(null)).toEqual({ ok: true, shown: null });
    expect(await showing?.set(9)).toEqual({ ok: false, problem: "That version is not there." });
    expect(await showing?.set(3)).toEqual({ ok: false, problem: WORDS.publish.failed });
    expect(asked.map(one => [one.method, one.address, one.body]).slice(0, 3)).toEqual([
      ["PUT", `${ONE}/shown`, { version: 3 }], ["DELETE", `${ONE}/shown`, null], ["PUT", `${ONE}/shown`, { version: 9 }],
    ]);
  });
});
