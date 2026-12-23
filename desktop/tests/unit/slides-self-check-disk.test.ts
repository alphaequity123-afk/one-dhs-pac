import { existsSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";
import { COURSE_ENTRY } from "@/lib/slides/course-file";
import { fileText } from "@/lib/slides/draft";
import type { SlideCourse } from "@/lib/slides/schema";
import { NODE_ZIP } from "@/scripts/courses/export";
import { zip } from "@/scripts/courses/package/zip";
import { makeReport, placesIn, readPageResult, readyFolder } from "../../main/self-check";
import { zipFile, zipFiles } from "../../main/zip-read";
import { checkOnDisk } from "../../slides/main/self-check";
import { SLIDES } from "../../slides/main/slide-store";
import { scratch } from "./help";
import { authored, byHand, held, nameOf, NAMES, programFiles, put, written } from "./slides-authored";
import { joined } from "./slides-joined";

// "Slide Builder.exe" --self-check <folder>: what the main process looks for on the disk itself once the page has
// written and published a course (slides/main/self-check.ts). What the page does is in slides-self-check.test.ts, the
// command and its report are Course Builder's (self-check.test.ts), and the whole check, in the real program, is run
// by tests/e2e/slides-main.ts.
const folder = scratch();
const app = programFiles(folder());
const STEPS = [
  "The web copy is a zip file that holds index.html and the player",
  "The TrainLink file (SCORM 1.2) holds imsmanifest.xml and the page it starts",
  "The course file holds the course and its files, each under the SHA-256 of its bytes",
  "The course kept in the folder is the course that was published",
  "The course file opens again as the same course",
  "Nothing was left half-written",
];
const [WEB, SCORM, FILE] = ["planning-a-meeting-web.zip", "planning-a-meeting-scorm12.zip", "planning-a-meeting.slide-course.zip"];

/** A folder as the page leaves it: a course with files of its author's own, kept and published by the program's own code. */
async function published() {
  const places = placesIn(join(folder(), "check"));
  expect(readyFolder(places).result).toBe("pass");
  const at = joined(places.courses, { app }), course = authored();
  at.answers.courseFile = put(folder(), "course.slide-course.zip", await written(course));
  expect(await at.page.slideOpenFile()).toMatchObject({ opened: true, course: { id: course.id } });
  const answer = await at.page.slidePublishNow(course.id, (await at.page.slideOpen(course.id))!.print);
  if (!answer.published) throw new Error(JSON.stringify(answer));
  const out = answer.folder.path, kept = join(places.courses, SLIDES, course.id);
  // What the page says, as it reaches the look at the disk: read and checked on its way.
  const page = readPageResult({ steps: [], course: { id: course.id, title: course.title }, published: { folder: out, files: answer.files } });
  return { places, page, course, out, kept, at };
}
type Published = Awaited<ReturnType<typeof published>>;
/** Writes one of the published zips again, with its entries changed. */
function rewrite(path: string, change: (entries: Map<string, Uint8Array>) => void) {
  const bytes = readFileSync(path), entries = new Map(zipFiles(bytes).map(({ name }) => [name, zipFile(bytes, name)!]));
  change(entries);
  writeFileSync(path, zip([...entries].map(([name, data]) => ({ name, data })), NODE_ZIP));
}
const everyFile = (at: string): string[] => existsSync(at) ? readdirSync(at, { withFileTypes: true, recursive: true }).filter(entry => entry.isFile()).map(entry => relative(at, join(entry.parentPath, entry.name)).split(sep).join("/")).sort() : [];
/** The steps that did not pass, by where they come in the list, each with its reason. */
const failing = async ({ places, page }: Pick<Published, "places" | "page">) => {
  const steps = await checkOnDisk(places, page);
  expect(steps.map(({ step }) => step)).toEqual(STEPS);
  return Object.fromEntries(steps.flatMap(({ result, reason }, at) => result === "fail" ? [[at + 1, reason]] : []));
};

describe("what the disk shows after Slide Builder's check of itself", () => {
  it("passes when the three files are whole and hold the course that is kept, and says what it saw", async () => {
    const made = await published(), before = everyFile(made.places.courses), steps = await checkOnDisk(made.places, made.page);
    expect(steps.map(({ step, result }) => [step, result])).toEqual(STEPS.map(step => [step, "pass"]));
    expect(steps[0].reason).toMatch(new RegExp(`^${WEB} \\(\\d+ bytes\\) holds index\\.html, the player, the course's own files \\(4, byte for byte\\) and \\d+ other files\\.$`));
    expect(steps[1].reason).toContain("holds imsmanifest.xml, which starts index.html");
    expect(steps[2].reason).toContain(`holds ${COURSE_ENTRY} and 4 files`);
    expect(steps[3].reason).toContain(`“${made.course.title}” in ${made.kept}`);
    expect(steps[4].reason).toContain(`opened as “${made.course.title}”`);
    // It only looked. What it opened again is with the program's own data for this run, not among the courses.
    expect(everyFile(made.places.courses)).toEqual(before);
    expect(everyFile(made.places.folder).filter(name => name.endsWith("/course.json")).map(name => name.split("/")[0])).toEqual(["courses", "user-data"]);
  });

  it("fails a package that holds no page to start, no player, or not the course's own files", async () => {
    const made = await published();
    rewrite(join(made.out, WEB), entries => entries.delete("slide-player/app.js"));
    rewrite(join(made.out, SCORM), entries => entries.delete("imsmanifest.xml"));
    expect(await failing(made)).toEqual({ 1: `${WEB} holds no slide-player/app.js, so its pages would not work.`, 2: `${SCORM} holds no imsmanifest.xml.` });

    const other = await published(), swapped = (entries: Map<string, Uint8Array>) => { for (const [name, data] of entries) if (Buffer.from(data).equals(held.get(`bucket:${nameOf("png")}`)!)) entries.set(name, data.slice(1)); };
    for (const name of [WEB, SCORM]) rewrite(join(other.out, name), swapped);
    const missing = (name: string) => `${name} does not hold ${nameOf("png")} as the course keeps it.`;
    expect(await failing(other)).toEqual({ 1: missing(WEB), 2: missing(SCORM) });
  });

  it("fails a course file with no course in it, a file missing from it, or a file that is not the one it is named for", async () => {
    const png = nameOf("png"), change = async (entries: (from: Map<string, Uint8Array>) => void) => { const made = await published(); rewrite(join(made.out, FILE), entries); return failing(made); };
    expect(await change(entries => entries.delete(COURSE_ENTRY))).toMatchObject({ 3: `${FILE} holds no ${COURSE_ENTRY}.`, 4: `${FILE} holds no ${COURSE_ENTRY}.` });
    expect(await change(entries => entries.delete(`media/${png}`))).toEqual({ 3: `${FILE} does not hold ${png}, which is kept beside the course.`, 5: expect.stringContaining(`${FILE} did not open. This course file cannot be opened.`) });
    expect(await change(entries => entries.set(`media/${png}`, Uint8Array.from([1, 2, 3])))).toEqual({ 3: `media/${png} in ${FILE} is not the file it is named for.`, 5: expect.stringContaining("did not open") });
    expect(await change(entries => entries.set("notes.txt", Uint8Array.from([1])))).toEqual({ 3: `${FILE} holds notes.txt, which is not part of a course.`, 5: expect.stringContaining("did not open") });
  });

  it("fails when the course kept, the version kept and the course in the course file are not one course", async () => {
    const changed = await published(), renamed: SlideCourse = { ...changed.course, summary: "Changed after it was published." };
    const { print } = (await changed.at.page.slideOpen(changed.course.id))!;
    expect(await changed.at.page.slidePut(changed.course.id, fileText(renamed), print)).toMatchObject({ kept: true });
    expect(await failing(changed)).toEqual({ 4: "The course in the courses folder and version 1 of it do not hold the same course.", 5: `${FILE} did not open as the course that is kept.` });

    const other = await published();
    writeFileSync(join(other.out, FILE), byHand({ ...other.course, summary: "Another course." }));
    expect(await failing(other)).toEqual({ 4: `Version 1 of the course and ${FILE} do not hold the same course.`, 5: `${FILE} did not open as the course that is kept.` });

    const gone = await published();
    rmSync(join(gone.kept, "published", "1.json"));
    expect(await failing(gone)).toEqual({ 4: "1.json is not there." });
  });

  it("fails when a file beside the course is not the file it is named for", async () => {
    const made = await published(), [name] = NAMES;
    writeFileSync(join(made.kept, "files", name), "not the recording");
    expect(await failing(made)).toMatchObject({ 4: `${name}, kept beside the course, is not the file it is named for.` });
  });

  it("fails when anything was left half-written, and names it", async () => {
    const made = await published();
    writeFileSync(join(made.kept, "files", `${nameOf("png")}.0a1b2c3d4e5f.tmp`), "half");
    expect(await failing(made)).toEqual({ 6: expect.stringContaining(`A temporary file was left behind: ${join(SLIDES, made.course.id, "files", `${nameOf("png")}.0a1b2c3d4e5f.tmp`)}.`) });
    // The mark a course carries until all of its files are there, or while it is being removed.
    const marked = await published();
    writeFileSync(join(marked.kept, "removing"), "");
    expect(await failing(marked)).toEqual({ 6: `A course was left part-way through being written or removed: ${join(SLIDES, marked.course.id)}.` });
  });

  it("fails every look at the published files when they were written outside the check's own courses folder", async () => {
    const made = await published(), elsewhere = join(made.places.folder, "elsewhere"), reason = "The files were published outside the self-check's own courses folder.";
    renameSync(made.out, elsewhere);
    expect(await failing({ places: made.places, page: { ...made.page, published: { ...made.page.published!, folder: elsewhere } } })).toEqual({ 1: reason, 2: reason, 3: reason, 4: reason, 5: reason });
  });

  it("fails in plain words when the page never wrote a course or never published one", async () => {
    const made = await published(), unpublished = "The page did not publish, so there is no file to look at.";
    expect(await failing({ places: made.places, page: { steps: [] } })).toEqual({ 1: unpublished, 2: unpublished, 3: unpublished, 4: "The page did not say which course it wrote.", 5: unpublished });
    expect(await failing({ places: made.places, page: { steps: [], course: made.page.course } })).toEqual({ 1: unpublished, 2: unpublished, 3: unpublished, 4: unpublished, 5: unpublished });
    // A course file left out of what the page was told of.
    const two = { ...made.page.published!, files: made.page.published!.files.filter(file => file.kind !== "course") };
    expect(await failing({ places: made.places, page: { ...made.page, published: two } })).toEqual({ 3: "The page did not name this file.", 4: "The page did not name this file.", 5: "The page did not name this file." });
  });
});

describe("the report", () => {
  it("says which program checked itself", () => {
    const about = { version: "0.1.0", electron: "45.8.2", chromium: "156.0.0.0", node: "24.0.0", platform: "win32", arch: "x64", system: "10.0.26100", packaged: true }, pass = [{ step: "One", result: "pass" as const, reason: "Fine." }];
    expect(makeReport({ ...about, name: "Slide Builder" }, placesIn("/check"), 0, pass, 0, false)).toMatchObject({ check: "Slide Builder self-check", application: "Slide Builder", passed: true });
    expect(makeReport({ ...about, name: "Course Builder" }, placesIn("/check"), 0, pass, 0, false)).toMatchObject({ check: "Course Builder self-check", application: "Course Builder" });
  });
});
