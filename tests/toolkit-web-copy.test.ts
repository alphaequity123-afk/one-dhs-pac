/**
 * The finished web copy of the course "DHS Equity Analysis Toolkit" (docs/EQUITY-ANALYSIS-TOOLKIT-WEB-COPY.md).
 * It is served as files from public/equity-analysis-toolkit on One DSD only, at its own address, and is listed nowhere.
 * These tests cover the address on both applications, the installer, and the installed copy itself: once installed, the
 * folder and the installer's list must agree file for file, so the approved copy cannot drift.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { crc32, deflateRawSync } from "node:zlib";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
// @ts-expect-error Next ships this matcher without types; it is the one Next applies to `source`.
import { match } from "next/dist/compiled/path-to-regexp";
import config from "../next.config";
import { proxy } from "../proxy";
import { suppliedByOriginal } from "../lib/dsd-zone";
import { carriesOwnerName } from "../lib/owner-name";
import { siteMapGroups } from "../lib/site-map";
import { NAMED_AFTER_CONTENTS, STATIC_CACHE_RULES } from "../lib/static-cache";
import { TOOLKIT_WEB_COPY, inToolkitWebCopy } from "../lib/unit-redirects";
import { WEB_COPY_FOLDER, WEB_COPY_LIST, install, listOf, readFolder, summary, type WebCopyList } from "../scripts/courses/install-web-copy";

type Rule = { source: string; destination: string; permanent?: boolean };
const matcher = match as (source: string, options?: object) => (path: string) => false | { params: Record<string, string | string[]> };
const matches = (source: string, path: string) => Boolean(matcher(source, { decode: decodeURIComponent })(path));

afterEach(() => vi.unstubAllEnvs());

/** Addresses that only begin with the same words, or hold them further in. They are not the course's. */
const OTHER_ADDRESSES = ["/equity-analysis-toolkit-notes", "/equity-analysis", "/equity-analysis/style.css", "/learn/equity-analysis-toolkit", "/r/dhs-equity-analysis-toolkit"];

/** The course's page and a file of each kind it loads. */
const FILES = ["/index.html", "/runtime-data.js", "/dhs/course.css", "/lib/rise/069d6516.js", "/lib/sandbox/sandbox.html", "/lib/fonts/1a2b3c4d.woff", "/assets/lesson-01.mp3", "/assets/Equity-Analysis-Planning-.docx"].map(file => TOOLKIT_WEB_COPY + file);

async function redirectFor(unit: "dsd" | "dhs", path: string): Promise<Rule | undefined> {
  vi.stubEnv("PAC_UNIT", unit);
  return ((await config.redirects!()) as Rule[]).find(rule => matches(rule.source, path));
}

describe("the course's address on One DSD", () => {
  it("opens the course's page from the short address, with a redirect a browser does not remember", async () => {
    expect(TOOLKIT_WEB_COPY).toBe("/equity-analysis-toolkit");
    expect(await redirectFor("dsd", TOOLKIT_WEB_COPY)).toEqual({ source: TOOLKIT_WEB_COPY, destination: `${TOOLKIT_WEB_COPY}/index.html`, permanent: false });
  });

  it("serves the page and every file under it as they are, with no second redirect", async () => {
    for (const path of FILES) expect(await redirectFor("dsd", path), path).toBeUndefined();
  });

  it("lets the page and the frame it opens through the front door, with a security policy that only reports", async () => {
    vi.stubEnv("PAC_UNIT", "dsd");
    for (const path of FILES) {
      const response = await proxy(new NextRequest(`https://site.example${path}`, { headers: { accept: "text/html" } }));
      expect(response.headers.get("location"), path).toBeNull();
      expect(response.headers.get("x-middleware-rewrite"), path).toBeNull();
      // Report-only, so it cannot stop the course's scripts or the frame the course opens on this site.
      expect(response.headers.get("Content-Security-Policy-Report-Only"), path).toContain("frame-src 'self'");
      expect(response.headers.get("Content-Security-Policy"), path).toBeNull();
    }
  });
});

describe("the course's address on One DHS", () => {
  it("opens One DHS's own toolkit page for the address and for every file under it", async () => {
    for (const path of [TOOLKIT_WEB_COPY, ...FILES]) {
      const rule = await redirectFor("dhs", path);
      expect(rule?.destination, path).toBe("/learn/equity-toolkit");
      expect(rule?.permanent, path).toBe(false);
    }
    // The toolkit page is this application's own, and is not sent anywhere else.
    expect(existsSync("app/learn/equity-toolkit/page.tsx") || existsSync("app/learn/equity-toolkit/route.ts")).toBe(true);
    expect(await redirectFor("dhs", "/learn/equity-toolkit")).toBeUndefined();
  });

  it("does not catch addresses that only begin with the same words", async () => {
    for (const path of OTHER_ADDRESSES) expect(await redirectFor("dhs", path), path).toBeUndefined();
  });

  // A redirect reads an address as it is written. The file server also reads these spellings, so the front door
  // (proxy.ts) sends them to the toolkit page too. Found with a real One DHS build on 2026-12-22.
  const SPELLED = ["/equity%2Danalysis%2Dtoolkit/index.html", "/%65quity-analysis-toolkit/runtime-data.js", "/equity-analysis-toolkit%2Findex.html", "/Equity-Analysis-Toolkit%2Flib%2Frise%2F069d6516.js",
    "/%2Fequity-analysis-toolkit/index.html", "/.%2Fequity-analysis-toolkit/assets/lesson-01.mp3", "/learn%2F..%2Fequity-analysis-toolkit/index.html", "/equity-analysis-toolkit%5Cindex.html"];

  it("opens the toolkit page for the address written with percent signs as well", async () => {
    for (const path of [...SPELLED, TOOLKIT_WEB_COPY, ...FILES]) expect(inToolkitWebCopy(path), path).toBe(true);
    for (const path of [...OTHER_ADDRESSES, "/", "/learn/equity-toolkit", "/equity-analysis-toolkit/../learn", "/%2565quity-analysis-toolkit/index.html", "/%E0%A4%A"]) expect(inToolkitWebCopy(path), path).toBe(false);
    vi.stubEnv("PAC_UNIT", "dhs");
    for (const path of SPELLED) {
      expect(await redirectFor("dhs", path), `${path} is not caught by a redirect`).toBeUndefined();
      const response = await proxy(new NextRequest(`https://site.example${path}`, { headers: { accept: "text/html" } }));
      expect(response.status, path).toBe(307);
      expect(response.headers.get("location"), path).toBe("https://site.example/learn/equity-toolkit");
    }
    for (const path of [...OTHER_ADDRESSES, "/learn/equity-toolkit"]) expect((await proxy(new NextRequest(`https://site.example${path}`))).headers.get("location"), path).toBeNull();
  });

  it("leaves those spellings alone on One DSD, where the course is served", async () => {
    vi.stubEnv("PAC_UNIT", "dsd");
    for (const path of SPELLED) expect((await proxy(new NextRequest(`https://site.example${path}`))).headers.get("location"), path).toBeNull();
  });
});

describe.each(["dsd", "dhs"] as const)("nothing else claims the course's address on %s", unit => {
  it("has no page or route of its own, no rewrite and no place in the original application's list", async () => {
    vi.stubEnv("PAC_UNIT", unit);
    vi.stubEnv("DHS_DSD_ZONE_ORIGIN", "https://original.example");
    expect(existsSync(`app${TOOLKIT_WEB_COPY}`)).toBe(false);
    const rewrites = (await config.rewrites!()) as { beforeFiles: Rule[]; afterFiles: Rule[]; fallback: Rule[] };
    expect(rewrites.fallback.length).toBeGreaterThan(10);
    for (const path of [TOOLKIT_WEB_COPY, ...FILES]) {
      for (const rule of [...rewrites.beforeFiles, ...rewrites.afterFiles, ...rewrites.fallback]) expect(matches(rule.source, path), `${rule.source} matches ${path}`).toBe(false);
      expect(suppliedByOriginal(path), path).toBe(false);
    }
  });

  it("is sent with the site's protections: not indexed, and not framed by another site", async () => {
    vi.stubEnv("PAC_UNIT", unit);
    const everywhere = (await config.headers!()).filter(rule => FILES.every(path => matches(rule.source, path)));
    const sent = Object.fromEntries(everywhere.flatMap(rule => rule.headers).map(header => [header.key, header.value]));
    expect(sent["X-Robots-Tag"]).toContain("noindex");
    // Other sites may not frame the course. The course may frame its own lib/sandbox/sandbox.html, which is on this site.
    expect(sent["X-Frame-Options"]).toBe("SAMEORIGIN");
    expect(sent["X-Content-Type-Options"]).toBe("nosniff");
    // No rule that fits every file sets what a browser keeps, and none sets a policy that could stop a script.
    expect(sent["Cache-Control"]).toBeUndefined();
    expect(sent["Content-Security-Policy"]).toBeUndefined();
  });
});

describe("the course is in no menu, site map, page or library record", () => {
  const TEXT = /\.(?:tsx?|mjs|js|json|jsonl|md|html|css|txt|csv)$/;
  function files(dir: string): string[] {
    return readdirSync(dir).flatMap(name => {
      const path = `${dir}/${name}`;
      if (path === WEB_COPY_FOLDER || name === "node_modules") return [];
      return statSync(path).isDirectory() ? files(path) : TEXT.test(name) ? [path] : [];
    });
  }

  it.each(["dsd", "dhs"] as const)("is not in the %s site map", unit => {
    expect(siteMapGroups(unit).flatMap(group => group.links).filter(([, href]) => href.includes("equity-analysis-toolkit"))).toEqual([]);
  });

  it("is named as an address only by the redirect rules", () => {
    // A quoted site address, as a link, a menu entry or a library record would write it.
    const address = new RegExp(`["'\`(]${TOOLKIT_WEB_COPY}(?![\\w-])`);
    const naming = ["app", "components", "lib", "browser", "data", "public"].flatMap(files)
      .filter(path => path !== WEB_COPY_LIST && (address.test(readFileSync(path, "utf8")) || (!path.startsWith("lib/unit-redirects") && readFileSync(path, "utf8").includes("TOOLKIT_WEB_COPY"))));
    expect(naming).toEqual(["lib/unit-redirects.ts"]);
  });
});

/** A small zip writer for these tests: any entry name, stored or deflated, and a Unix file kind when one is given. */
function zipOf(entries: Array<{ name: string; data?: string; mode?: number; deflate?: boolean }>): Buffer {
  const parts: Buffer[] = [], index: Buffer[] = [];
  let offset = 0;
  for (const { name, data = "", mode = 0, deflate = false } of entries) {
    const plain = Buffer.from(data), body = deflate ? deflateRawSync(plain) : plain, path = Buffer.from(name), fields = Buffer.alloc(26);
    fields.writeUInt16LE(20, 0);
    fields.writeUInt16LE(deflate ? 8 : 0, 4);
    fields.writeUInt32LE(crc32(plain), 10);
    fields.writeUInt32LE(body.length, 14);
    fields.writeUInt32LE(plain.length, 18);
    fields.writeUInt16LE(path.length, 22);
    const rest = Buffer.alloc(14);
    rest.writeUInt32LE((mode << 16) >>> 0, 6);
    rest.writeUInt32LE(offset, 10);
    parts.push(Buffer.from("PK\x03\x04", "latin1"), fields, path, body);
    index.push(Buffer.from([0x50, 0x4b, 1, 2, 20, mode ? 3 : 0]), fields, rest, path);
    offset += 30 + path.length + body.length;
  }
  const directory = Buffer.concat(index), close = Buffer.alloc(22);
  close.write("PK\x05\x06", 0, "latin1");
  close.writeUInt16LE(entries.length, 8);
  close.writeUInt16LE(entries.length, 10);
  close.writeUInt32LE(directory.length, 12);
  close.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, directory, close]);
}

const PAGE = '<!doctype html><html lang="en"><head><script src="lib/dist/25ae1839.js"></script><link rel="stylesheet" href="dhs/course.css"></head><body><img src="dhs/logo.webp" srcset="dhs/logo.webp 1x, dhs/logo-2x.webp 2x" alt="Minnesota Department of Human Services"><div id="app"></div><script src="lib/rise/edbbb53e.js"></script></body></html>';
const COPY: Record<string, string> = {
  "index.html": PAGE, "runtime-data.js": "window.courseData = {};\r\n", "lib/dist/25ae1839.js": "one();", "lib/rise/edbbb53e.js": "two();", "lib/sandbox/sandbox.html": "<p>frame</p>",
  "assets/lesson-01.mp3": "sound", "assets/Equity-Analysis-Planning-.docx": "sheet", "dhs/course.css": "body{}", "dhs/logo.webp": "logo", "dhs/logo-2x.webp": "logo twice the size",
};
const entries = (files: Record<string, string>) => Object.entries(files).map(([name, data], i) => ({ name: `content/${name}`, data, deflate: i % 2 === 0 }));

describe("the installer", () => {
  const scratch = mkdtempSync(join(tmpdir(), "web-copy-"));
  afterAll(() => rmSync(scratch, { recursive: true, force: true }));
  let made = 0;
  /** A new, empty stand-in for the application's folder, and a place for the copy being installed. */
  const fresh = () => { const base = join(scratch, `base-${++made}`); mkdirSync(join(base, "public"), { recursive: true }); return base; };
  const zipFile = (zip: Buffer) => { const path = join(scratch, `copy-${++made}.zip`); writeFileSync(path, zip); return path; };
  const folderOf = (files: Record<string, string>, inside = "") => {
    const folder = join(scratch, `folder-${++made}`);
    for (const [name, data] of Object.entries(files)) { mkdirSync(dirname(join(folder, inside, name)), { recursive: true }); writeFileSync(join(folder, inside, name), data); }
    return folder;
  };
  const installed = (base: string) => existsSync(join(base, WEB_COPY_FOLDER)) ? readFolder(join(base, WEB_COPY_FOLDER)).map(file => `${file.path}=${file.data}`).sort() : [];
  const list = (base: string) => existsSync(join(base, WEB_COPY_LIST)) ? readFileSync(join(base, WEB_COPY_LIST), "utf8") : "";

  it("installs the zip's content/ folder byte for byte and lists every file, sorted, with its size, fingerprint and the totals", () => {
    const base = fresh();
    const result = install(zipFile(zipOf(entries(COPY))), base);
    expect(installed(base)).toEqual(Object.entries(COPY).map(([name, data]) => `${name}=${data}`).sort());
    const written = JSON.parse(list(base)) as WebCopyList;
    expect(written).toEqual(result.list);
    expect(written.files.map(file => file.path)).toEqual(Object.keys(COPY).sort());
    expect(written.totals).toEqual({ files: 10, bytes: Object.values(COPY).reduce((sum, data) => sum + data.length, 0) });
    // The line ending inside a file is kept as it arrived.
    expect(written.files.find(file => file.path === "runtime-data.js")).toEqual({ path: "runtime-data.js", size: COPY["runtime-data.js"].length, sha256: createHash("sha256").update(COPY["runtime-data.js"]).digest("hex") });
    expect(written.files.every(file => /^[0-9a-f]{64}$/.test(file.sha256))).toBe(true);
    expect(summary("copy.zip", result)).toContain("10 files");
    expect(existsSync(join(base, "output/equity-analysis-toolkit-incoming"))).toBe(false);
  });

  it("gives the same list from a folder that holds content/ and from a folder of the files themselves", () => {
    const fromZip = fresh(), holdsContent = fresh(), filesThemselves = fresh();
    install(zipFile(zipOf(entries(COPY))), fromZip);
    install(folderOf(COPY, "content"), holdsContent);
    install(folderOf(COPY), filesThemselves);
    expect(list(holdsContent)).toBe(list(fromZip));
    expect(list(filesThemselves)).toBe(list(fromZip));
  });

  it("replaces the folder completely, so no file of an earlier export stays", () => {
    const base = fresh();
    install(zipFile(zipOf(entries({ ...COPY, "lib/rise/0a1b2c3d.js": "from the earlier export" }))), base);
    writeFileSync(join(base, WEB_COPY_FOLDER, "assets/left-behind.jpg"), "stray");
    const result = install(zipFile(zipOf(entries(COPY))), base);
    expect(installed(base).filter(file => /0a1b2c3d|left-behind/.test(file))).toEqual([]);
    expect(summary("copy.zip", result)).toContain("0 added, 1 removed, 0 changed, 10 the same");
  });

  const without = (name: string) => Object.fromEntries(Object.entries(COPY).filter(([path]) => !path.startsWith(name)));
  const REFUSED: Array<[string, () => string, RegExp]> = [
    ["an entry that climbs out of the folder", () => zipFile(zipOf([...entries(COPY), { name: "content/../outside.js", data: "x" }])), /not a plain path/],
    ["an entry that starts at the top of the disk", () => zipFile(zipOf([...entries(COPY), { name: "/etc/outside.js", data: "x" }])), /not a plain path/],
    ["an entry with a drive letter", () => zipFile(zipOf([...entries(COPY), { name: "C:/outside.js", data: "x" }])), /not a plain path/],
    ["an entry with a backslash", () => zipFile(zipOf([...entries(COPY), { name: "content\\assets\\outside.js", data: "x" }])), /not a plain path/],
    ["a link in the zip", () => zipFile(zipOf([...entries(COPY), { name: "content/assets/photo.jpg", data: "/etc/passwd", mode: 0o120777 }])), /is a link/],
    ["a program", () => zipFile(zipOf(entries({ ...COPY, "assets/setup.exe": "x" }))), /\.exe files are not among the kinds/],
    ["a picture that can carry a script", () => zipFile(zipOf(entries({ ...COPY, "assets/drawing.svg": "<svg/>" }))), /\.svg files are not among the kinds/],
    ["a file without an ending", () => zipFile(zipOf(entries({ ...COPY, "assets/notes": "x" }))), /a file without an ending/],
    ["something beside content/", () => zipFile(zipOf([...entries(COPY), { name: "imsmanifest.xml", data: "<manifest/>" }])), /Beside content\/ the zip also holds imsmanifest\.xml/],
    ["the package for a learning system instead of the Web download", () => zipFile(zipOf([{ name: "imsmanifest.xml", data: "<manifest/>" }, ...Object.entries(COPY).map(([name, data]) => ({ name: `scormcontent/${name}`, data }))])), /package for a learning system\. Give the Web download instead/],
    ["no index.html", () => zipFile(zipOf(entries(without("index.html")))), /index\.html is missing/],
    ["a page that is not the course's", () => zipFile(zipOf(entries({ ...COPY, "index.html": "<html><body><p>Hello</p></body></html>" }))), /no <div id="app">/],
    ["no runtime-data.js", () => zipFile(zipOf(entries(without("runtime-data.js")))), /runtime-data\.js is missing/],
    ["no assets/", () => zipFile(zipOf(entries(without("assets/")))), /assets\/ folder is missing/],
    ["no dhs/ (not through the finishing step)", () => zipFile(zipOf(entries({ ...without("dhs/"), "index.html": '<div id="app"></div>' }))), /dhs\/ folder is missing or empty: this copy has not been through the finishing step/],
    ["a page that loads a file by an address outside the folder", () => zipFile(zipOf(entries({ ...COPY, "index.html": PAGE.replace('src="lib/dist/', 'src="/lib/dist/') }))), /loads \/lib\/dist\/25ae1839\.js, which is not a relative address/],
    ["a page that loads a file from another site", () => zipFile(zipOf(entries({ ...COPY, "index.html": PAGE.replace('src="lib/rise/', 'src="https://example.org/lib/rise/') }))), /which is not a relative address/],
    ["a page that loads a file the copy does not hold", () => zipFile(zipOf(entries(without("dhs/logo-2x.webp")))), /loads dhs\/logo-2x\.webp, which is not in the copy/],
    ["a zip cut short", () => zipFile(zipOf(entries(COPY)).subarray(0, 300)), /not a zip file, or it was cut short/],
    ["a folder with no course in it", () => folderOf({ "notes/readme.html": "x" }), /has no index\.html/],
  ];

  it.each(REFUSED)("refuses %s, and changes nothing", (_what, source, message) => {
    const base = fresh();
    install(zipFile(zipOf(entries(COPY))), base);
    const before = [installed(base), list(base)];
    expect(() => install(source(), base)).toThrow(message);
    expect([installed(base), list(base)]).toEqual(before);
    // The same copy is refused when nothing was installed before, and leaves nothing behind.
    const empty = fresh();
    expect(() => install(source(), empty)).toThrow(message);
    expect(readdirSync(join(empty, "public"))).toEqual([]);
    expect(existsSync(join(empty, WEB_COPY_LIST))).toBe(false);
  });

  it("refuses a zip whose bytes do not match what it records", () => {
    const zip = zipOf(Object.entries(COPY).map(([name, data]) => ({ name: `content/${name}`, data })));
    zip[zip.indexOf("one();")] ^= 1;
    expect(() => install(zipFile(zip), fresh())).toThrow(/did not unpack to the bytes the zip records/);
  });

  it("refuses a link in a folder instead of following it", () => {
    const folder = folderOf(COPY);
    const outside = join(scratch, "outside.jpg");
    writeFileSync(outside, "not part of the course");
    symlinkSync(outside, join(folder, "assets/photo.jpg"));
    const base = fresh();
    expect(() => install(folder, base)).toThrow(/"assets\/photo\.jpg" is a link/);
    expect(readdirSync(join(base, "public"))).toEqual([]);
  });

  it("refuses the installed folder as its own source, so a changed copy cannot be listed as the approved one", () => {
    const base = fresh();
    install(zipFile(zipOf(entries(COPY))), base);
    writeFileSync(join(base, WEB_COPY_FOLDER, "runtime-data.js"), "changed after approval");
    const before = list(base);
    expect(() => install(join(base, WEB_COPY_FOLDER), base)).toThrow(/is the installed copy itself/);
    expect(list(base)).toBe(before);
  });

  it("stops, and changes nothing, when the list of the copy being replaced cannot be read", () => {
    const base = fresh();
    install(zipFile(zipOf(entries(COPY))), base);
    writeFileSync(join(base, WEB_COPY_LIST), "{ not a list");
    const before = installed(base);
    expect(() => install(zipFile(zipOf(entries(COPY))), base)).toThrow(/cannot be read/);
    expect(installed(base)).toEqual(before);
  });

  it("stops when a file named after its contents changed under the same name, because browsers keep those for a year", () => {
    const base = fresh();
    install(zipFile(zipOf(entries(COPY))), base);
    const before = [installed(base), list(base)];
    expect(() => install(zipFile(zipOf(entries({ ...COPY, "lib/rise/edbbb53e.js": "two(); three();" }))), base)).toThrow(/lib\/rise\/edbbb53e\.js changed but kept its name/);
    expect([installed(base), list(base)]).toEqual(before);
    // A file that keeps its name by design may change: it is checked every time it is opened.
    install(zipFile(zipOf(entries({ ...COPY, "runtime-data.js": "window.courseData = { corrected: true };", "lib/sandbox/sandbox.html": "<p>new frame</p>" }))), base);
    expect(installed(base)).toContain("lib/sandbox/sandbox.html=<p>new frame</p>");
  });
});

/**
 * The installed copy. Until the finished zip has been installed there is neither a folder nor a list, and this is
 * skipped: the release gate (.github/workflows/release-gate.yml) runs every test, and a failing test would block every
 * other change to the release branch while the course is still on its way. It is skipped in that one state only. A
 * folder without a list, a list without a folder, or any difference between them fails.
 */
describe("the installed web copy", () => {
  const folder = existsSync(WEB_COPY_FOLDER), listed = existsSync(WEB_COPY_LIST);
  const FIX = "Run the installer: node scripts/courses/install-web-copy.ts <the finished web zip>";
  const title = folder || listed ? "is exactly what the installer listed: no missing, extra or changed file" : `is not installed yet (no ${WEB_COPY_FOLDER}, no ${WEB_COPY_LIST}). ${FIX}`;

  it.skipIf(!folder && !listed)(title, () => {
    expect(folder, `${WEB_COPY_LIST} is here but ${WEB_COPY_FOLDER} is missing. ${FIX}`).toBe(true);
    expect(listed, `${WEB_COPY_FOLDER} is here but ${WEB_COPY_LIST} is missing. ${FIX}`).toBe(true);
    const recorded = JSON.parse(readFileSync(WEB_COPY_LIST, "utf8")) as WebCopyList;
    const served = listOf(readFolder(WEB_COPY_FOLDER));
    const was = new Map(recorded.files.map(file => [file.path, file.sha256])), now = new Map(served.files.map(file => [file.path, file.sha256]));
    const difference = {
      missing: recorded.files.filter(file => !now.has(file.path)).map(file => file.path),
      extra: served.files.filter(file => !was.has(file.path)).map(file => file.path),
      changed: served.files.filter(file => was.has(file.path) && was.get(file.path) !== file.sha256).map(file => file.path),
    };
    expect(difference, `${WEB_COPY_FOLDER} is not the copy that was installed. ${FIX}`).toEqual({ missing: [], extra: [], changed: [] });
    expect(recorded, `${WEB_COPY_LIST} was edited by hand. ${FIX}`).toEqual(served);
  });

  it.skipIf(!folder || !listed)("has a cache rule that fits each file: one at most, a year only for names made from contents, none for files that keep their names", () => {
    const { pathToRegexp } = require("next/dist/compiled/path-to-regexp") as { pathToRegexp: (source: string) => RegExp };
    const rulesFor = (path: string) => STATIC_CACHE_RULES.filter(rule => pathToRegexp(rule.source).test(`${TOOLKIT_WEB_COPY}/${path}`)).map(rule => rule.value);
    const files = (JSON.parse(readFileSync(WEB_COPY_LIST, "utf8")) as WebCopyList).files.map(file => file.path);
    for (const path of files) {
      expect(rulesFor(path).length, path).toBeLessThanOrEqual(1);
      if (rulesFor(path)[0] === NAMED_AFTER_CONTENTS) expect(path, path).toMatch(/^lib\/(?:[^/]+\/)*[0-9a-f]{8,}\.[a-z0-9]+$/);
      if (/^(?:assets|dhs)\/.*\.(?:mp3|jpe?g|png|webp|woff2?)$/.test(path)) expect(rulesFor(path), `${path} has no rule, so it is fetched again on every visit`).toHaveLength(1);
    }
    for (const path of ["index.html", "runtime-data.js", "dhs/course.css"]) {
      expect(files, path).toContain(path);
      expect(rulesFor(path), path).toEqual([]);
    }
  });

  // The application-wide search for the owner's name (tests/no-owner-name.test.ts) reads the copy's page, header and
  // downloads, and the course's words. It leaves out the authoring tool's scripts under lib/, so they are searched here.
  it.skipIf(!folder)("does not carry the program owner's name in any script, and its course text can still be unpacked and searched", () => {
    const text = (path: string) => readFileSync(`${WEB_COPY_FOLDER}/${path}`, "utf8");
    expect(readFolder(WEB_COPY_FOLDER).map(file => file.path).filter(path => /\.(?:html|js|css)$/.test(path) && carriesOwnerName(text(path)))).toEqual([]);
    // The course's words are one long base64 string in runtime-data.js, which is how both searches read them.
    const packed = /[A-Za-z0-9+/]{2000,}={0,2}/.exec(text("runtime-data.js"))?.[0] ?? "";
    const words = Buffer.from(packed, "base64").toString("utf8");
    expect(words, "runtime-data.js no longer holds the course text as one base64 string, so the searches for the owner's name cannot read the course's words. Change them to read the new form.").toContain('"course"');
    expect(carriesOwnerName(words)).toBe(false);
  });
});
