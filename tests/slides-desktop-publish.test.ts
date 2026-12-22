/**
 * Publishing a slide course where there is no server (lib/slides/publish.ts): the checks, the slide numbers kept from
 * earlier versions, and both packages. What it makes is compared, byte for byte, with what the website makes for the
 * same version (lib/slides/server/packages.ts) and with what the command line writes (scripts/courses/export.ts).
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { crc32, deflateRawSync, inflateRawSync } from "node:zlib";
import { afterAll, describe, expect, it, vi } from "vitest";
import { WORDS } from "../lib/slides/builder-words";
import { runChecks } from "../lib/slides/checks";
import { apply, allSlides, fileText } from "../lib/slides/draft";
import { keepPublishedNumbers } from "../lib/slides/ids";
import type { MediaSources } from "../lib/slides/media-files";
import { APPLICATIONS, FILE_USES, packageVersion, publishSlideCourse, readyToPublish, type PackageFile, type ReadFile } from "../lib/slides/publish";
import type { MediaItem, SlideCourse, SlideCourseFile } from "../lib/slides/schema";
import { buildPackage, SITE, versionFile } from "../lib/slides/server/packages";
import { DSD_PUBLIC_ADDRESS } from "../lib/site-origins";
import { exportSlides } from "../scripts/courses/export";
import { packageNames } from "../scripts/courses/package/slides";
import type { AsyncZipTools } from "../scripts/courses/package/zip";
import { readSlideFile } from "../scripts/slides/page";
import { cleanCourse, problemCourse } from "./fixtures/slides/check-courses";

vi.mock("server-only", () => ({}));

const PUBLIC = join(process.cwd(), "public");
const FILES = join(process.cwd(), "tests/fixtures/slides/files");
const work = mkdtempSync(join(tmpdir(), "slide-publish-"));
afterAll(() => rmSync(work, { recursive: true, force: true }));

/** The compression the website and the command line use, so the zips can be compared byte for byte. */
const NODE_TOOLS: AsyncZipTools = { deflate: async data => deflateRawSync(data, { level: 9 }), crc32: data => crc32(data) };
const sha = (data: Uint8Array) => createHash("sha256").update(data).digest("hex");
const fixed = async (address: string) => existsSync(join(PUBLIC, address)) ? new Uint8Array(readFileSync(join(PUBLIC, address))) : undefined;

/** A published file's bytes, joined. */
async function bytesOf(file: PackageFile): Promise<Uint8Array> {
  const parts: Uint8Array[] = [];
  for await (const part of file.data()) parts.push(part.slice());
  return new Uint8Array(Buffer.concat(parts));
}
const fileOf = (files: PackageFile[], kind: PackageFile["kind"]) => files.find(file => file.kind === kind)!;

/** The files of a zip, by name, read from its list of files. */
function unzipped(data: Uint8Array): Map<string, Buffer> {
  const zip = Buffer.from(data), found = new Map<string, Buffer>();
  const end = zip.length - 22, count = zip.readUInt16LE(end + 10);
  let at = zip.readUInt32LE(end + 16);
  for (let i = 0; i < count; i++) {
    const method = zip.readUInt16LE(at + 10), packed = zip.readUInt32LE(at + 20), nameLength = zip.readUInt16LE(at + 28), local = zip.readUInt32LE(at + 42);
    const name = zip.toString("utf8", at + 46, at + 46 + nameLength);
    const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
    const body = zip.subarray(start, start + packed);
    found.set(name, method === 0 ? body : inflateRawSync(body));
    at += 46 + nameLength + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
  }
  return found;
}

/**
 * A course with nothing that stops publishing, whose recording and one captions file are the author's own: the course
 * names them "bucket:<sha256>.<ending>", and they are kept in a folder under those names.
 */
function ownCourse(): { course: SlideCourse; folder: string; own: Map<string, Uint8Array> } {
  const folder = join(work, "own");
  mkdirSync(folder, { recursive: true });
  const course = cleanCourse();
  const own = new Map<string, Uint8Array>();
  const keep = (item: MediaItem, data: Uint8Array, ending: string) => {
    const name = `${sha(data)}.${ending}`;
    writeFileSync(join(folder, name), data);
    own.set(`bucket:${name}`, data);
    item.src = `bucket:${name}`;
    item.bytes = data.length;
  };
  keep(course.media.find(item => item.id === "maudio0001")!, new Uint8Array(readFileSync(join(PUBLIC, "audio/organizational-culture/c1.mp3"))), "mp3");
  const captions = course.media.find(item => item.id === "mcaption02")!;
  delete captions.cues;
  keep(captions, new TextEncoder().encode("WEBVTT\n\n00:00.000 --> 00:10.416\nChoose a time that works for the people\nwho most need to be there.\n"), "vtt");
  return { course, folder, own };
}

/** Reads a course's files as the application would: own files by their bucket name, the rest from the program's files. */
const reader = (own: Map<string, Uint8Array>, asked: string[] = []): ReadFile => async item => {
  asked.push(item.src!);
  if (own.has(item.src!)) return own.get(item.src!);
  for (const base of [PUBLIC, FILES]) {
    const path = resolve(base, `.${item.src}`);
    if (item.src!.startsWith("/") && path.startsWith(base) && existsSync(path)) return new Uint8Array(readFileSync(path));
  }
  return undefined;
};

/** What the website keeps and serves for a version: the stored document, and each download made from it. */
async function website(course: SlideCourse, earlier: unknown[], sources: MediaSources) {
  const kept = keepPublishedNumbers(course, earlier.map(document => (document as SlideCourseFile).course));
  const document = JSON.parse(fileText(kept));
  const file = versionFile(document)!;
  const made: Record<"web" | "scorm", Uint8Array> = { web: new Uint8Array(), scorm: new Uint8Array() };
  for (const kind of ["web", "scorm"] as const) {
    const built = await buildPackage(file, kind, sources);
    if (!built.ok) throw new Error(`missing: ${built.missing.join(", ")}`);
    made[kind] = built.data;
  }
  return { document, made };
}

const change = (course: SlideCourse, ...changes: Parameters<typeof apply>[1][]) => changes.reduce((current, next) => {
  const applied = apply(current, next);
  if (!applied.ok) throw new Error(applied.problem);
  return applied.course;
}, course);

describe("publishing a slide course without a server", () => {
  it("stops on an item that stops publishing, in the words the website gives, and reads no file", async () => {
    const course = problemCourse();
    const stops = runChecks(course).filter(item => item.stops);
    expect(stops.length).toBe(3);
    const ready = readyToPublish(course);
    expect(ready).toEqual({ ok: false, stage: "check", problems: stops.map(item => `${item.where}: ${item.words}`), stops: stops.map(item => item.key) });
    const asked: string[] = [];
    const published = await publishSlideCourse({ course, earlier: [], number: 1, read: reader(new Map(), asked), fixed, zip: NODE_TOOLS });
    expect(published.ok).toBe(false);
    expect(asked).toEqual([]);
  });

  it("makes the web copy and the TrainLink file byte for byte as the website does for version 1", async () => {
    const { course, folder, own } = ownCourse();
    const published = await publishSlideCourse({ course, earlier: [], number: 1, read: reader(own), fixed, zip: NODE_TOOLS });
    if (!published.ok) throw new Error(JSON.stringify(published));
    const site = await website(course, [], { folders: [folder], publicFolder: PUBLIC, bucket: null });
    // The kept version is the text the website keeps, and both downloads are the same bytes.
    expect(published.number).toBe(1);
    expect(published.renumbered).toBe(0);
    expect(JSON.parse(published.text)).toEqual(site.document);
    expect(published.text).toBe(fileText(course));
    for (const kind of ["web", "scorm"] as const) {
      const file = fileOf(published.files, kind);
      expect(file.name).toBe(packageNames(course)[kind]);
      expect(sha(await bytesOf(file)), kind).toBe(sha(site.made[kind]));
      expect(file.use).toBe(FILE_USES[kind]);
    }
    expect(published.files.map(file => file.kind).slice(0, 2)).toEqual(["web", "scorm"]);
  });

  it("keeps each slide's number from the versions before, and still matches the website for version 2", async () => {
    const { course, folder, own } = ownCourse();
    const sources = { folders: [folder], publicFolder: PUBLIC, bucket: null };
    // Version 1 has a third slide. The draft then goes back to two slides (Undo) and another third slide is added:
    // it would take the number version 1 gave a different slide.
    const first = change(course, { do: "add-slide", design: "title-and-text", after: allSlides(course)[1].id });
    const one = await publishSlideCourse({ course: first, earlier: [], number: 1, read: reader(own), fixed, zip: NODE_TOOLS });
    if (!one.ok) throw new Error(JSON.stringify(one));
    const second = change(course, { do: "add-slide", design: "title-and-text", after: allSlides(course)[1].id });
    expect(allSlides(second)[2].number).toBe(allSlides(first)[2].number);
    expect(allSlides(second)[2].id).not.toBe(allSlides(first)[2].id);

    const earlier = [JSON.parse(one.text)];
    const two = await publishSlideCourse({ course: second, earlier, number: 2, read: reader(own), fixed, zip: NODE_TOOLS });
    if (!two.ok) throw new Error(JSON.stringify(two));
    expect(two.renumbered).toBe(1);
    expect(allSlides(two.course)[2].number).toBe(allSlides(first)[2].number + 1);
    expect(allSlides(two.course).slice(0, 2).map(slide => slide.number)).toEqual(allSlides(first).slice(0, 2).map(slide => slide.number));
    const site = await website(second, earlier, sources);
    expect(JSON.parse(two.text)).toEqual(site.document);
    for (const kind of ["web", "scorm"] as const) expect(sha(await bytesOf(fileOf(two.files, kind))), kind).toBe(sha(site.made[kind]));
    // A version that cannot be read gives no numbers and stops nothing.
    const loose = await publishSlideCourse({ course: second, earlier: [null, "words", { course: { nextNumber: "x" } }, ...earlier], number: 5, read: reader(own), fixed, zip: NODE_TOOLS });
    expect(loose.ok && loose.text).toBe(two.text);
  });

  it("packages a kept version as the website's downloads and the command line do", async () => {
    const example = readSlideFile("tests/fixtures/slides/example.slides.json");
    const packaged = await packageVersion({ file: example, read: reader(new Map()), fixed, zip: NODE_TOOLS });
    if (!packaged.ok) throw new Error(JSON.stringify(packaged));
    const out = join(work, "dist");
    const written = await exportSlides("tests/fixtures/slides/example.slides.json", { out, media: [FILES], env: {} as NodeJS.ProcessEnv });
    for (const [index, kind] of (["web", "scorm"] as const).entries()) {
      const mine = await bytesOf(fileOf(packaged.files, kind));
      const built = await buildPackage(example, kind, { folders: [FILES], publicFolder: PUBLIC, bucket: null });
      if (!built.ok) throw new Error(`missing: ${built.missing.join(", ")}`);
      expect(sha(mine), `${kind}: the website`).toBe(sha(built.data));
      expect(sha(mine), `${kind}: the command line`).toBe(sha(readFileSync(written[index].path)));
      expect(dirname(written[index].path)).toBe(out);
    }
  });

  it("lists the files that are not there, and makes nothing", async () => {
    const { course, own } = ownCourse();
    const gone = [...own.keys()][0];
    own.delete(gone);
    course.media.push({ id: "mnowhere01", kind: "document", src: "/downloads/not-there.pdf", type: "application/pdf", bytes: 10, title: "A sheet" });
    const published = await publishSlideCourse({ course, earlier: [], number: 1, read: reader(own), fixed, zip: NODE_TOOLS });
    expect(published.ok).toBe(false);
    if (published.ok || published.stage !== "files") throw new Error("expected the files to stop it");
    expect(published.missing).toEqual([gone, "/downloads/not-there.pdf"]);
    expect(published.problems[0]).toBe(WORDS.publish.missing(2));
    expect(published.problems.slice(1)).toEqual([gone, "/downloads/not-there.pdf"]);
  });

  it("refuses an own file whose bytes are not the ones its name says", async () => {
    const { course, own } = ownCourse();
    const name = [...own.keys()].find(key => key.endsWith(".mp3"))!;
    own.set(name, new TextEncoder().encode("another recording altogether"));
    const published = await publishSlideCourse({ course, earlier: [], number: 1, read: reader(own), fixed, zip: NODE_TOOLS });
    if (published.ok || published.stage !== "files") throw new Error("expected the files to stop it");
    expect(published.changed).toEqual([name]);
    expect(published.missing).toEqual([]);
    expect(published.problems).toEqual(["A file the course names is not the file that was added to it. Add it to the course again:", name]);
  });

  it("stops on a captions file that cannot be read", async () => {
    const { course, own } = ownCourse();
    const data = new TextEncoder().encode("these are not captions");
    const captions = course.media.find(item => item.id === "mcaption02")!;
    captions.src = `bucket:${sha(data)}.vtt`;
    own.set(captions.src, data);
    const published = await publishSlideCourse({ course, earlier: [], number: 1, read: reader(own), fixed, zip: NODE_TOOLS });
    if (published.ok || published.stage !== "files") throw new Error("expected the captions to stop it");
    expect(published.problems[0]).toMatch(/^The captions file bucket:[a-f0-9]{64}\.vtt for mcaption02 could not be read\./);
  });

  it("takes a version number only after the versions before it", async () => {
    const { course, own } = ownCourse();
    const input = { course, read: reader(own), fixed, zip: NODE_TOOLS };
    await expect(publishSlideCourse({ ...input, earlier: [], number: 0 })).rejects.toThrow("version number");
    await expect(publishSlideCourse({ ...input, earlier: [], number: 1.5 })).rejects.toThrow("version number");
    await expect(publishSlideCourse({ ...input, earlier: [JSON.parse(fileText(course))], number: 1 })).rejects.toThrow("version number");
  });

  it("says which of its own files the application did not give", async () => {
    const { course, own } = ownCourse();
    const none = async (address: string) => address.endsWith("app.js") ? undefined : fixed(address);
    await expect(publishSlideCourse({ course, earlier: [], number: 1, read: reader(own), fixed: none, zip: NODE_TOOLS })).rejects.toThrow("did not give /slide-player/app.js, one of its own files");
  });

  it("says what is happening, in words", async () => {
    const { course, own } = ownCourse();
    const said: string[] = [];
    const published = await publishSlideCourse({ course, earlier: [], number: 1, read: reader(own), fixed, zip: NODE_TOOLS, progress: words => said.push(words) });
    if (!published.ok) throw new Error(JSON.stringify(published));
    for (const file of published.files) await bytesOf(file);
    expect(said[0]).toBe("Checking the course.");
    expect(said).toContain("Making the web copy.");
    expect(said).toContain("Making the TrainLink file.");
    expect(said.some(words => /^Gathering the course's files: \d+ of \d+\.$/.test(words))).toBe(true);
  });
});

describe("the application a slide package is for", () => {
  it("is One DSD unless One DHS is asked for, with the words and address page courses use", () => {
    expect(APPLICATIONS.dsd).toEqual(SITE);
    expect(APPLICATIONS.dsd.address).toBe(DSD_PUBLIC_ADDRESS);
    expect(APPLICATIONS.dhs).toEqual({ name: "One DHS", organization: "People, Access and Culture", address: "https://dhs.peopleaccessculture.com" });
  });

  it("changes the header and the address its links open, and nothing else", async () => {
    const { course, own } = ownCourse();
    const input = { course, earlier: [], number: 1, read: reader(own), fixed, zip: NODE_TOOLS };
    const [unsaid, dsd, dhs] = [await publishSlideCourse(input), await publishSlideCourse({ ...input, application: "dsd" }), await publishSlideCourse({ ...input, application: "dhs" })];
    if (!unsaid.ok || !dsd.ok || !dhs.ok) throw new Error("not published");
    // The kept version says nothing about the application: the slide format has no field for it.
    expect(dhs.text).toBe(dsd.text);
    for (const kind of ["web", "scorm"] as const) {
      const [none, forDsd, forDhs] = [unzipped(await bytesOf(fileOf(unsaid.files, kind))), unzipped(await bytesOf(fileOf(dsd.files, kind))), unzipped(await bytesOf(fileOf(dhs.files, kind)))];
      expect([...forDhs.keys()]).toEqual([...forDsd.keys()]);
      for (const [name, data] of forDsd) {
        expect(none.get(name)!.equals(data), `${kind} ${name}: One DSD when nothing is said`).toBe(true);
        if (name !== "index.html") expect(forDhs.get(name)!.equals(data), `${kind} ${name}`).toBe(true);
      }
      const page = (files: Map<string, Buffer>) => files.get("index.html")!.toString("utf8");
      expect(page(forDsd)).toContain('data-site="https://dsd.peopleaccessculture.com"');
      expect(page(forDsd)).toContain("<strong>One DSD</strong> Disability Services Division</p>");
      expect(page(forDhs)).toContain('data-site="https://dhs.peopleaccessculture.com"');
      expect(page(forDhs)).toContain("<strong>One DHS</strong> People, Access and Culture</p>");
      expect(page(forDhs)).not.toMatch(/One DSD|Disability Services Division|dsd\.peopleaccessculture/);
      // Apart from those words, the two pages are the same page.
      expect(page(forDhs).replace("https://dhs.peopleaccessculture.com", "https://dsd.peopleaccessculture.com").replace("<strong>One DHS</strong> People, Access and Culture", "<strong>One DSD</strong> Disability Services Division")).toBe(page(forDsd));
    }
  });
});

describe("lib/slides/publish.ts", () => {
  /** Every file it loads, through every file those load. */
  function loaded(start: string, seen = new Map<string, string[]>()): Map<string, string[]> {
    if (seen.has(start)) return seen;
    const text = readFileSync(start, "utf8");
    const names = [...text.matchAll(/(?:^|\n)\s*(?:import|export)\s[^;]*?from\s+["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)|(?:^|\n)\s*import\s+["']([^"']+)["']/g)].map(found => found[1] ?? found[2] ?? found[3]);
    seen.set(start, names);
    for (const name of names) if (name.startsWith(".")) loaded(resolve(dirname(start), name), seen);
    return seen;
  }

  it("loads nothing that needs Node, a server or a database, so it runs in a page", () => {
    const files = loaded(resolve("lib/slides/publish.ts"));
    expect(files.size).toBeGreaterThan(8);
    for (const [file, names] of files) {
      // Relative imports only, and zod: nothing from Node, Next.js, the server folder or the database.
      for (const name of names) expect(name.startsWith(".") || name === "zod", `${file} imports ${name}`).toBe(true);
      expect(file.includes("/server/"), file).toBe(false);
      expect(file.endsWith("media-files.ts") || file.endsWith("lib/db.ts"), file).toBe(false);
      const text = readFileSync(file, "utf8");
      expect(/\bfetch\s*\(|\brequire\s*\(|process\.(env|cwd|argv)|\bBuffer\b|__dirname/.test(text), `${file} reaches for fetch, Node or the environment`).toBe(false);
    }
  });
});
