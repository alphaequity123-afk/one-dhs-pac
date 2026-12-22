import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { crc32, inflateRawSync } from "node:zlib";
import { afterAll, describe, expect, it } from "vitest";
import { course } from "../lib/courses/schema";
import { courseFiles, coursePackages, exportCourse, NODE_ZIP, readCourse } from "../scripts/courses/export";
import { manifest } from "../scripts/courses/package/manifest";
import { zip } from "../scripts/courses/package/zip";

const TOOLKIT = "equity-analysis-toolkit";
const base = mkdtempSync(join(tmpdir(), "course-export-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

/** A second, much smaller course, to show the exporter knows nothing about the first. */
const recording = { title: "Welcome", src: "/other/hello.mp3", seconds: 5, transcript: ["Hello."] };
const small = {
  title: "Forms & \"plain\" words", summary: "A short course.", description: ["About forms."], outcomes: ["Write a clear form."],
  sources: [], sections: ["Start"],
  lessons: [{ id: "first", title: "First", minutes: 1, section: "Start", introduction: recording, blocks: [
    { kind: "image", photo: { base: "/other/desk", alt: "A desk.", width: 3840, height: 2560 } },
    { kind: "downloads", items: [{ title: "Sheet", type: "PDF", pages: 1, href: "/other/sheet.pdf" }] },
  ] }],
};
const put = (path: string, text: string) => { mkdirSync(dirname(join(base, path)), { recursive: true }); writeFileSync(join(base, path), text); };
const save = (id: string, value: unknown) => put(`data/courses/${id}.json`, typeof value === "string" ? value : JSON.stringify(value));
save("small", small);
for (const address of courseFiles(course.parse(small))) put(`public${address}`, address);

/** Reads a zip from its list of files, checking each checksum. */
function unzip(data: Buffer): Record<string, Buffer> {
  const files: Record<string, Buffer> = {};
  const end = data.length - 22;
  let at = data.readUInt32LE(end + 16);
  for (let i = data.readUInt16LE(end + 10); i > 0; i--) {
    const length = data.readUInt16LE(at + 28), name = data.toString("utf8", at + 46, at + 46 + length), offset = data.readUInt32LE(at + 42);
    const packed = data.subarray(offset + 30 + length, offset + 30 + length + data.readUInt32LE(at + 20));
    files[name] = data.readUInt16LE(at + 10) ? inflateRawSync(packed) : packed;
    expect(crc32(files[name]), name).toBe(data.readUInt32LE(at + 16));
    at += 46 + length;
  }
  return files;
}

describe("course exporter", () => {
  it("writes both packages for any course in the format", () => {
    const [web, scorm] = exportCourse("small", { base, out: join(base, "out") });
    expect([web.path, scorm.path]).toEqual([join(base, "out/small-web.zip"), join(base, "out/small-scorm12.zip")]);
    const webFiles = unzip(readFileSync(web.path)), scormFiles = unzip(readFileSync(scorm.path));
    for (const address of courseFiles(course.parse(small))) expect(webFiles[address.slice(1)]?.toString(), address).toBe(address);
    expect(Object.keys(webFiles).filter(name => /scorm|manifest|xsd/.test(name))).toEqual([]);
    expect(webFiles["index.html"].toString()).toContain("<title>Forms &amp; &quot;plain&quot; words</title>");
    expect(Object.values(webFiles).map(String).join("\n")).not.toContain("DHS Equity Analysis Toolkit");
    expect(scormFiles["imsmanifest.xml"].toString()).toContain("<title>Forms &amp; &quot;plain&quot; words</title>");
  });

  it("gives the same bytes every time", () => {
    expect(Buffer.from(zip(coursePackages("small", base).scorm, NODE_ZIP)).equals(Buffer.from(zip(coursePackages("small", base).scorm, NODE_ZIP)))).toBe(true);
  });

  it("holds every file the page and its styles load, all beside the page", () => {
    for (const entries of Object.values(coursePackages(TOOLKIT))) {
      const names = new Set(entries.map(entry => entry.name));
      const text = (name: string) => entries.find(entry => entry.name === name)!.data.toString("utf8");
      const html = text("index.html");
      const loaded = [...html.matchAll(/<(?:script|link|img)[^>]*? (?:src|href)="([^"]+)"/g)].map(m => m[1]).filter(address => !address.startsWith("data:"));
      expect(loaded.length).toBeGreaterThan(6);
      for (const address of loaded) expect(names, address).toContain(address);
      for (const css of [...names].filter(name => name.endsWith(".css"))) for (const [, address] of text(css).matchAll(/url\(["']?([^"')]+)/g)) expect(names).toContain(join(dirname(css), address));
      expect(html).not.toContain('type="module"');
      for (const name of names) expect(name).toMatch(/^[\w.-]+(\/[\w.-]+)*$/);
    }
  });

  it("carries the DHS header", () => {
    const html = coursePackages(TOOLKIT).web[0].data.toString("utf8");
    expect(html).toMatch(/<header class="dhs-header">.*alt="Minnesota Department of Human Services".*<strong>One DSD<\/strong> Disability Services Division/);
  });

  it("names no course in the exporter's own code", () => {
    for (const file of ["scripts/courses/export.ts", "scripts/courses/package/page.ts", "scripts/courses/package/manifest.ts", "scripts/courses/package/zip.ts", "public/course-copy/copy.css", "lib/courses/engine/packages.ts"]) expect(readFileSync(file, "utf8"), file).not.toMatch(/equity-analysis-toolkit|Equity Analysis/);
    for (const file of ["copy.ts", "scorm.ts"]) expect(readFileSync(`browser/course-copy/${file}`, "utf8"), file).not.toMatch(/equity/i);
  });

  it("explains what is wrong", () => {
    expect(() => readCourse("none", base)).toThrow('There is no course named "none". The courses are: small.');
    save("broken", "{");
    expect(() => readCourse("broken", base)).toThrow("data/courses/broken.json is not valid JSON");
    save("invalid", { ...small, lessons: [{ ...small.lessons[0], minutes: "ten" }] });
    expect(() => readCourse("invalid", base)).toThrow(/does not match the course format:[\s\S]*expected number, received string[\s\S]*lessons\[0\]\.minutes/);
    save("missing", { ...small, lessons: [{ ...small.lessons[0], introduction: { ...recording, src: "/other/none.mp3" } }] });
    expect(() => coursePackages("missing", base)).toThrow(/names a file that is not in public\/:\n {2}\/other\/none\.mp3/);
    save("long", { ...small, lessons: Array.from({ length: 80 }, (_, i) => ({ ...small.lessons[0], id: `lesson-${"x".repeat(50)}-${i}`, blocks: [{ kind: "continue" }] })) });
    expect(() => coursePackages("long", base)).toThrow(/a learning system can keep 3900/);
    save("Bad name", small);
    expect(() => readCourse("Bad name", base)).toThrow("small letters, numbers and hyphens");
  });

  it("stops with the message alone on the command line", () => {
    expect(() => execFileSync(process.execPath, ["scripts/courses/export.ts", "none"], { stdio: "pipe" })).toThrow(/There is no course named "none"/);
  });
});

describe("SCORM 1.2 manifest", () => {
  const entries = coursePackages(TOOLKIT).scorm;
  const xml = entries[0].data.toString("utf8");

  it("is first in the zip, at its root, and lists every other file once", () => {
    expect(entries[0].name).toBe("imsmanifest.xml");
    expect([...xml.matchAll(/<file href="([^"]+)"\/>/g)].map(m => m[1])).toEqual(entries.slice(1).map(entry => entry.name));
  });

  it("opens one course at index.html and asks for no score", () => {
    expect(xml).toContain("<schemaversion>1.2</schemaversion>");
    expect(xml).toContain('adlcp:scormtype="sco" href="index.html"');
    expect(xml.match(/<item /g)).toHaveLength(1);
    expect(xml).toContain('identifierref="resource"');
    expect(xml).not.toContain("masteryscore");
  });

  it("matches the format's own definition", () => {
    // xmllint is not on every machine; the checks above cover the same points without it.
    if (!existsSync("/usr/bin/xmllint")) return;
    const dir = join(base, "xml");
    mkdirSync(dir);
    for (const { name, data } of entries.filter(entry => /\.(xsd|xml)$/.test(entry.name))) writeFileSync(join(dir, name), data);
    const run = (file: string) => execFileSync("xmllint", ["--nonet", "--noout", "--schema", "adlcp_rootv1p2.xsd", file], { cwd: dir, stdio: "pipe" });
    expect(() => run("imsmanifest.xml")).not.toThrow();
    writeFileSync(join(dir, "wrong.xml"), xml.replace('scormtype="sco"', 'scormtype="page"'));
    expect(() => run("wrong.xml")).toThrow();
  });

  it("keeps a long title within the format", () => {
    expect(manifest({ id: "a", title: "&".repeat(300), files: [] }).match(/<title>(.*)<\/title>/)![1]).toBe("&amp;".repeat(200));
  });
});

describe("zip writer", () => {
  it("refuses names that are not safe on every system", () => {
    for (const name of ["a\\b", "/a", "../a", "a//b", "a b"]) expect(() => zip([{ name, data: Buffer.from("") }], NODE_ZIP), name).toThrow("not a safe file name");
    expect(() => zip([{ name: "a", data: Buffer.from("") }, { name: "A", data: Buffer.from("") }], NODE_ZIP)).toThrow("Two files");
  });
});
