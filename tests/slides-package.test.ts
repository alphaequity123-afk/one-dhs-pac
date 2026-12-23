/**
 * The slide course's two packages, made by the course engine's packager (scripts/courses/package/slides.ts): the
 * command line writes both zips, the same course gives the same bytes, the manifest's identifier never changes, and no
 * author note reaches a package. The SCORM runtime, the completion rule and keyboard walks are checked in a browser by
 * scripts/slides/check-packages.mjs.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import { bucketConfig } from "../lib/media/bucket";
import { buildPackage } from "../lib/slides/server/packages";
import { apply, allSlides } from "../lib/slides/draft";
import { readCourseMedia, readMediaFile } from "../lib/slides/media-files";
import type { SlideCourse } from "../lib/slides/schema";
import { exportSlides, isSlideSource, readArguments, readSlideSource, slideCoursePackages } from "../scripts/courses/export";
import { SCORM_DEFINITIONS } from "../scripts/courses/package/manifest";
import { packageNames, SLIDE_KIT } from "../scripts/courses/package/slides";
import { NODE_ZIP } from "../scripts/courses/export";
import { zip } from "../scripts/courses/package/zip";
import { readSlideFile } from "../scripts/slides/page";

vi.mock("server-only", () => ({}));

const FIXTURE = "tests/fixtures/slides/example.slides.json";
const FILES = join(process.cwd(), "tests/fixtures/slides/files");
const example = readSlideFile(FIXTURE);
const work = mkdtempSync(join(tmpdir(), "slide-package-"));
afterAll(() => rmSync(work, { recursive: true, force: true }));

const text = (data: Uint8Array) => Buffer.from(data).toString("utf8");
const change = (course: SlideCourse, ...changes: Parameters<typeof apply>[1][]) => changes.reduce((current, next) => {
  const applied = apply(current, next);
  if (!applied.ok) throw new Error(applied.problem);
  return applied.course;
}, course);

describe("the slide packages", async () => {
  const made = await slideCoursePackages(example, { media: [FILES] });

  it("hold the page, the course, the player, every file and, for TrainLink, the manifest at the root", () => {
    expect(made.web[0].name).toBe("index.html");
    expect(made.scorm[0].name).toBe("imsmanifest.xml");
    expect(made.scorm[1].name).toBe("index.html");
    const names = made.scorm.map(entry => entry.name);
    for (const name of [...Object.keys(SLIDE_KIT), "slide-player/course-data.js"]) expect(names, name).toContain(name);
    // A file learners take away has a name of its own (tests/slides-downloads.test.ts); any other is named by its id.
    const taken = new Set(example.course.downloads.map(entry => entry.media));
    for (const item of example.course.media.filter(entry => entry.src && !taken.has(entry.id))) expect(names).toContain(`media/${item.id}${/\.[a-z0-9]+$/.exec(item.src!)![0]}`);
    expect(names).toContain("downloads/Leadership-styles-guide.docx");
    // The web copy has no learning-system runtime and no definitions.
    expect(made.web.map(entry => entry.name).filter(name => /scorm|\.xsd$|imsmanifest/.test(name))).toEqual([]);
  });

  it("name the manifest after the course's permanent id, with no score", () => {
    const xml = text(made.scorm[0].data);
    expect(xml).toContain(`identifier="course-${example.course.id}"`);
    expect(xml).toContain('adlcp:scormtype="sco" href="index.html"');
    expect(xml).not.toContain("masteryscore");
    expect([...xml.matchAll(/<file href="([^"]+)"\/>/g)].map(m => m[1])).toEqual(made.scorm.slice(1).map(entry => entry.name));
  });

  it("keep the same identifier after slides are added and moved, and after the title changes", async () => {
    const first = allSlides(example.course)[0];
    const changed = change(example.course,
      { do: "add-slide", design: "title-and-text", after: first.id },
      { do: "move-slides", slides: [first.id], by: 1 },
      { do: "course-details", title: "A new title for the example" });
    expect(allSlides(changed).length).toBe(allSlides(example.course).length + 1);
    const again = await slideCoursePackages({ ...example, course: changed }, { media: [FILES] });
    expect(text(again.scorm[0].data)).toContain(`identifier="course-${example.course.id}"`);
    expect(text(again.scorm[0].data)).toContain("<title>A new title for the example</title>");
  });

  it("carry no author note and no 'say as' words in any file", () => {
    const notes = allSlides(example.course).map(slide => slide.authorNote).filter(Boolean) as string[];
    expect(notes.length).toBeGreaterThan(0);
    for (const entry of [...made.web, ...made.scorm]) {
      const words = text(entry.data);
      for (const note of notes) expect(words.includes(note), `${entry.name} holds "${note}"`).toBe(false);
      expect(words.includes("authorNote"), entry.name).toBe(false);
      expect(words.includes('"sayAs"'), entry.name).toBe(false);
    }
  });

  it("carry captions kept in a file as cues inside the course data, so they work from a folder", () => {
    const data = text(made.web.find(entry => entry.name === "slide-player/course-data.js")!.data);
    const course = JSON.parse(data.replace(/^window\.SLIDE_COURSE = /, "").replace(/;\n$/, ""));
    const captions = course.media.find((item: { id: string }) => item.id === "mcapsfile1");
    expect(captions.cues.length).toBeGreaterThan(0);
  });

  it("make byte-identical zips from the same course", () => {
    for (const entries of [made.web, made.scorm]) expect(zip(entries, NODE_ZIP)).toEqual(zip(entries, NODE_ZIP));
  });

  it("match the format's own definitions (xmllint)", () => {
    if (!existsSync("/usr/bin/xmllint")) return;
    const dir = join(work, "xml");
    mkdirSync(dir, { recursive: true });
    for (const { name, data } of made.scorm.filter(entry => /\.(xsd|xml)$/.test(entry.name))) writeFileSync(join(dir, name), data);
    expect(SCORM_DEFINITIONS.every(name => existsSync(join(dir, name)))).toBe(true);
    const run = (file: string) => execFileSync("xmllint", ["--nonet", "--noout", "--schema", "adlcp_rootv1p2.xsd", file], { cwd: dir, stdio: "pipe" });
    expect(() => run("imsmanifest.xml")).not.toThrow();
    writeFileSync(join(dir, "wrong.xml"), text(made.scorm[0].data).replace('scormtype="sco"', 'scormtype="page"'));
    expect(() => run("wrong.xml")).toThrow();
  });

  it("stop with the files that are not there", async () => {
    await expect(slideCoursePackages(example)).rejects.toThrow("/slides-example/narration.vtt");
  });
});

describe("exporting a slide course", () => {
  it("knows a slide course from a lesson course on the command line", () => {
    expect(isSlideSource("my.slides.json")).toBe(true);
    expect(isSlideSource("store:abcdefghij@2")).toBe(true);
    expect(isSlideSource("equity-analysis-toolkit")).toBe(false);
    expect(readArguments(["a.slides.json", "--media", "x", "--media", "y"]).media).toHaveLength(2);
    expect(() => readArguments(["a.slides.json", "--media"])).toThrow("Name a folder");
  });

  it("writes both zips, the same bytes each time", async () => {
    const out = join(work, "dist");
    const first = await exportSlides(FIXTURE, { out, media: [FILES] });
    expect(first.map(entry => entry.path)).toEqual([join(out, packageNames(example.course).web), join(out, packageNames(example.course).scorm)]);
    const hashes = first.map(entry => createHash("sha256").update(readFileSync(entry.path)).digest("hex"));
    await exportSlides(FIXTURE, { out, media: [FILES] });
    expect(first.map(entry => createHash("sha256").update(readFileSync(entry.path)).digest("hex"))).toEqual(hashes);
  });

  it("works from the command line, with the message alone when it cannot", () => {
    const out = spawnSync(process.execPath, ["scripts/courses/export.ts", "none.slides.json"], { encoding: "utf8" });
    expect(out.status).toBe(1);
    expect(out.stderr.trim()).toBe("There is no slide course file at none.slides.json.");
    const store = spawnSync(process.execPath, ["scripts/courses/export.ts", "store:nope"], { encoding: "utf8" });
    expect(store.stderr).toMatch(/store:<course id>@<version>/);
  });

  it("asks for the database to read a version from the course store", async () => {
    await expect(readSlideSource("store:abcdefghij@1", {} as NodeJS.ProcessEnv)).rejects.toThrow("Set DATABASE_URL");
  });
});

describe("where a course's files are read from", () => {
  const sha = (data: Uint8Array | string) => createHash("sha256").update(data).digest("hex");

  it("reads a folder first, then public/, and never outside them", async () => {
    const folder = join(work, "media");
    mkdirSync(join(folder, "images"), { recursive: true });
    writeFileSync(join(folder, "images", "own.png"), "own");
    const sources = { folders: [folder], publicFolder: join(process.cwd(), "public") };
    expect(text((await readMediaFile({ src: "/images/own.png" }, sources))!)).toBe("own");
    expect(await readMediaFile({ src: "/images/dhs-logo.png" }, sources)).toBeDefined();
    expect(await readMediaFile({ src: "/../package.json" }, sources)).toBeUndefined();
    expect(await readMediaFile({ src: "//example.com/a.png" }, sources)).toBeUndefined();
  });

  it("reads an upload from the bucket under platform/, only when its bytes match its name", async () => {
    const data = new TextEncoder().encode("an uploaded picture");
    const name = `${sha(data)}.png`;
    const bucket = bucketConfig({ MEDIA_BUCKET_ENDPOINT: "https://bucket.test", MEDIA_BUCKET_NAME: "media", MEDIA_BUCKET_ACCESS_KEY_ID: "a", MEDIA_BUCKET_SECRET_ACCESS_KEY: "b", MEDIA_BUCKET_URL_STYLE: "path" } as unknown as NodeJS.ProcessEnv);
    const asked: string[] = [];
    const send = (async (url: string) => {
      asked.push(new URL(url).pathname);
      return new Response(url.includes(name) ? data : "something else");
    }) as unknown as typeof fetch;
    const sources = { publicFolder: join(process.cwd(), "public"), bucket, send };
    expect(text((await readMediaFile({ src: `bucket:${name}` }, sources))!)).toBe("an uploaded picture");
    expect(asked).toEqual([`/media/platform/${name}`]);
    expect(await readMediaFile({ src: `bucket:${"0".repeat(64)}.png` }, sources)).toBeUndefined();
    const course = { media: [{ id: "a", kind: "picture", src: `bucket:${name}` }, { id: "b", kind: "picture", src: "/missing/file.png" }] } as unknown as SlideCourse;
    const found = await readCourseMedia(course, sources);
    expect([...found.media.keys()]).toEqual(["a"]);
    expect(found.missing).toEqual(["/missing/file.png"]);
  });
});


describe("Downloads from the Publish dialog", () => {
  it("give the same bytes as the command line for the same course", async () => {
    const { web, scorm } = await slideCoursePackages(example, { media: [FILES], env: {} as NodeJS.ProcessEnv });
    const sources = { folders: [FILES], publicFolder: join(process.cwd(), "public"), bucket: null };
    for (const [kind, entries] of [["web", web], ["scorm", scorm]] as const) {
      const built = await buildPackage(example, kind, sources);
      if (!built.ok) throw new Error(`missing: ${built.missing.join(", ")}`);
      expect(built.name).toBe(packageNames(example.course)[kind]);
      const hash = (data: Uint8Array) => createHash("sha256").update(data).digest("hex");
      expect(hash(built.data)).toBe(hash(zip([...entries], NODE_ZIP)));
    }
  });

  it("list the files that are missing instead of making a package", async () => {
    const built = await buildPackage(example, "web", { publicFolder: join(process.cwd(), "public"), bucket: null });
    expect(built.ok).toBe(false);
    if (!built.ok) expect(built.missing.length).toBeGreaterThan(0);
  });
});
