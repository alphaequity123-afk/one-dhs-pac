/**
 * The main process's side of Slide Builder's end-to-end run: what the REAL program does when it is started, from its
 * command line, and when it is stopped dead; what it publishes; and the delivery that goes to a Windows computer.
 * Nothing here is done on the screens: the open program is asked by its page's own calls. Every step has folders of
 * its own, so slides-journey.ts can call mainSide() at any point.
 *
 * It can also be run by itself, which builds the program first:
 *   node desktop/scripts/run.mjs e2e slide-builder slides-main.ts
 */
import { createHash } from "node:crypto";
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, utimesSync, watch as watchFolder, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { crc32, deflateRawSync } from "node:zlib";
import type { SlideCourse } from "../../../lib/slides/schema.ts";
import { fileText, toFile } from "../../../lib/slides/draft.ts";
import { courseFile } from "../../../lib/slides/publish.ts";
import { exportSlides } from "../../../scripts/courses/export.ts";
import { SLIDE_KIT } from "../../../scripts/courses/package/slides.ts";
import { cleanCourse } from "../../../tests/fixtures/slides/check-courses.ts";
import { zipFile, zipFiles } from "../../main/zip-read.ts";
import { about, PROGRAMS } from "../../scripts/programs.ts";
import { GLOBAL, type PageBridge } from "../../slides/shared/bridge.ts";
import { desktop, electronPath, makePhotograph, ok, quit, refusingProxy, repo, report, run, same, step, stepCount, until, within, type Running, type Watch } from "./harness.ts";
import { recordOf } from "./slides-harness.ts";

const program = PROGRAMS["slide-builder"];
const { _electron } = createRequire(join(desktop, "package.json"))("playwright") as typeof import("playwright");

/** Folders of a run's own: the program's own data, and a Documents folder its courses are kept in. */
export type Own = { data: string; courses: string; at: string };
export function ownPlaces(work: string, name: string): Own {
  const at = join(work, name), own = { at, data: join(at, "application data"), courses: join(at, "Documents", "Slide Builder") };
  mkdirSync(own.data, { recursive: true });
  writeFileSync(join(own.data, "settings.json"), JSON.stringify({ coursesFolder: own.courses }));
  return own;
}

let starts = 0;
/** The engine's own record of its network use, from every start: the last step reads them all. */
const records: string[] = [];
/** The records of runs that were stopped dead, which may have been cut off before the engine wrote anything in them. */
const stopped = new Set<string>();
/** The records of second starts: one hands over to the open program and ends, on Windows before the engine's network part has begun. */
const handedOver = new Set<string>();
/** What each start is given: its data folder, the proxy that refuses everything, and where the engine keeps that record. */
function given(own: Own, watch: Watch, record: string): string[] {
  records.push(record);
  // As root (in a container) the browser engine's own sandbox cannot start: it is turned off for this run only.
  return [...(process.getuid?.() === 0 ? ["--no-sandbox"] : []), `--user-data-dir=${own.data}`, `--proxy-server=http://127.0.0.1:${watch.port}`, `--log-net-log=${record}`, "--net-log-capture-mode=Everything"];
}

/** Starts Slide Builder in its window, ready to answer the page's calls. */
export async function open(own: Own, watch: Watch): Promise<Running> {
  const netLog = join(own.at, `net-log-${++starts}.json`);
  const app = await _electron.launch({ executablePath: electronPath, args: [...given(own, watch, netLog), program.folder], env: { ...process.env, ELECTRON_ENABLE_LOGGING: "1" } });
  const errors: string[] = [], page = await app.firstWindow();
  page.on("pageerror", error => errors.push(`page error: ${error.message}`));
  await page.waitForFunction(name => name in window && document.querySelector("h1") !== null, GLOBAL);
  return { app, page, pid: await app.evaluate(() => process.pid), errors, netLog };
}
type Calls = { [Name in keyof PageBridge as PageBridge[Name] extends (...given: never[]) => Promise<unknown> ? Name : never]: PageBridge[Name] };
/** Asks the open program for something as its page asks, and gives back what the page is told. */
const ask = <Name extends keyof Calls>(running: Running, name: Name, ...words: Parameters<Calls[Name]>): Promise<Awaited<ReturnType<Calls[Name]>>> =>
  running.page.evaluate(([bridge, call, given]) => (window as unknown as Record<string, Record<string, (...all: unknown[]) => Promise<unknown>>>)[bridge][call](...given), [GLOBAL, name as string, words as unknown[]] as const) as Promise<Awaited<ReturnType<Calls[Name]>>>;

/**
 * Runs the program with a command from start to end. `windows` is every window it made or showed, written down from
 * inside the program by a script of this run's own.
 */
async function command(own: Own, watch: Watch, words: string[], wait = 60_000): Promise<{ code: number; out: string; windows: string[] }> {
  const name = `run-${++starts}`, record = join(own.at, `net-log-${starts}.json`), seen = join(own.at, `${name}-windows.txt`), script = join(own.at, `${name}.cjs`);
  writeFileSync(script, `const { app } = require("electron"), { appendFileSync } = require("node:fs");\napp.on("browser-window-created", (_event, window) => { appendFileSync(${JSON.stringify(seen)}, "made\\n"); window.on("show", () => appendFileSync(${JSON.stringify(seen)}, "shown\\n")); });\n`);
  const done = await run(electronPath, [...given(own, watch, record), "-r", script, program.folder, ...words], { wait });
  // A command that is refused before the engine starts leaves no record: there was no engine to ask for anything.
  if (done.code !== 0 && !existsSync(record)) records.splice(records.indexOf(record), 1);
  return { ...done, windows: existsSync(seen) ? readFileSync(seen, "utf8").trim().split("\n") : [] };
}

const sha256 = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
/** Every file under a folder, by its path from there with "/" between. */
const everyFile = (folder: string): string[] => existsSync(folder) ? readdirSync(folder, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? everyFile(join(folder, entry.name)).map(name => `${entry.name}/${name}`) : [entry.name]).sort() : [];
const unfinished = (folder: string) => everyFile(folder).filter(name => name.endsWith(".tmp"));
/** The bytes of every finished file under a folder, by its name, as a SHA-256. */
const prints = (folder: string) => Object.fromEntries(everyFile(folder).filter(name => !name.endsWith(".tmp")).map(name => [name, sha256(readFileSync(join(folder, name)))]));
/** Unpacks a zip file into a new folder, with the check's own reader. */
function unpack(zip: string, into: string): string[] {
  const bytes = readFileSync(zip), names = zipFiles(bytes).map(file => file.name);
  for (const name of names) { const at = join(into, ...name.split("/")); mkdirSync(dirname(at), { recursive: true }); writeFileSync(at, zipFile(bytes, name)!); }
  return names;
}
/** A course file as Publish writes one: a course with its author's own picture, recording and captions in it. */
async function writeCourseFile(path: string, title: string): Promise<SlideCourse> {
  const course: SlideCourse = { ...cleanCourse(), title }, files = new Map<string, Uint8Array>();
  const own = (id: string, bytes: Uint8Array, ending: string, type: string) => {
    const src = `bucket:${sha256(bytes)}.${ending}`;
    files.set(src, bytes);
    Object.assign(course.media.find(item => item.id === id)!, { src, type, bytes: bytes.length });
  };
  own("mpicture01", readFileSync(makePhotograph(`${path}.png`, 461, 820)), "png", "image/png");
  own("maudio0001", readFileSync(join(repo, "public/audio/organizational-culture/c1.mp3")), "mp3", "audio/mpeg");
  own("mcaption02", new TextEncoder().encode("WEBVTT\n\n00:00.000 --> 00:10.416\nChoose a time that works for the people\nwho most need to be there.\n"), "vtt", "text/vtt");
  delete course.media.find(item => item.id === "mcaption02")!.cues;
  const made = await courseFile({ file: toFile(course), read: async item => files.get(item.src!), applicationFiles: Object.values(SLIDE_KIT), zip: { deflate: async data => deflateRawSync(data, { level: 9 }), crc32: data => crc32(data) } });
  if (!made.ok) throw new Error(`The course file for this run could not be made: ${made.problems.join(" ")}`);
  const parts: Uint8Array[] = [];
  for await (const part of made.file.data()) parts.push(part.slice());
  writeFileSync(path, Buffer.concat(parts));
  return course;
}

/** --add-course-file: a course is put in a person's list with nothing shown, and never behind the back of an open window. */
async function addingWithNoWindow(work: string, watch: Watch): Promise<{ own: Own; course: SlideCourse }> {
  const own = ownPlaces(work, "adding a course"), file = join(own.at, "A course from someone else.slide-course.zip"), into = join(own.at, "the result");
  const course = await writeCourseFile(file, "Planning a team meeting"), result = () => JSON.parse(readFileSync(join(into, "add-course-file.json"), "utf8")) as Record<string, unknown>;
  const kept = () => existsSync(join(own.courses, "Slide courses")) ? readdirSync(join(own.courses, "Slide courses")) : [];

  await step("--add-course-file: a course is added where Slide Builder was never opened, no window is made, and the code is 0", async () => {
    const done = await command(own, watch, ["--add-course-file", file, into]);
    same(done.code, 0, `the code: ${done.out.slice(-1500)}`);
    same(result(), { added: true, title: course.title, id: course.id, notes: [] }, "the result says which course it is");
    same([kept(), done.windows], [[course.id], []], "the course is in the courses folder, and no window was made");
  });

  await step("the course is in the list, with its files, when Slide Builder is opened", async () => {
    const running = await open(own, watch), { courses } = await ask(running, "slideList");
    same(courses.map(({ id, title, slides }) => ({ id, title, slides })), [{ id: course.id, title: course.title, slides: 2 }], "the list of courses");
    const names = course.media.flatMap(item => item.src ? [item.src.replace("bucket:", "")] : []);
    for (const name of names) same(await running.page.evaluate(address => fetch(address).then(async answer => [answer.status, (await answer.arrayBuffer()).byteLength]), `/slide-kept/${course.id}/${name}`), [200, course.media.find(item => item.src === `bucket:${name}`)!.bytes], `the page reads ${name}`);

    // Another course is asked for while the program is open, with its window out of sight.
    const seen = () => running.app.evaluate(({ BrowserWindow }) => ({ ...(globalThis as unknown as { told: { starts: unknown[]; shown: number } }).told, visible: BrowserWindow.getAllWindows().map(window => window.isVisible()) }));
    await running.app.evaluate(({ app, BrowserWindow }) => {
      const told = { starts: [] as unknown[], shown: 0 }, [window] = BrowserWindow.getAllWindows();
      (globalThis as unknown as { told: typeof told }).told = told;
      app.on("second-instance", (_event, _argv, _from, more) => { told.starts.push(more ?? null); });
      window.on("show", () => { told.shown++; });
      window.hide();
    });
    const refused = await command(own, watch, ["--add-course-file", file, into]);
    same([refused.code, refused.windows], [1, []], `the code, and no window: ${refused.out.slice(-1500)}`);
    same(result(), { added: false, problem: "Slide Builder is open, or is adding another course, so this course was not added. Close Slide Builder, or wait for it to finish, then add the course again." }, "the result says why");
    same(await until(seen, now => now.starts.length > 0, "the open program was told of the command"), { starts: [{ quiet: true }], shown: 0, visible: [false] }, "the open window was left as it was");
    same((await ask(running, "slideList")).courses.length, 1, "nothing was added");

    // A person who starts it again gets their window, as before.
    const record = join(own.at, "second-start.json");
    handedOver.add(record);
    const again = await run(electronPath, [...given(own, watch, record), program.folder], { wait: 30_000 });
    same(again.code, 0, `the second start ends by itself: ${again.out.slice(-300)}`);
    same(await until(seen, now => now.shown > 0, "the window came back"), { starts: [{ quiet: true }, null], shown: 1, visible: [true] }, "an ordinary second start shows the one window");
    await quit(running);
    same(running.errors, [], "its page had no error");
  });

  await step("--add-course-file: with a file or a folder left out it says what it needs, opens nothing and ends with code 2", async () => {
    for (const words of [["--add-course-file"], ["--add-course-file", file]]) {
      const done = await command(own, watch, words);
      ok(done.code === 2 && done.out.includes("--add-course-file needs a course file, and then a folder for the result"), `code ${done.code}: ${done.out.slice(-400)}`);
      same(done.windows, [], "no window was made");
    }
    same(kept(), [course.id], "nothing was added");
  });
  return { own, course };
}

/** Publishing in the built program: the packages are the website's, and the course file is the whole course. */
async function publishing(work: string, watch: Watch, { own, course }: { own: Own; course: SlideCourse }) {
  await step("a course is published by the open program: both packages are the ones the command line makes from its course file, byte for byte, and the file opens in another copy as the same course", async () => {
    const running = await open(own, watch), { print, file } = (await ask(running, "slideOpen", course.id))!;
    const done = await ask(running, "slidePublishNow", course.id, print);
    ok(done.published, `it was published: ${JSON.stringify(done)}`);
    const folder = join(own.courses, "Published", course.title), names = ["planning-a-meeting-web.zip", "planning-a-meeting-scorm12.zip", "planning-a-meeting.slide-course.zip"];
    same([done.version.number, done.folder.path, done.notes, done.files.map(one => one.name), everyFile(folder)], [1, folder, [], names, [...names].sort()], "version 1, and its three files in the course's folder under Published");

    // The command line, given what is in the course file, makes the same two files.
    const apart = join(own.at, "from the course file"), made = join(own.at, "from the command line");
    unpack(join(folder, names[2]), apart);
    await exportSlides(join(apart, "course.slides.json"), { media: [join(apart, "media")], out: made });
    same(prints(made), Object.fromEntries(Object.entries(prints(folder)).filter(([name]) => name !== names[2])), "the web copy and the TrainLink file");

    // Another copy of the program, with nothing in it, is given the course file.
    const other = ownPlaces(work, "another copy"), added = await command(other, watch, ["--add-course-file", join(folder, names[2]), join(other.at, "the result")]);
    same([added.code, JSON.parse(readFileSync(join(other.courses, "Slide courses", course.id, "course.json"), "utf8")).file], [0, JSON.parse(file)], `the same course is kept there: ${added.out.slice(-1500)}`);
    same(prints(join(other.courses, "Slide courses", course.id, "files")), prints(join(own.courses, "Slide courses", course.id, "files")), "with the same files");
    await quit(running);
    same(running.errors, [], "its page had no error");
  });
}

/** The program is ended from outside while it is writing: what was kept is whole, and what was not is never taken for it. */
async function stoppedDead(work: string, watch: Watch) {
  const own = ownPlaces(work, "stopped dead"), course: SlideCourse = { ...cleanCourse(), title: "Stopped while writing" };
  const folder = join(own.courses, "Slide courses", course.id), out = join(own.courses, "Published", course.title);
  // Names only the program's own files, so the course can be published before a file of its author's own is added.
  course.media = [];
  for (const slide of course.sections.flatMap(section => section.slides)) { slide.objects = slide.objects.filter(object => object.kind !== "picture"); delete slide.narration; }
  type Whole = { summary: string; files: number; versions: number; published: number; packages: number };
  /** Reads everything that is kept, and stops the run at anything that is not whole. */
  const whole = (): Whole => {
    const read = (name: string) => JSON.parse(readFileSync(join(folder, name), "utf8")) as { file: { course: SlideCourse } };
    const names = everyFile(folder).filter(name => !name.endsWith(".tmp")), part = (at: string) => names.filter(name => name.startsWith(`${at}/`));
    for (const name of [...part("versions"), ...part("published")]) same(read(name).file.course.id, course.id, `${name} reads as a whole course`);
    for (const name of part("files")) same(sha256(readFileSync(join(folder, name))), name.slice("files/".length).split(".")[0], `${name} is the file it is named for`);
    const zips = everyFile(out).filter(name => !name.endsWith(".tmp"));
    for (const name of zips) { const bytes = readFileSync(join(out, name)), inside = zipFiles(bytes); ok(inside.length && inside.every(one => zipFile(bytes, one.name)!.length === one.size), `${name} is a whole zip file`); }
    return { summary: read("course.json").file.course.summary, files: part("files").length, versions: part("versions").length, published: part("published").length, packages: zips.length };
  };
  /**
   * Has the open program do something, and stops it dead: the moment a half-made file appears in `at`, or so many
   * milliseconds after it was asked. Gives back what the program had answered by then, if anything.
   */
  const stopDuring = async <T>(running: Running, at: string, after: number | undefined, act: () => Promise<T>): Promise<T | undefined> => {
    mkdirSync(at, { recursive: true });
    stopped.add(running.netLog);
    const left = new Promise<void>(gone => running.app.process().once("exit", () => gone()));
    const stop = () => { try { process.kill(running.pid, "SIGKILL"); } catch { /* It has gone already. */ } };
    const watcher = after === undefined ? watchFolder(at, (_event, name) => { if (String(name).endsWith(".tmp")) stop(); }) : undefined;
    let answer: T | undefined;
    // What the program was still doing when it was stopped fails: that is what is meant to happen.
    const acting = act().then(given => { answer = given; }, () => undefined);
    if (after !== undefined) setTimeout(stop, after);
    await within(30_000, left, `The program was not stopped: no half-made file appeared in ${at}.`).finally(() => watcher?.close());
    await acting;
    await running.app.close().catch(() => undefined);
    return answer;
  };
  /** A picture of three million bytes or so, and another each time. */
  const picture = (n: number) => { const bytes = Buffer.alloc(3_000_000, n); bytes.set(readFileSync(makePhotograph(join(own.at, "picture.png"), 640, 480)).subarray(0, 40)); return bytes.toString("base64"); };
  const add = (running: Running, n: number) => running.page.evaluate(async ([bridge, id, name, data]) => {
    const calls = (window as unknown as Record<string, PageBridge>)[bridge], bytes = Uint8Array.from(atob(data), letter => letter.charCodeAt(0)), writer = await calls.slideAddBegin(id, name, bytes.length, ["picture"]);
    for (let at = 0; at < bytes.length; at += 1 << 20) await calls.slideAddChunk(writer, bytes.slice(at, at + (1 << 20)));
    return calls.slideAddEnd(writer);
  }, [GLOBAL, course.id, `Picture ${n}.png`, picture(n)] as const);

  await step("stopped dead twenty times, while a course, a file, a version and its published files are being written: everything kept before is whole and still there, and the course opens as it was last kept", async () => {
    let running = await open(own, watch), cut = 0;
    // One of everything is kept first, so there is something of each kind to lose.
    ok((await ask(running, "slideStart", fileText(course))).started, "a course was started");
    ok((await add(running, 100)).ok && await ask(running, "slideKeepVersion", course.id, { name: "As first written" }), "a file and a version were kept");
    ok((await ask(running, "slidePublishNow", course.id, (await ask(running, "slideOpen", course.id))!.print)).published, "and it was published");
    let last = whole();
    same(last, { summary: course.summary, files: 1, versions: 1, published: 1, packages: 3 }, "one of each is there");
    const kinds = ["the course", "a file added to it", "a version of it", "its next published version", "its published files"] as const, tally = Object.fromEntries(kinds.map(kind => [kind, 0]));
    for (let n = 0; n < 20; n++) {
      const kind = kinds[n % kinds.length], now = (await ask(running, "slideOpen", course.id))!, next = `Written just before stop number ${n + 1}.`, before = last;
      // Three of every four are stopped as a half-made file appears, the others at a moment left to chance.
      const after = n % 4 === 3 ? Math.floor(Math.random() * 80) : undefined;
      let answered: unknown;
      if (kind === "the course") answered = await stopDuring(running, folder, after, () => ask(running, "slidePut", course.id, JSON.stringify({ ...JSON.parse(now.file), course: { ...JSON.parse(now.file).course, summary: next } }), now.print));
      else if (kind === "a file added to it") answered = await stopDuring(running, join(folder, "files"), after, () => add(running, n));
      else if (kind === "a version of it") answered = await stopDuring(running, join(folder, "versions"), after, () => ask(running, "slideKeepVersion", course.id, { name: `Version ${n}` }));
      else answered = await stopDuring(running, kind === "its published files" ? out : join(folder, "published"), after, () => ask(running, "slidePublishNow", course.id, now.print));
      last = whole();
      if (unfinished(own.courses).length > cut) { tally[kind]++; cut = unfinished(own.courses).length; }
      ok(last.summary === before.summary || last.summary === next, `after stop ${n + 1}, at ${kind}, the course holds the words kept before or the words just written: ${last.summary}`);
      ok((["files", "versions", "published", "packages"] as const).every(part => last[part] >= before[part]), `after stop ${n + 1}, at ${kind}, nothing that was kept is gone: ${JSON.stringify([before, last])}`);
      if (answered) ok(JSON.stringify(last) !== JSON.stringify(before), `what the program had said was kept by stop ${n + 1} is there: ${JSON.stringify(answered)}`);
      running = await open(own, watch);
      const listed = (await ask(running, "slideList")).courses.map(one => [one.id, one.published]);
      same([listed, await ask(running, "slideUnread"), JSON.parse((await ask(running, "slideOpen", course.id))!.file).course.summary], [[[course.id, last.published]], [], last.summary], `after stop ${n + 1}, the program lists the course, reads every part of it, and opens it as it was last kept`);
      same([(await ask(running, "slideFiles", course.id)).length, (await ask(running, "slideListVersions", course.id)).length, (await ask(running, "slidePublishedList", course.id)).length], [last.files, last.versions, last.published], `after stop ${n + 1}, it gives every file and every version that is there`);
    }
    console.log(`      20 stops; ${cut} half-made files left by them: ${kinds.map(kind => `${tally[kind]} at ${kind}`).join(", ")}. Kept now: ${JSON.stringify(last)}`);
    ok(cut >= 8, `at least eight of the stops cut a write short (${cut} did), so they came in the middle of writing`);
    // The half-made files are nobody's work in hand once they are old: a later start clears them away, and nothing else.
    await quit(running);
    const long = new Date(Date.now() - 60 * 60 * 1000), kept = prints(own.courses);
    for (const name of unfinished(own.courses)) utimesSync(join(own.courses, name), long, long);
    running = await open(own, watch);
    same([await until(() => unfinished(own.courses), left => left.length === 0, "the half-made files were cleared away"), prints(own.courses)], [[], kept], "every finished file is as it was");
    // And the course still publishes.
    const done = await ask(running, "slidePublishNow", course.id, (await ask(running, "slideOpen", course.id))!.print);
    ok(done.published && done.version.number === last.published + 1 && done.files.length === 3, `it publishes as the next version: ${JSON.stringify(done)}`);
    same([whole().packages, unfinished(own.courses)], [3, []], "its three files are whole");
    await quit(running);
    same(running.errors, [], "its page had no error");
  }, 240_000);
}

type SelfCheck = { check: string; passed: boolean; application: string; version: string; electron: string; platform: string; packaged: boolean; milliseconds: number; outboundRequests: number; windowShown: boolean; steps: { step: string; result: string; reason: string }[] };
const reportIn = (folder: string) => existsSync(join(folder, "self-check.json")) ? JSON.parse(readFileSync(join(folder, "self-check.json"), "utf8")) as SelfCheck : undefined;
/** The steps a check of itself reports, in order. The middle ones are the page's (slides/renderer/self-check.ts), and the page's own tests hold them to their names. */
const CHECKED = ["The folder for the self-check is ready",
  "The courses folder opens, and holds no course", "A course is created and kept", "A slide is added with words", "A picture is added as the author's own file", "A practice question is added", "The course passes every check that stops publishing", "A version is kept", "The course is changed", "The version is restored", "The course is published", "The course is closed, opened again from the disk, and is the same",
  "The web copy is a zip file that holds index.html and the player", "The TrainLink file (SCORM 1.2) holds imsmanifest.xml and the page it starts", "The course file holds the course and its files, each under the SHA-256 of its bytes", "The course kept in the folder is the course that was published", "The course file opens again as the same course", "Nothing was left half-written", "Nothing was sent or fetched over the network", "No window was shown"];

/** --self-check: what an installed copy is checked with, beside a copy a person has open. */
async function checkingItself(work: string, watch: Watch) {
  const own = ownPlaces(work, "an open copy"), checked = join(work, "self check");
  await step("--self-check: Slide Builder writes, keeps, publishes and reopens a course in a folder of its own beside an open copy, shows no window, and reports each step", async () => {
    const running = await open(own, watch);
    ok((await ask(running, "slideStart", fileText({ ...cleanCourse(), title: "A course that is open" }))).started, "a course is kept in the open copy");
    await running.app.evaluate(({ app }) => { const told = { starts: 0 }; (globalThis as unknown as { told: typeof told }).told = told; app.on("second-instance", () => { told.starts++; }); });
    // The open copy keeps its window's place a moment after it opens. From then on it writes nothing of its own.
    const settings = () => readFileSync(join(own.data, "settings.json"), "utf8");
    const before = [await until(settings, text => text.includes("window"), "the open copy kept its window's place"), prints(own.courses)];
    // It is given the open copy's own data folder on the command line, and still keeps to its own.
    const done = await command(own, watch, ["--self-check", checked], 300_000), made = reportIn(checked);
    same(done.code, 0, `the code: ${done.out.slice(-3000)}`);
    ok(made, "self-check.json was written");
    same(made.steps.filter(one => one.result !== "pass"), [], "every step passed");
    same([made.check, made.passed, made.outboundRequests, made.windowShown, made.packaged], ["Slide Builder self-check", true, 0, false, false], "it passed, with no outbound request and no window shown");
    same([made.application, made.version, made.electron, made.platform], [program.name, about(program).version, await running.app.evaluate(() => process.versions.electron), process.platform], "it names the program, its version, its Electron and the platform");
    same(made.steps.map(one => one.step), CHECKED, "every step is in the report, in order");
    ok(made.milliseconds > 0 && made.steps.every(one => one.reason), "it says how long it took, and every step has a reason");
    console.log(`      ${made.steps.length} steps passed in ${made.milliseconds} ms; Electron ${made.electron} on ${made.platform}`);
    same(done.windows, ["made"], "seen from outside too, its one window was made and never shown");
    same(readdirSync(checked).sort(), ["courses", "network-record.json", "self-check.json", "user-data"], "everything it made is inside its own folder");
    same(everyFile(join(checked, "courses", "Published")).map(name => name.split("/")[1]), ["self-check-slide-course-scorm12.zip", "self-check-slide-course-web.zip", "self-check-slide-course.slide-course.zip"], "the three published files");
    same([await running.app.evaluate(() => (globalThis as unknown as { told: { starts: number } }).told.starts), settings(), prints(own.courses)], [0, ...before], "the open copy was told of nothing, and its settings and its courses are as they were");
    await quit(running);
    same(running.errors, [], "and its page had no error");
  }, 320_000);

  await step("--self-check: a folder that already holds a run is refused and left as it is, with code 1; with no folder it says what it needs, with code 2", async () => {
    const before = prints(join(checked, "courses")), again = await command(own, watch, ["--self-check", checked]), made = reportIn(checked);
    same([again.code, made?.check, made?.passed, made?.steps.length, again.windows], [1, "Slide Builder self-check", false, 1, []], `the code and the report: ${again.out.slice(-600)}`);
    ok(/already holds something.*new or empty folder/.test(made!.steps[0].reason), `the reason is plain: ${made!.steps[0].reason}`);
    same(prints(join(checked, "courses")), before, "the earlier run's files are as they were");
    const none = await command(own, watch, ["--self-check"]);
    ok(none.code === 2 && none.out.includes("--self-check needs a folder after it"), `code ${none.code}: ${none.out.slice(-300)}`);
  });
}

/**
 * What goes to a Windows computer is a zip of the program's own files, which the installer unpacks into resources/app
 * under an Electron it has renamed. The same is done here with this computer's Electron, and the copy that results is
 * asked to check itself and to take a course: so a file missing from the zip, or anything that only works from the
 * source folder, fails here and not on a person's computer.
 */
async function delivery(work: string, watch: Watch, course: string) {
  await step("the delivery: the payload zip, unpacked as the installer unpacks it under a renamed Electron, is a whole program that passes its own check and takes a course with no window", async () => {
    const out = join(work, "delivery"), again = join(work, "delivery again"), { version, electronVersion } = about(program), name = program.payload(version);
    const pack = (into: string) => run(process.execPath, [join(desktop, "scripts/package.mjs"), program.key, into], { env: { ...process.env, SKIP_BUILD: "1" }, wait: 120_000 });
    const made = await pack(out);
    same(made.code, 0, `the delivery was made: ${made.out.slice(-1500)}`);
    same(everyFile(out), ["INSTALL.txt", name, `${name}.sha256`, ...program.scripts].sort(), "the five files of the delivery");
    const sum = sha256(readFileSync(join(out, name))), words = readFileSync(join(out, "INSTALL.txt"), "utf8");
    ok(readFileSync(join(out, `${name}.sha256`), "utf8").startsWith(`${sum}  ${name}`) && words.includes(sum) && words.includes(name) && words.includes(`Electron ${electronVersion}`), "its SHA-256 is beside it, and INSTALL.txt names the payload, its SHA-256 and the Electron");
    ok(words.includes("--self-check"), "INSTALL.txt says how to have the installed copy check itself");
    same([(await pack(again)).code, sha256(readFileSync(join(again, name)))], [0, sum], "made again from the same files it is the same payload, byte for byte");

    const installed = join(work, "installed", program.name), exe = join(installed, program.name);
    cpSync(dirname(electronPath), installed, { recursive: true });
    renameSync(join(installed, "electron"), exe);
    chmodSync(exe, 0o755);
    rmSync(join(installed, "resources", "default_app.asar"));
    same(unpack(join(out, name), join(installed, "resources", "app")).sort(), everyFile(program.dist), "the payload holds every file of the built program, and nothing else");
    const own = ownPlaces(work, "installed copy"), checked = join(own.at, "self check");
    const done = await run(exe, [...given(own, watch, join(own.at, "net-log-check.json")), "--self-check", checked], { cwd: tmpdir(), wait: 300_000 }), found = reportIn(checked);
    same([done.code, found?.steps.filter(one => one.result !== "pass"), found?.passed, found?.packaged, found?.version], [0, [], true, true, version], `it passes its own check as an installed copy: ${done.out.slice(-3000)}`);
    const added = await run(exe, [...given(own, watch, join(own.at, "net-log-add.json")), "--add-course-file", course, join(own.at, "the result")], { cwd: tmpdir(), wait: 60_000 });
    same([added.code, JSON.parse(readFileSync(join(own.at, "the result", "add-course-file.json"), "utf8")).added, readdirSync(join(own.courses, "Slide courses")).length], [0, true, 1], `and it takes a course file with no window: ${added.out.slice(-1500)}`);
    console.log(`      ${name}: ${readFileSync(join(out, name)).length} bytes, ${everyFile(program.dist).length} files; ${found!.steps.length} self-check steps passed as an installed copy`);
    rmSync(join(work, "installed"), { recursive: true, force: true });
  }, 400_000);
}

/** Every step of the main process's side, each with folders of its own under `work`. */
export async function mainSide({ work, watch }: { work: string; watch: Watch }): Promise<void> {
  const added = await addingWithNoWindow(work, watch);
  await publishing(work, watch, added);
  await stoppedDead(work, watch);
  await checkingItself(work, watch);
  // Electron's own folder is laid out in this way on Linux, where this run is made; Windows has the installer itself.
  if (process.platform === "linux") await delivery(work, watch, join(added.own.at, "A course from someone else.slide-course.zip"));
  await step("no network request left the program in any of these runs: the proxy they were all given was asked for nothing, and the engine's own record of every run that was left to end holds none", async () => {
    const seen = await Promise.all(records.map(async record => ({ record, ...(await recordOf(record, stopped.has(record))) })));
    same([seen.flatMap(one => one.network), seen.flatMap(one => one.addresses), watch.asked], [[], [], []], "no request, no search for a proxy, no name looked up, no connection, and nothing asked of the proxy");
    // An empty record would pass for a quiet one. Only a run that was stopped dead, or one that handed over, may leave one, and the proxy alone speaks for it.
    const empty = seen.filter(one => !one.events);
    same(empty.filter(one => !stopped.has(one.record) && !handedOver.has(one.record)).map(one => one.record), [], "every other run has a record with entries in it");
    console.log(`      ${seen.length} runs: ${seen.length - empty.length} with entries in their record, and ${empty.length} that ended before any was written`);
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const work = mkdtempSync(join(tmpdir(), "slide-builder-e2e-")), watch = await refusingProxy();
  let failed = false;
  try { await mainSide({ work, watch }); } catch (error) { failed = true; console.log(`\n${error instanceof Error ? error.stack ?? error.message : String(error)}`); }
  await watch.stop();
  if (!failed && !process.env.KEEP_WORK) rmSync(work, { recursive: true, force: true }); else console.log(`Kept: ${work}`);
  console.log(`\n${stepCount()} steps, ${report().failures.length} failed.`);
  process.exit(failed ? 1 : 0);
}
