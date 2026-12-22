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

const base = "http://test.local/manage/slide-builder";
const courseParams = { params: Promise.resolve({ courseId: "abcdefghij" }) };
const fileParams = { params: Promise.resolve({ file: `${"a".repeat(64)}.png` }) };
const json = (method: string, body: unknown) => new Request(`${base}/api/courses`, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

/** Every route handler of the Slide builder, called as Next.js calls it. */
const handlers: [string, () => Promise<Response>][] = [
  ["GET courses", () => courses.GET()],
  ["POST courses", () => courses.POST(json("POST", { start: "new", title: "A course" }))],
  ["GET course", () => course.GET(new Request(`${base}/api/courses/abcdefghij`), courseParams)],
  ["PUT course", () => course.PUT(json("PUT", { file: "{}", revision: 1 }), courseParams)],
  ["DELETE course", () => course.DELETE(new Request(`${base}/api/courses/abcdefghij`, { method: "DELETE" }), courseParams)],
  ["POST restore", () => restore.POST(new Request(`${base}/api/courses/abcdefghij/restore`, { method: "POST" }), courseParams)],
  ["GET media", () => media.GET()],
  ["POST media", () => media.POST(json("POST", { site: "/images/dhs-logo.png" }))],
  ["GET media file", () => mediaFile.GET(new Request(`${base}/api/media/x`), fileParams)],
  ["GET canvas", () => canvas.GET()],
];
const pages: [string, () => Promise<unknown>][] = [
  ["course list", () => ListPage()],
  ["editor", () => EditorPage(courseParams)],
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
    const response = await call();
    expect(response.status).toBe(401);
    expect(await response.text()).toBe("");
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  });
});

describe("Slide builder on One DSD, signed in", () => {
  beforeEach(() => { vi.stubEnv("PAC_UNIT", "dsd"); owner.name = "owner"; });
  it("says plainly when the course store is not set up, rather than failing", async () => {
    const response = await courses.GET();
    expect(response.status).toBe(503);
    expect((await response.json()).problems[0]).toMatch(/\S/);
  });
  it("draws the canvas page for the editor, kept out of search and caches", async () => {
    const response = await canvas.GET();
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('<meta name="robots" content="noindex, nofollow">');
    expect(html).toContain("/slide-player/engine.js");
    expect(response.headers.get("cache-control")).toContain("no-store");
  });
});

describe("Slide builder pages", () => {
  const folder = join(__dirname, "../app/manage/slide-builder");
  it.each(["page.tsx", "[courseId]/page.tsx"])("%s is kept out of search and checks its owner first", file => {
    const text = readFileSync(join(folder, file), "utf8");
    expect(text).toMatch(/robots:\s*\{\s*index:\s*false,\s*follow:\s*false\s*\}/);
    expect(text).toContain("await ownerPage()");
  });
  it("every route handler checks its owner before anything else", () => {
    const files = walk(join(folder, "api")).filter(file => file.endsWith("route.ts"));
    expect(files.length).toBe(6);
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      const exported = text.match(/export async function (GET|POST|PUT|DELETE)\b[^{]*\{[^\n]*\n\s*const stop = await ownerRequest\(\);\n\s*if \(stop\) return stop;/g) ?? [];
      const all = text.match(/export async function (GET|POST|PUT|DELETE)\b/g) ?? [];
      expect(exported.length, relative(folder, file)).toBe(all.length);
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
});

function walk(path: string): string[] {
  let stat;
  try { stat = statSync(path); } catch { return []; }
  if (stat.isFile()) return [path];
  return readdirSync(path).flatMap(entry => entry === "node_modules" || entry.startsWith(".") ? [] : walk(join(path, entry)));
}
