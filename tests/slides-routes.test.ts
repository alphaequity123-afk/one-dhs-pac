import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

/**
 * The Slide builder is One DSD's and the owner's alone (docs/SLIDE-BUILDER.md): on One DHS every page and handler
 * answers "not found", and on One DSD a visitor who is not signed in is sent to the owner sign-in (pages) or refused
 * with 401 and no body (handlers). Nothing anywhere else on the site links to it.
 */

vi.mock("server-only", () => ({}));
const owner = vi.hoisted(() => ({ name: undefined as string | undefined }));
vi.mock("@/lib/auth", () => ({ currentOwner: async () => owner.name }));
// No handler may reach the database while refusing; this stand-in fails the test if one does.
vi.mock("@/lib/db", () => ({
  databaseConfigured: () => false,
  sql: () => { throw new Error("The database was reached before the owner check."); },
}));

import ListPage from "../app/manage/slide-builder/page";
import EditorPage from "../app/manage/slide-builder/[courseId]/page";
import * as courses from "../app/manage/slide-builder/api/courses/route";
import * as course from "../app/manage/slide-builder/api/courses/[courseId]/route";
import * as restore from "../app/manage/slide-builder/api/courses/[courseId]/restore/route";
import * as media from "../app/manage/slide-builder/api/media/route";
import * as mediaFile from "../app/manage/slide-builder/api/media/[file]/route";
import * as canvas from "../app/manage/slide-builder/api/canvas/route";
import * as preview from "../app/manage/slide-builder/api/courses/[courseId]/preview/route";
import * as versions from "../app/manage/slide-builder/api/courses/[courseId]/versions/route";
import * as download from "../app/manage/slide-builder/api/courses/[courseId]/versions/[number]/[kind]/route";
import * as shown from "../app/manage/slide-builder/api/courses/[courseId]/shown/route";
import * as learnCourse from "../app/learn/course/[slug]/route";
import * as learnMedia from "../app/learn/course/[slug]/media/[file]/route";
import PreviewPage from "../app/manage/slide-builder/[courseId]/preview/page";

const base = "http://test.local/manage/slide-builder";
const courseParams = { params: Promise.resolve({ courseId: "abcdefghij" }) };
const fileParams = { params: Promise.resolve({ file: `${"a".repeat(64)}.png` }) };
const versionParams = (kind: string) => ({ params: Promise.resolve({ courseId: "abcdefghij", number: "1", kind }) });
/** Where a request came from: the builder's own page, another site, or a browser that names neither (a link or a form). */
type From = "same" | "other" | "none";
const ORIGIN: Record<From, Record<string, string>> = {
  same: { Origin: "http://test.local", Host: "test.local" },
  other: { Origin: "https://elsewhere.example", Host: "test.local", "Sec-Fetch-Site": "cross-site" },
  none: { Host: "test.local" },
};
const json = (method: string, body: unknown, from: From = "same") => new Request(`${base}/api/courses`, { method, headers: { "Content-Type": "application/json", ...ORIGIN[from] }, body: JSON.stringify(body) });
const bare = (path: string, method: string, from: From = "same") => new Request(`${base}${path}`, { method, headers: ORIGIN[from] });
const get = (path: string) => new Request(`${base}${path}`);

/** Every route handler of the Slide builder, called as Next.js calls it. Those that change something take `from`. */
const handlers: [string, (from?: From) => Promise<Response>][] = [
  ["GET courses", () => courses.GET(get("/api/courses"))],
  ["POST courses", from => courses.POST(json("POST", { start: "new", title: "A course" }, from))],
  ["GET course", () => course.GET(get("/api/courses/abcdefghij"), courseParams)],
  ["PUT course", from => course.PUT(json("PUT", { file: "{}", revision: 1 }, from), courseParams)],
  ["DELETE course", from => course.DELETE(bare("/api/courses/abcdefghij", "DELETE", from), courseParams)],
  ["POST restore", from => restore.POST(bare("/api/courses/abcdefghij/restore", "POST", from), courseParams)],
  ["GET media", () => media.GET(get("/api/media"))],
  ["POST media", from => media.POST(json("POST", { site: "/images/dhs-logo.png" }, from))],
  ["GET media file", () => mediaFile.GET(get("/api/media/x"), fileParams)],
  ["GET canvas", () => canvas.GET(get("/api/canvas"))],
  ["GET preview", () => preview.GET(get("/api/courses/abcdefghij/preview?start=slideone01&view=reading"), courseParams)],
  ["GET versions", () => versions.GET(get("/api/courses/abcdefghij/versions"), courseParams)],
  ["POST versions", from => versions.POST(json("POST", { revision: 1 }, from), courseParams)],
  ["GET web copy", () => download.GET(get("/api/courses/abcdefghij/versions/1/web.zip"), versionParams("web.zip"))],
  ["GET TrainLink file", () => download.GET(get("/api/courses/abcdefghij/versions/1/scorm12.zip"), versionParams("scorm12.zip"))],
  ["PUT shown", from => shown.PUT(json("PUT", { version: 1 }, from), courseParams)],
  ["DELETE shown", from => shown.DELETE(bare("/api/courses/abcdefghij/shown", "DELETE", from), courseParams)],
];
const changing = handlers.filter(([name]) => !name.startsWith("GET "));
const pages: [string, () => Promise<unknown>][] = [
  ["course list", () => ListPage()],
  ["editor", () => EditorPage({ ...courseParams, searchParams: Promise.resolve({ slide: "slideone01" }) })],
  ["preview", () => PreviewPage({ ...courseParams, searchParams: Promise.resolve({ slide: "slideone01" }) })],
];

/** The Next.js signal a page throws: "NEXT_HTTP_ERROR_FALLBACK;404" for notFound(), "NEXT_REDIRECT;…" for redirect(). */
async function signal(render: () => Promise<unknown>): Promise<string> {
  try { await render(); } catch (error) { return String((error as { digest?: string }).digest ?? error); }
  return "rendered";
}

beforeEach(() => { owner.name = undefined; vi.stubEnv("NEXT_PUBLIC_PAC_UNIT", ""); });
afterEach(() => { vi.unstubAllEnvs(); });

describe("Slide builder on One DHS", () => {
  beforeEach(() => { vi.stubEnv("PAC_UNIT", "dhs"); });
  it.each(pages)("the %s page is not found, signed in or not", async (_name, render) => {
    expect(await signal(render)).toMatch(/^NEXT_HTTP_ERROR_FALLBACK;404/);
    owner.name = "owner";
    expect(await signal(render)).toMatch(/^NEXT_HTTP_ERROR_FALLBACK;404/);
  });
  it.each(handlers)("%s answers 404 with no body, signed in or not", async (_name, call) => {
    for (const name of [undefined, "owner"]) {
      owner.name = name;
      const response = await call();
      expect(response.status).toBe(404);
      expect(await response.text()).toBe("");
    }
  });
});

describe("Slide builder on One DSD, signed out", () => {
  beforeEach(() => { vi.stubEnv("PAC_UNIT", "dsd"); });
  it.each(pages)("the %s page sends the visitor to the owner sign-in", async (_name, render) => {
    expect(await signal(render)).toMatch(/^NEXT_REDIRECT;[a-z]+;\/manage\/login;/);
  });
  it.each(handlers)("%s answers 401 with no data", async (_name, call) => {
    const response = await call("other");
    expect(response.status).toBe(401);
    expect(await response.text()).toBe("");
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  });
});

describe("Slide builder on One DSD, signed in", () => {
  beforeEach(() => { vi.stubEnv("PAC_UNIT", "dsd"); owner.name = "owner"; });
  it.each(changing)("%s from another site answers 403 with no body, before anything is read", async (_name, call) => {
    for (const from of ["other", "none"] as const) {
      const response = await call(from);
      expect(response.status, from).toBe(403);
      expect(await response.text()).toBe("");
      expect(response.headers.get("cache-control")).toContain("no-store");
    }
  });
  it.each(changing)("%s from the builder's own page goes on past the checks", async (_name, call) => {
    // The stand-in database is not set up, so a request that passes every check gets the plain "not set up" answer
    // (choosing a file the site already serves needs no database, so that one answers with the file).
    const response = await call("same");
    expect([200, 503]).toContain(response.status);
  });
  it("accepts a same-site request that names no Origin when the browser says it is same-origin", async () => {
    const response = await course.DELETE(new Request(`${base}/api/courses/abcdefghij`, { method: "DELETE", headers: { "Sec-Fetch-Site": "same-origin" } }), courseParams);
    expect(response.status).toBe(503);
  });
  it("compares the Origin with the address the proxy forwarded", async () => {
    const through = (origin: string) => course.DELETE(new Request(`${base}/api/courses/abcdefghij`, { method: "DELETE", headers: { Origin: origin, Host: "internal:8080", "X-Forwarded-Host": "dsd.example.org" } }), courseParams);
    expect((await through("https://dsd.example.org")).status).toBe(503);
    expect((await through("http://internal:8080")).status).toBe(403);
  });
  it("says plainly when the course store is not set up, rather than failing", async () => {
    const response = await courses.GET(get("/api/courses"));
    expect(response.status).toBe(503);
    expect((await response.json()).problems[0]).toMatch(/\S/);
  });
  it("draws the canvas page for the editor, kept out of search and caches", async () => {
    const response = await canvas.GET(get("/api/canvas"));
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('<meta name="robots" content="noindex, nofollow">');
    expect(html).toContain("/slide-player/engine.js");
    expect(response.headers.get("cache-control")).toContain("no-store");
  });
});

describe("Slide builder pages", () => {
  const folder = join(__dirname, "../app/manage/slide-builder");
  it.each(["page.tsx", "[courseId]/page.tsx", "[courseId]/preview/page.tsx"])("%s is kept out of search and checks its owner first", file => {
    const text = readFileSync(join(folder, file), "utf8");
    expect(text).toMatch(/robots:\s*\{\s*index:\s*false,\s*follow:\s*false\s*\}/);
    expect(text).toContain("await ownerPage()");
  });
  it("every route handler checks its owner before anything else", () => {
    const files = walk(join(folder, "api")).filter(file => file.endsWith("route.ts"));
    expect(files.length).toBe(10);
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      const exported = text.match(/export async function (GET|POST|PUT|DELETE)\b[^{]*\{[^\n]*\n\s*const stop = await ownerRequest\(request\);\n\s*if \(stop\) return stop;/g) ?? [];
      const all = text.match(/export async function (GET|POST|PUT|DELETE)\b/g) ?? [];
      expect(exported.length, relative(folder, file)).toBe(all.length);
    }
  });
});

describe("A course shown on One DSD (/learn/course/<slug>)", () => {
  const page = () => learnCourse.GET(new Request("http://test.local/learn/course/a-course"), { params: Promise.resolve({ slug: "a-course" }) });
  const file = () => learnMedia.GET(new Request("http://test.local/learn/course/a-course/media/mpicture01.webp"), { params: Promise.resolve({ slug: "a-course", file: "mpicture01.webp" }) });
  it("is not found on One DHS, before anything is read", async () => {
    vi.stubEnv("PAC_UNIT", "dhs");
    expect((await page()).status).toBe(404);
    expect((await file()).status).toBe(404);
  });
  it("is not found on One DSD when no course is shown there", async () => {
    vi.stubEnv("PAC_UNIT", "dsd");
    expect((await page()).status).toBe(404);
    expect((await file()).status).toBe(404);
  });
  it("needs no sign-in: it never asks who is there", () => {
    for (const path of ["app/learn/course/[slug]/route.ts", "app/learn/course/[slug]/media/[file]/route.ts"]) {
      const text = readFileSync(join(__dirname, "..", path), "utf8");
      expect(text).not.toMatch(/currentOwner|ownerRequest|ownerPage/);
      expect(text).toMatch(/unitId\(\) !== "dsd"/);
    }
  });
});

describe("No way in from the rest of the site", () => {
  const root = join(__dirname, "..");
  // The Slide builder's own files, and the proxy setting that lets uploads past the proxy's 10 MB limit.
  const own = /^(app\/manage\/slide-builder\/|components\/slide-builder\/|lib\/slides\/|scripts\/slides\/|tests\/slides-|docs\/SLIDE-BUILDER\.md$|proxy\.ts$)/;
  it("no page, menu, card, site map or search entry links to /manage/slide-builder", () => {
    const found: string[] = [];
    for (const top of ["app", "components", "lib", "content", "data", "public", "proxy.ts", "next.config.ts"]) {
      for (const file of walk(join(root, top))) {
        const name = relative(root, file).split("\\").join("/");
        if (own.test(name) || !/\.(tsx?|mjs|js|json|md|mdx|html|txt|xml|csv)$/.test(name)) continue;
        if (statSync(file).size > 20_000_000) continue;
        if (readFileSync(file, "utf8").includes("/manage/slide-builder")) found.push(name);
      }
    }
    expect(found).toEqual([]);
  });
  it("no page, menu, card, site map or search entry links to /learn/course/", () => {
    const found: string[] = [];
    const learn = /^app\/learn\/course\//;
    for (const top of ["app", "components", "lib", "content", "data", "public", "proxy.ts", "next.config.ts"]) {
      for (const file of walk(join(root, top))) {
        const name = relative(root, file).split("\\").join("/");
        if (own.test(name) || learn.test(name) || !/\.(tsx?|mjs|js|json|md|mdx|html|txt|xml|csv)$/.test(name)) continue;
        if (statSync(file).size > 20_000_000) continue;
        if (readFileSync(file, "utf8").includes("/learn/course/")) found.push(name);
      }
    }
    expect(found).toEqual([]);
  });
});

function walk(path: string): string[] {
  let stat;
  try { stat = statSync(path); } catch { return []; }
  if (stat.isFile()) return [path];
  return readdirSync(path).flatMap(entry => entry === "node_modules" || entry.startsWith(".") ? [] : walk(join(path, entry)));
}
