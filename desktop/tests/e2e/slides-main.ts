/**
 * The main process's side of Slide Builder's end-to-end run: what the REAL program does when it is started, and from
 * its command line. Every step here has folders of its own, so slides-journey.ts can call mainSide() at any point.
 *
 * It can also be run by itself, which builds the program first:
 *   node desktop/scripts/run.mjs e2e slide-builder slides-main.ts
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { crc32, deflateRawSync } from "node:zlib";
import type { SlideCourse } from "../../../lib/slides/schema.ts";
import { toFile } from "../../../lib/slides/draft.ts";
import { courseFile } from "../../../lib/slides/publish.ts";
import { SLIDE_KIT } from "../../../scripts/courses/package/slides.ts";
import { cleanCourse } from "../../../tests/fixtures/slides/check-courses.ts";
import { PROGRAMS } from "../../scripts/programs.ts";
import { GLOBAL, type PageBridge } from "../../slides/shared/bridge.ts";
import { desktop, electronPath, makePhotograph, ok, quit, readNetLog, refusingProxy, repo, report, run, same, step, stepCount, until, type Running, type Watch } from "./harness.ts";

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
/** What each start is given: its data folder, the proxy that refuses everything, and a record kept of the engine's own network use. */
const given = (own: Own, watch: Watch, record: string) => [
  // As root (in a container) the browser engine's own sandbox cannot start: it is turned off for this run only.
  ...(process.getuid?.() === 0 ? ["--no-sandbox"] : []), `--user-data-dir=${own.data}`, `--proxy-server=http://127.0.0.1:${watch.port}`, `--log-net-log=${record}`, "--net-log-capture-mode=Everything",
];

/** Starts Slide Builder in its window, ready to answer the page's calls. */
export async function open(own: Own, watch: Watch): Promise<Running> {
  const netLog = join(own.at, `net-log-${++starts}.json`);
  const app = await _electron.launch({ executablePath: electronPath, args: [...given(own, watch, netLog), program.folder], env: { ...process.env, ELECTRON_ENABLE_LOGGING: "1" } });
  const errors: string[] = [], page = await app.firstWindow();
  page.on("pageerror", error => errors.push(`page error: ${error.message}`));
  await page.waitForFunction(name => name in window && document.querySelector("h1") !== null, GLOBAL);
  return { app, page, pid: app.process().pid!, errors, netLog };
}
/** The courses the open program lists, asked for as its page asks. */
const listed = (running: Running) => running.page.evaluate(name => (window as unknown as Record<string, PageBridge>)[name].slideList(), GLOBAL);

/**
 * Runs the program with a command from start to end. `windows` is every window it made or showed, written down from
 * inside the program by a script of this run's own; `asked` is what left it, in the engine's own record.
 */
async function command(own: Own, watch: Watch, words: string[], wait = 60_000): Promise<{ code: number; out: string; windows: string[]; asked: string[] }> {
  const name = `run-${++starts}`, record = join(own.at, `net-log-${starts}.json`), seen = join(own.at, `${name}-windows.txt`), script = join(own.at, `${name}.cjs`);
  writeFileSync(script, `const { app } = require("electron"), { appendFileSync } = require("node:fs");\napp.on("browser-window-created", (_event, window) => { appendFileSync(${JSON.stringify(seen)}, "made\\n"); window.on("show", () => appendFileSync(${JSON.stringify(seen)}, "shown\\n")); });\n`);
  const done = await run(electronPath, [...given(own, watch, record), "-r", script, program.folder, ...words], { wait });
  const { network, addresses } = existsSync(record) ? readNetLog(record) : { network: [], addresses: [] };
  return { ...done, windows: existsSync(seen) ? readFileSync(seen, "utf8").trim().split("\n") : [], asked: [...network, ...addresses] };
}

const sha256 = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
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
async function addingWithNoWindow(work: string, watch: Watch) {
  const own = ownPlaces(work, "adding a course"), file = join(own.at, "A course from someone else.slide-course.zip"), into = join(own.at, "the result");
  const course = await writeCourseFile(file, "Planning a team meeting"), result = () => JSON.parse(readFileSync(join(into, "add-course-file.json"), "utf8")) as Record<string, unknown>;
  const kept = () => existsSync(join(own.courses, "Slide courses")) ? readdirSync(join(own.courses, "Slide courses")) : [];

  await step("--add-course-file: a course is added where Slide Builder was never opened, no window is made, and the code is 0", async () => {
    const done = await command(own, watch, ["--add-course-file", file, into]);
    same(done.code, 0, `the code: ${done.out.slice(-1500)}`);
    same(result(), { added: true, title: course.title, id: course.id, notes: [] }, "the result says which course it is");
    same([kept(), done.windows, done.asked, watch.asked], [[course.id], [], [], []], "the course is in the courses folder; no window was made, and nothing was asked of the network");
  });

  await step("the course is in the list, with its files, when Slide Builder is opened", async () => {
    const running = await open(own, watch), { courses } = await listed(running);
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
    same((await listed(running)).courses.length, 1, "nothing was added");

    // A person who starts it again gets their window, as before.
    const again = await run(electronPath, [...given(own, watch, join(own.at, "second-start.json")), program.folder], { wait: 30_000 });
    same(again.code, 0, `the second start ends by itself: ${again.out.slice(-300)}`);
    same(await until(seen, now => now.shown > 0, "the window came back"), { starts: [{ quiet: true }, null], shown: 1, visible: [true] }, "an ordinary second start shows the one window");
    await quit(running);
    same([readNetLog(running.netLog).network, readNetLog(running.netLog).addresses, running.errors], [[], [], []], "nothing left the program, and its page had no error");
  });

  await step("--add-course-file: with a file or a folder left out it says what it needs, opens nothing and ends with code 2", async () => {
    for (const words of [["--add-course-file"], ["--add-course-file", file]]) {
      const done = await command(own, watch, words);
      ok(done.code === 2 && done.out.includes("--add-course-file needs a course file, and then a folder for the result"), `code ${done.code}: ${done.out.slice(-400)}`);
      same(done.windows, [], "no window was made");
    }
    same(kept(), [course.id], "nothing was added");
  });
}

/** Every step of the main process's side, each with folders of its own under `work`. */
export async function mainSide({ work, watch }: { work: string; watch: Watch }): Promise<void> {
  await addingWithNoWindow(work, watch);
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
