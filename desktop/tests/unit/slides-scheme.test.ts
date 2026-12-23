import { mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FILE_POLICY, PAGE_POLICY } from "../../main/scheme";
import { SLIDE_PAGE_POLICY } from "../../slides/main/slide-pages";
import { locate, mayShow, ORIGIN, policyFor, respond, type Places } from "../../slides/main/scheme";
import { slideChosenAddress, slideKeptAddress } from "../../slides/shared/bridge";
import { scratch } from "./help";

// Slide Builder's own address, slide-builder://app/. Everything its page shows is read through this one handler:
// the program's own files, a file an author added to a course, and nothing that is named by a path of its own.
const folder = scratch();
const ID = "abcd1234ef", FILE = `${"a1".repeat(32)}.mp3`, TOKEN = "0123456789abcdef0123456789abcdef";
const get = (path: string, headers: Record<string, string> = {}, method = "GET") => ({ url: path.includes("://") ? path : `${ORIGIN}${path}`, method, headers: new Headers(headers) });

describe("an address of Slide Builder", () => {
  it("names a file of the program, a file kept with a course, or a file the person just chose", () => {
    expect(ORIGIN).toBe("slide-builder://app");
    expect(locate(`${ORIGIN}/`)).toEqual({ kind: "app", file: "index.html" });
    expect(locate(`${ORIGIN}/slide-player/player.js`)).toEqual({ kind: "app", file: "slide-player/player.js" });
    expect(locate(`${ORIGIN}/slide-preview.html?start=slide1&view=reading`)).toEqual({ kind: "app", file: "slide-preview.html" });
    expect(locate(`${ORIGIN}${slideKeptAddress(ID, FILE)}`)).toEqual({ kind: "kept", course: ID, file: FILE });
    expect(locate(`${ORIGIN}${slideChosenAddress(TOKEN)}`)).toEqual({ kind: "chosen", token: TOKEN });
  });

  it("is refused when it is not a name the program gives: no other course's folder, no path, no other program's address", () => {
    const not = (path: string, method = "GET") => { const found = locate(path.includes("://") ? path : `${ORIGIN}${path}`, method); return "status" in found ? found.status : found; };
    // A kept file is the id of a slide course and a name made of a SHA-256 and an ending a slide course takes.
    for (const path of [`/slide-kept/${ID}`, `/slide-kept/${ID}/${FILE}/more`, `/slide-kept/A/${FILE}`, `/slide-kept/abc/${FILE}`, `/slide-kept/${ID}/notes.txt`, `/slide-kept/${ID}/course.json`, `/slide-kept/${ID}/${"a1".repeat(32)}.html`, `/slide-kept/${ID}/${"a1".repeat(32)}.svg`, `/slide-kept/${ID}/${"A1".repeat(32)}.mp3`, "/slide-kept", `/chosen/${TOKEN}/x`, "/chosen/abc"]) expect(not(path), path).toBe(404);
    // Course Builder's kept files are not Slide Builder's to serve.
    expect(not(`/kept/a-course/photo.webp`)).toBe(404);
    // A parent folder, a slash or an empty byte spelled in percent signs is refused before anything is looked for.
    for (const path of ["/slide-kept/..%2f..%2fsecret", "/a/%5c/b", "/%00", "/a%25", "/x%2fy"]) expect(not(path), path).toBe(400);
    for (const path of ["/slide-player/..%5c..%5cx", "/a//b", "/.hidden", "/a/b./c", "/a\\b"]) expect(not(path), path).toBe(400);
    // Two dots spelled in percent signs are folded away by the address itself, as two plain dots are: what is left names nothing above the program's files.
    expect(not(`/slide-kept/${ID}/%2e%2e/x`)).toBe(404);
    expect(not("/%2e%2e/secret")).toEqual({ kind: "app", file: "secret" });
    // A parent folder written plainly is folded away by the address itself before anything is looked for, so it can
    // only ever name what the folded address names: never a place above the program's own files.
    expect(not(`/slide-kept/${ID}/../${ID}/${FILE}`)).toEqual({ kind: "kept", course: ID, file: FILE });
    expect(not(`/slide-kept/${ID}/../../../secret.txt`)).toEqual({ kind: "app", file: "secret.txt" });
    for (const address of ["course-builder://app/", "slide-builder://other/", "slide-builder://app:80/", "slide-builder://user@app/", "https://app/", "file:///etc/passwd", "not an address"]) expect([400, 404]).toContain(not(address));
    for (const method of ["POST", "PUT", "DELETE"]) expect(not("/", method)).toBe(405);
  });
});

describe("what Slide Builder's address answers", () => {
  const places = (): Places & { root: string } => {
    const root = folder(), app = join(root, "app"), files = join(root, "courses", ID, "files");
    mkdirSync(join(app, "slide-player"), { recursive: true });
    mkdirSync(files, { recursive: true });
    writeFileSync(join(app, "index.html"), "<!doctype html><title>Slide Builder</title>");
    writeFileSync(join(app, "slide-canvas.html"), "<!doctype html>");
    writeFileSync(join(app, "slide-player", "player.js"), "// the player");
    writeFileSync(join(files, FILE), "0123456789");
    writeFileSync(join(root, "secret.txt"), "not a file of a course");
    return { root, app, kept: (course, file) => course === ID ? join(files, file) : undefined, chosen: token => token === TOKEN ? { path: join(root, "secret.txt"), name: "course.slide-course.zip" } : undefined };
  };

  it("gives a file of the program with the policy of its page: the builder's page, and the stricter one for the two framed pages", async () => {
    const at = places();
    const page = await respond(get("/"), at);
    expect([page.status, page.headers.get("content-type"), page.headers.get("content-security-policy")]).toEqual([200, "text/html; charset=utf-8", PAGE_POLICY]);
    expect(await page.text()).toContain("Slide Builder");
    expect((await respond(get("/slide-canvas.html"), at)).headers.get("content-security-policy")).toBe(SLIDE_PAGE_POLICY);
    expect(policyFor("SLIDE-PREVIEW.HTML")).toBe(SLIDE_PAGE_POLICY);
    expect(policyFor("slide-builder.js")).toBe(PAGE_POLICY);
    expect((await respond(get("/slide-player/player.js"), at)).headers.get("content-type")).toBe("text/javascript; charset=utf-8");
    expect((await respond(get("/nothing.js"), at)).status).toBe(404);
    // The program's folder is the only one its files come from, also by way of a link.
    symlinkSync(join(at.root, "secret.txt"), join(at.app, "linked.txt"));
    expect((await respond(get("/linked.txt"), at)).status).toBe(404);
    expect((await respond(get("/", {}, "POST"), at)).status).toBe(405);
  });

  it("gives a kept file as data only, whole or the part a recording's player asks for", async () => {
    const at = places(), address = slideKeptAddress(ID, FILE);
    const whole = await respond(get(address), at);
    expect([whole.status, whole.headers.get("content-type"), whole.headers.get("content-security-policy"), whole.headers.get("x-content-type-options"), whole.headers.get("accept-ranges"), whole.headers.get("content-length")]).toEqual([200, "audio/mpeg", FILE_POLICY, "nosniff", "bytes", "10"]);
    expect(await whole.text()).toBe("0123456789");
    const part = await respond(get(address, { range: "bytes=2-5" }), at);
    expect([part.status, part.headers.get("content-range"), part.headers.get("content-length"), await part.text()]).toEqual([206, "bytes 2-5/10", "4", "2345"]);
    const end = await respond(get(address, { range: "bytes=-3" }), at);
    expect([end.status, end.headers.get("content-range"), await end.text()]).toEqual([206, "bytes 7-9/10", "789"]);
    const rest = await respond(get(address, { range: "bytes=8-" }), at);
    expect([rest.status, await rest.text()]).toEqual([206, "89"]);
    const past = await respond(get(address, { range: "bytes=10-12" }), at);
    expect([past.status, past.headers.get("content-range")]).toEqual([416, "bytes */10"]);
    const head = await respond(get(address, {}, "HEAD"), at);
    expect([head.status, head.headers.get("content-length"), await head.text()]).toEqual([200, "10", ""]);
    // A course that is not there, a file that is not there.
    expect((await respond(get(slideKeptAddress("zzzz9999zz", FILE)), at)).status).toBe(404);
    expect((await respond(get(slideKeptAddress(ID, `${"b2".repeat(32)}.mp3`)), at)).status).toBe(404);
  });

  it("gives a file the person chose once it is asked for by its word, as data only", async () => {
    const at = places(), chosen = await respond(get(slideChosenAddress(TOKEN)), at);
    expect([chosen.status, chosen.headers.get("content-security-policy"), chosen.headers.get("content-type")]).toEqual([200, FILE_POLICY, "application/zip"]);
    expect((await respond(get(slideChosenAddress("f".repeat(32))), at)).status).toBe(404);
  });
});

describe("where Slide Builder's window and its frames may go", () => {
  it("keeps the window on the builder's page, and a frame on the two slide pages or a page of the builder's own making", () => {
    for (const address of [`${ORIGIN}/`, `${ORIGIN}/index.html`]) expect(mayShow(address, true), address).toBe(true);
    expect(mayShow(`${ORIGIN}/self-check.html`, true)).toBe(false);
    expect(mayShow(`${ORIGIN}/self-check.html`, true, ["/self-check.html"])).toBe(true);
    for (const address of [`${ORIGIN}/slide-canvas.html`, `${ORIGIN}/slide-preview.html`, `${ORIGIN}/slide-preview.html?start=abcd1234ef&view=reading`, "about:blank", "about:srcdoc", `blob:${ORIGIN}/0b0e2c5e`]) expect(mayShow(address, false), address).toBe(true);
    // Not as the window's own page; and no other address in a frame: never a kept file, a file of the program, or another program's page.
    for (const address of [`${ORIGIN}/slide-canvas.html`, "about:blank", `blob:${ORIGIN}/0b0e2c5e`, "https://example.org/", "course-builder://app/"]) expect(mayShow(address, true), address).toBe(false);
    for (const address of [`${ORIGIN}/`, `${ORIGIN}/index.html`, `${ORIGIN}/preview.html`, `${ORIGIN}${slideKeptAddress(ID, FILE)}`, `${ORIGIN}/slide-player/player.js`, `${ORIGIN}/slide-canvas.html/x`, "course-builder://app/preview.html", "course-builder://app/slide-canvas.html", "blob:course-builder://app/0b0e2c5e", "https://example.org/slide-canvas.html", "file:///slide-canvas.html", "slide-builder://other/slide-canvas.html"]) expect(mayShow(address, false), address).toBe(false);
  });
});
