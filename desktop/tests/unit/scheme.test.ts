import { mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fileResponse, locate, ORIGIN, PAGE_POLICY, PREVIEW_POLICY, respond, typeOf, within, type Places } from "../../main/scheme";
import { scratch } from "./help";

// Every page, script, photograph and recording the window shows comes through one handler, at course-builder://app/.
// It answers for the application's own files and for the files kept with a course, and for nothing else on the disk.
const folder = scratch();
const site = () => {
  const root = folder(), app = join(root, "app"), courses = join(root, "courses");
  mkdirSync(join(app, "equity-toolkit-player", "audio"), { recursive: true });
  mkdirSync(join(courses, "course-a", "files"), { recursive: true });
  writeFileSync(join(app, "index.html"), "<!doctype html><title>Course Builder</title>");
  writeFileSync(join(app, "preview.html"), "<!doctype html><title>Preview</title>");
  writeFileSync(join(app, "builder.js"), "export {};");
  writeFileSync(join(app, "equity-toolkit-player", "audio", "opening.mp3"), Buffer.from(Array.from({ length: 1000 }, (_, n) => n % 256)));
  writeFileSync(join(root, "secret.txt"), "not the application's");
  writeFileSync(join(courses, "course-a", "files", "team-photo-5a1e0c2d.png"), "PNG");
  writeFileSync(join(root, "chosen.course.json"), '{"course":{}}');
  const handed: string[] = [];
  const places: Places = {
    app,
    kept: (course, file) => course === "course-a" ? join(courses, course, "files", file) : undefined,
    chosen: token => { handed.push(token); return token === "0123456789abcdef0123456789abcdef" && handed.length === 1 ? { path: join(root, "chosen.course.json"), name: "chosen.course.json" } : undefined; },
  };
  const get = (path: string, init?: RequestInit) => respond(new Request(`${ORIGIN}${path}`, init), places);
  return { root, app, places, get };
};

describe("an address the application is asked for", () => {
  it("is one of its own files, a file kept with a course, or a course file just chosen", () => {
    expect(locate(`${ORIGIN}/`)).toEqual({ kind: "app", file: "index.html" });
    expect(locate(`${ORIGIN}/builder.js`)).toEqual({ kind: "app", file: "builder.js" });
    expect(locate(`${ORIGIN}/equity-toolkit-player/photos/lesson-1-3840.avif?v=2#top`)).toEqual({ kind: "app", file: "equity-toolkit-player/photos/lesson-1-3840.avif" });
    expect(locate(`${ORIGIN}/kept/course-a/team-photo-5a1e0c2d.png`)).toEqual({ kind: "kept", course: "course-a", file: "team-photo-5a1e0c2d.png" });
    expect(locate(`${ORIGIN}/chosen/0123456789abcdef0123456789abcdef`)).toEqual({ kind: "chosen", token: "0123456789abcdef0123456789abcdef" });
  });

  it("never reaches a folder above, in any spelling", async () => {
    const { get } = site();
    const tries = [
      "/../secret.txt", "/a/../../secret.txt", "/%2e%2e/secret.txt", "/%2E%2E%2Fsecret.txt", "/..%2fsecret.txt", "/..%5csecret.txt", "/a/%2e%2e/%2e%2e/secret.txt",
      "/..\\secret.txt", "/a\\..\\..\\secret.txt", "/%5c..%5csecret.txt", "/.%2e/secret.txt", "/%252e%252e/secret.txt", "/%252e%252e%252fsecret.txt", "//secret.txt", "/a//../../secret.txt",
      "/./../secret.txt", "/builder.js/../../secret.txt", "/secret.txt%00.png", "/kept/../../secret.txt", "/kept/course-a/../../../secret.txt", "/kept/course-a/..%2f..%2f..%2fsecret.txt",
      "/chosen/../../secret.txt", "/equity-toolkit-player/../../secret.txt", "/equity-toolkit-player/audio/../../../secret.txt",
    ];
    for (const path of tries) {
      // What the address asks for is never a path with a way up or a way round in it.
      const located = locate(`${ORIGIN}${path}`);
      if ("kind" in located && located.kind === "app") expect(located.file, path).not.toMatch(/(^|\/)\.\.?(\/|$)|^\/|\\|%|\0|:/);
      // And the file outside the application's folder is never given.
      const response = await get(path);
      expect([400, 404], `${path} -> ${response.status}`).toContain(response.status);
      expect(await response.text(), path).not.toContain("not the application's");
    }
    // Plain dot segments are folded away by the address parser before the handler sees them; what is left is inside.
    expect(locate(`${ORIGIN}/a/../builder.js`)).toEqual({ kind: "app", file: "builder.js" });
    expect(locate(`${ORIGIN}/../secret.txt`)).toEqual({ kind: "app", file: "secret.txt" });
    // A slash, a backslash, a dot or an empty byte written in percent signs is refused outright.
    for (const path of ["/..%2fsecret.txt", "/a%5c..%5csecret.txt", "/builder.js%00", "/%252e%252e/secret.txt", "/a%2Fb", "/a/b%2e"]) expect(locate(`${ORIGIN}${path}`), path).toEqual({ status: 400 });
    // So is a hidden file, a Windows drive or stream, and a name Windows would trim.
    for (const path of ["/.git/config", "/a/.hidden", "/a/b:stream", "/C:/Windows/win.ini", "/trailing./x", "/trailing%20/x", "/a//b", "/a/"]) expect(locate(`${ORIGIN}${path}`), path).toEqual({ status: 400 });
  });

  it("is refused for any other host, scheme, port or method", () => {
    expect(locate("course-builder://other/index.html")).toEqual({ status: 404 });
    expect(locate("course-builder://app:8080/index.html")).toEqual({ status: 404 });
    expect(locate("course-builder://user@app/index.html")).toEqual({ status: 404 });
    expect(locate("https://app/index.html")).toEqual({ status: 404 });
    expect(locate("file:///etc/passwd")).toEqual({ status: 404 });
    expect(locate("not an address")).toEqual({ status: 400 });
    for (const method of ["POST", "PUT", "DELETE", "PATCH", "OPTIONS"]) expect(locate(`${ORIGIN}/`, method)).toEqual({ status: 405 });
    expect(locate(`${ORIGIN}/`, "HEAD")).toEqual({ kind: "app", file: "index.html" });
  });

  it("names a kept file only by a course's id and a file's own name", () => {
    for (const path of ["/kept/course-a", "/kept/course-a/a/b.png", "/kept/Course-A/photo.png", "/kept/course-a/Photo.PNG", "/kept/course-a/photo", "/kept/course_a/photo.png", "/kept/course-a/photo.toolong", "/chosen/abc", "/chosen/0123456789abcdef0123456789abcdeg", "/chosen/0123456789abcdef0123456789abcdef/x"]) {
      expect(locate(`${ORIGIN}${path}`), path).toEqual({ status: 404 });
    }
  });
});

describe("a file inside a folder", () => {
  it("is found only inside it, and not by way of a link that leads out", async () => {
    const { root, app } = site();
    expect(await within(app, "builder.js")).toBe(join(app, "builder.js"));
    expect(await within(app, "../secret.txt")).toBeUndefined();
    expect(await within(app, join(root, "secret.txt"))).toBeUndefined();
    expect(await within(app, "")).toBeUndefined();
    expect(await within(app, "missing.js")).toBeUndefined();
    symlinkSync(join(root, "secret.txt"), join(app, "link.txt"));
    symlinkSync(root, join(app, "up"));
    expect(await within(app, "link.txt")).toBeUndefined();
    expect(await within(app, "up/secret.txt")).toBeUndefined();
  });
});

describe("what the application answers", () => {
  it("gives its own pages with a policy that lets them load nothing from outside", async () => {
    const { get } = site();
    const page = await get("/");
    expect(page.status).toBe(200);
    expect(page.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(page.headers.get("content-security-policy")).toBe(PAGE_POLICY);
    expect(page.headers.get("x-content-type-options")).toBe("nosniff");
    expect(await page.text()).toContain("<title>Course Builder</title>");
    expect((await get("/preview.html")).headers.get("content-security-policy")).toBe(PREVIEW_POLICY);
    expect((await get("/builder.js")).headers.get("content-type")).toBe("text/javascript; charset=utf-8");
  });

  it("has a strict policy: its own files only, no script written into a page, no plugin, no address outside", () => {
    expect(PAGE_POLICY).toContain("default-src 'none'");
    expect(PAGE_POLICY).toContain("script-src 'self';");
    expect(PAGE_POLICY).toContain("object-src 'none'");
    expect(PAGE_POLICY).toContain("base-uri 'none'");
    expect(PAGE_POLICY).toContain("form-action 'none'");
    expect(PAGE_POLICY).not.toMatch(/script-src[^;]*unsafe/);
    for (const policy of [PAGE_POLICY, PREVIEW_POLICY]) {
      expect(policy).not.toMatch(/https?:|\*|unsafe-eval|wss?:/);
      expect(policy).toContain("object-src 'none'");
    }
  });

  it("answers 404 for what is not there and for what is outside, and 405 for anything but reading", async () => {
    const { get } = site();
    expect((await get("/missing.js")).status).toBe(404);
    expect((await get("/equity-toolkit-player")).status).toBe(404);
    expect((await get("/..%2fsecret.txt")).status).toBe(400);
    expect((await get("/", { method: "POST", body: "x" })).status).toBe(405);
    const refused = await get("/..%2fsecret.txt");
    expect(await refused.text()).not.toContain("not the application's");
    expect(refused.headers.get("content-security-policy")).toBe("default-src 'none'");
  });

  it("gives a recording whole, or the part a player asks for", async () => {
    const { get } = site();
    const whole = await get("/equity-toolkit-player/audio/opening.mp3");
    expect([whole.status, whole.headers.get("content-type"), whole.headers.get("content-length"), whole.headers.get("accept-ranges")]).toEqual([200, "audio/mpeg", "1000", "bytes"]);
    expect(new Uint8Array(await whole.arrayBuffer())).toHaveLength(1000);
    const part = await get("/equity-toolkit-player/audio/opening.mp3", { headers: { range: "bytes=100-199" } });
    expect([part.status, part.headers.get("content-range"), part.headers.get("content-length")]).toEqual([206, "bytes 100-199/1000", "100"]);
    expect([...new Uint8Array(await part.arrayBuffer())].slice(0, 3)).toEqual([100, 101, 102]);
    const tail = await get("/equity-toolkit-player/audio/opening.mp3", { headers: { range: "bytes=-10" } });
    expect([tail.status, tail.headers.get("content-range")]).toEqual([206, "bytes 990-999/1000"]);
    const open = await get("/equity-toolkit-player/audio/opening.mp3", { headers: { range: "bytes=990-" } });
    expect((await open.arrayBuffer()).byteLength).toBe(10);
    expect((await get("/equity-toolkit-player/audio/opening.mp3", { headers: { range: "bytes=2000-3000" } })).status).toBe(416);
    const head = await get("/equity-toolkit-player/audio/opening.mp3", { method: "HEAD" });
    expect([head.status, head.headers.get("content-length"), (await head.arrayBuffer()).byteLength]).toEqual([200, "1000", 0]);
  });

  it("gives a file kept with a course, and nothing for a course it does not hold", async () => {
    const { get } = site();
    const kept = await get("/kept/course-a/team-photo-5a1e0c2d.png");
    expect([kept.status, kept.headers.get("content-type"), await kept.text()]).toEqual([200, "image/png", "PNG"]);
    expect((await get("/kept/course-b/team-photo-5a1e0c2d.png")).status).toBe(404);
    expect((await get("/kept/course-a/missing-5a1e0c2d.png")).status).toBe(404);
  });

  it("hands a chosen course file over once", async () => {
    const { get } = site();
    const first = await get("/chosen/0123456789abcdef0123456789abcdef");
    expect([first.status, first.headers.get("content-type"), await first.text()]).toEqual([200, "application/json; charset=utf-8", '{"course":{}}']);
    expect((await get("/chosen/0123456789abcdef0123456789abcdef")).status).toBe(404);
    expect((await get("/chosen/ffffffffffffffffffffffffffffffff")).status).toBe(404);
  });

  it("names what each file is, and treats an unknown ending as plain bytes", async () => {
    expect(typeOf("a.AVIF")).toBe("image/avif");
    expect(typeOf("captions.vtt")).toBe("text/vtt; charset=utf-8");
    expect(typeOf("notes.docx")).toBe("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    expect(typeOf("thing.exe")).toBe("application/octet-stream");
    const { root } = site();
    expect((await fileResponse(join(root, "app"), { method: "GET", headers: new Headers() })).status).toBe(404);
  });
});
