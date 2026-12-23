/**
 * The end-to-end run: the REAL application, started as a person starts it, from an empty courses folder to a published
 * course, by keyboard. Each step is numbered and says what it proved. Run it with: npm run desktop:test
 * (desktop/scripts/e2e.mjs builds the application first and gives it a screen on a computer that has none).
 */
import { createHash } from "node:crypto";
import { chmodSync, copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, utimesSync, watch as watchFolder, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { zipFile, zipFiles } from "../../main/zip-read.ts";
import { sampleFile } from "../../../tests/course-sample.ts";
import {
  answer, axe, axePath, axeResults, controls, desktop, electronPath, fitsItsWindow, focus, heading, keys, makePhotograph, menu, netLogEntries, notFound, ok, quit, readNetLog, refusingProxy, repo, report, run, same, start,
  stateOf, status, step, stepCount, system, until, within, type Places, type Running,
} from "./harness.ts";

const work = mkdtempSync(join(tmpdir(), "course-builder-e2e-"));
const places: Places = { work, data: join(work, "application data"), courses: join(work, "Documents", "Course Builder") };
mkdirSync(places.data, { recursive: true });
// The application keeps courses in Documents/Course Builder. The run gives it a Documents folder of its own.
const settings = join(places.data, "settings.json");
writeFileSync(settings, JSON.stringify({ coursesFolder: places.courses }));
const shots = process.env.SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
/** A picture of the window as it is drawn, taken by the application itself, so larger text shows as a person sees it. */
const picture = async (app: Running, name: string) => {
  if (!shots) return;
  const png = await app.app.evaluate(async ({ BrowserWindow }) => (await BrowserWindow.getAllWindows()[0].webContents.capturePage()).toPNG().toString("base64"));
  writeFileSync(join(shots, `${name}.png`), Buffer.from(png, "base64"));
};

const TITLE = "Meeting a new colleague";
const photograph = makePhotograph(join(work, "mine", "Field at the edge of town.png"));
const recording = join(work, "mine", "A welcome in my own voice.mp3");
// The author's own recording: a real MP3 file, here a copy of one of the program's short recordings under another name.
const shortest = readdirSync(join(repo, "public/equity-toolkit-player/audio")).filter(name => name.endsWith(".mp3")).map(name => join(repo, "public/equity-toolkit-player/audio", name)).sort((a, b) => statSync(a).size - statSync(b).size)[0];
copyFileSync(shortest, recording);
const TRANSCRIPT = "Welcome. In this short lesson you will meet a new colleague, learn what they need in their first week, and choose one thing to do for them.";

const watch = await refusingProxy();
let app: Running | undefined;
let failed: unknown;
let launched = 0;
/** What the last step counted in every run's network record, with what the proxy was asked for. Not known until that step has run. */
let outbound: number | undefined;
const begin = async () => { launched++; return start(places, watch); };
/** A run of the application with folders of its own, beside the main run's: its network record is read with the others. */
const beginIn = async (own: Places, more: string[] = []) => { launched++; return start(own, watch, more); };
const placesFor = (name: string, courses = join(work, name, "Documents", "Course Builder")): Places => {
  const own: Places = { work, data: join(work, name, "application data"), courses };
  mkdirSync(own.data, { recursive: true });
  writeFileSync(join(own.data, "settings.json"), JSON.stringify({ coursesFolder: own.courses }));
  return own;
};
const gone = (running: Running) => new Promise<void>(done => { if (running.app.process().exitCode !== null) done(); else running.app.process().once("exit", () => done()); });
try {
  // ---- First start ---------------------------------------------------------------------------------------------------
  app = await step("the application starts in a window of its own, named Course Builder", async () => {
    const running = await begin();
    same(await running.page.title(), "Course Builder", "the window's title");
    same(await running.app.evaluate(({ app: electron }) => [electron.getName(), electron.getVersion()]), ["Course Builder", "0.1.0"], "the application's name and version");
    same(await running.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length), 1, "one window");
    same(await running.page.locator("h1").innerText(), "Course Builder", "the page's heading");
    ok((await running.page.locator(".course-builder").innerText()).includes("No course is kept here yet."), "an empty courses folder says so");
    return running;
  });
  const page = () => app!.page;

  await step("the page has no Node, no Electron, and only the bridge's calls", async () => {
    const seen = await page().evaluate(() => {
      const bridge = (window as unknown as { courseBuilderDesktop?: Record<string, unknown> }).courseBuilderDesktop ?? {};
      return { node: [typeof (window as unknown as { require: unknown }).require, typeof (window as unknown as { process: unknown }).process, typeof (window as unknown as { module: unknown }).module, typeof (window as unknown as { Buffer: unknown }).Buffer],
        origin: location.origin, secure: isSecureContext, subtle: typeof crypto.subtle?.digest, compression: typeof CompressionStream, bridge: Object.keys(bridge).sort(), kinds: [...new Set(Object.values(bridge).map(value => typeof value))] };
    });
    same(seen.node, ["undefined", "undefined", "undefined", "undefined"], "no Node in the page");
    same([seen.origin, seen.secure, seen.subtle, seen.compression], ["course-builder://app", true, "function", "function"], "the application's own secure address");
    const { CALLS } = await import("../../shared/bridge.ts");
    same(seen.bridge, [...CALLS, "listen"].sort(), "the bridge offers exactly its listed calls");
    same(seen.kinds, ["function"], "the bridge is calls only");
  });

  await step("the window is isolated and sandboxed, with web security on and no Node integration", async () => {
    const preferences = await app!.app.evaluate(({ BrowserWindow }) => {
      const window = BrowserWindow.getAllWindows()[0];
      // What the window was really made with, as Electron itself reports it (the call is Electron's own, though not in its typings).
      const now = (window.webContents as unknown as { getLastWebPreferences(): Record<string, unknown> }).getLastWebPreferences();
      return { contextIsolation: now.contextIsolation, sandbox: now.sandbox, nodeIntegration: now.nodeIntegration, nodeIntegrationInSubFrames: now.nodeIntegrationInSubFrames, nodeIntegrationInWorker: now.nodeIntegrationInWorker, webSecurity: now.webSecurity, allowRunningInsecureContent: now.allowRunningInsecureContent, webviewTag: now.webviewTag, url: window.webContents.getURL() };
    });
    same(preferences, { contextIsolation: true, sandbox: true, nodeIntegration: false, nodeIntegrationInSubFrames: false, nodeIntegrationInWorker: false, webSecurity: true, allowRunningInsecureContent: false, webviewTag: false, url: "course-builder://app/" }, "the window's settings");
  });

  await step("the page's policy lets it load nothing from outside, and says so when something tries", async () => {
    const tried = await page().evaluate(async () => {
      const blocked: string[] = [];
      addEventListener("securitypolicyviolation", event => blocked.push(`${event.violatedDirective} ${event.blockedURI}`));
      const fetched = await fetch("https://example.com/outside.json").then(() => "fetched", () => "refused");
      const image = await new Promise<string>(done => { const img = new Image(); img.onload = () => done("loaded"); img.onerror = () => done("refused"); img.src = "https://example.com/outside.png"; });
      const script = await new Promise<string>(done => { const tag = document.createElement("script"); tag.onload = () => done("ran"); tag.onerror = () => done("refused"); tag.src = "https://example.com/outside.js"; document.head.append(tag); });
      const inline = (() => { const tag = document.createElement("script"); tag.textContent = "window.inlineRan = true"; document.head.append(tag); return (window as unknown as { inlineRan?: boolean }).inlineRan ? "ran" : "refused"; })();
      let evaluated = "refused";
      try { evaluated = String(new Function("return 'ran'")()); } catch { /* refused */ }
      const socket = await new Promise<string>(done => { try { const ws = new WebSocket("wss://example.com/"); ws.onopen = () => done("opened"); ws.onerror = () => done("refused"); } catch { done("refused"); } });
      await new Promise(done => setTimeout(done, 200));
      const policy = (await fetch("/")).headers.get("content-security-policy") ?? "";
      return { fetched, image, script, inline, evaluated, socket, blocked: blocked.length, policy };
    });
    same([tried.fetched, tried.image, tried.script, tried.inline, tried.evaluated, tried.socket], ["refused", "refused", "refused", "refused", "refused", "refused"], "each way out is refused");
    ok(tried.blocked >= 5, `the policy reported the refusals (${tried.blocked})`);
    ok(tried.policy.startsWith("default-src 'none'; script-src 'self';"), `the page is served with its policy: ${tried.policy}`);
  });

  await step("a link to another address opens in the person's own browser, and only http or https; no new window opens", async () => {
    await page().evaluate(() => { window.open("https://dsd.peopleaccessculture.com/learn"); window.open("file:///etc/passwd"); window.open("javascript:alert(1)"); window.open("ms-settings:privacy"); });
    await until(async () => (await system(app!)).external, list => list.length === 1, "the https link was handed to the system");
    same((await system(app!)).external, ["https://dsd.peopleaccessculture.com/learn"], "only the https link was handed on");
    same(await app!.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length), 1, "no new window");
    same(await page().evaluate(() => fetch("/../../../../etc/passwd").then(response => response.status)), 404, "an address above the application's folder gives nothing");
    same(await page().evaluate(() => fetch("/..%2f..%2fetc%2fpasswd").then(response => response.status)), 400, "nor does one spelled in percent signs");
    same(await page().evaluate(() => fetch("/", { method: "POST" }).then(response => response.status, () => 0)), 405, "the address is for reading only");
    // What those tries wrote to the console is expected; anything after this is not.
    app!.errors.length = 0;
  });

  await step("screen: Your courses, with none kept (axe)", async () => { await axe(page(), "Your courses, empty"); await picture(app!, "01-your-courses-empty"); });

  // ---- Writing a course by keyboard only ---------------------------------------------------------------------------
  const kb = keys(page());
  await step("keyboard: a course is started from its title", async () => {
    await kb.fill("Course title", TITLE);
    await kb.press("Enter");
    await until(() => status(page()), words => words === `Started “${TITLE}”.`, "the course was started");
    same(await heading(page()), ["Course details", "Lessons and sections"], "the course opens at its details");
  });

  await step("keyboard: the course details are written", async () => {
    await kb.fill("Summary", "What a new colleague needs in their first week, and one thing you can do.");
    await kb.fill("Paragraph 1", "For anyone who works beside someone new to the team.");
    await kb.fill("Outcome 1", "Name one thing a new colleague needs in their first week.");
    await kb.tabTo("One DSD");
    same((await focus(page())).checked, true, "a course is for One DSD until its author says otherwise");
  });

  await step("screen: course details (axe)", async () => { await axe(page(), "Course details and lessons"); await picture(app!, "02-course-details"); });

  await step("keyboard: lesson 1 is opened, named and written", async () => {
    await kb.push("Open lesson 1, Lesson 1");
    await until(() => heading(page()), found => found[0] === "Lesson 1: Lesson 1", "the lesson opened");
    await kb.fill("Lesson title", "Their first week");
    await kb.fill("Minutes it takes", "4");
    await kb.fill("Heading (optional)", "What a first week is like");
    await kb.fill("Paragraph 1", "A new colleague is learning names, places and habits all at once. Small kindnesses matter more than a long welcome.");
  });

  await step("keyboard: a Photograph block is added from the list of blocks", async () => {
    await kb.push("Add a block at the end");
    await page().locator("dialog[open] h2", { hasText: "Add a block" }).waitFor();
    await axe(page(), "Add a block");
    await kb.fill("Find a block", "photograph");
    await kb.push(/^Photograph/);
    await until(() => status(page()), words => words === "Photograph added as block 2.", "the block was added");
    same((await focus(page())).name, "Add your own photograph", "the keyboard is at the new block's first field");
  });


  await step("keyboard: a photograph of the author's own is chosen in the system's Open window, described and placed", async () => {
    await kb.chooseFiles("Add your own photograph", [photograph]);
    await until(() => status(page()), words => words === "“Field at the edge of town.png” is ready, 1600 by 1000 pixels. Write its description to place it.", "the photograph was readied");
    same((await focus(page())).name, "Description of the photograph, for people who cannot see it", "the keyboard is in the description");
    await axe(page(), "Describe the photograph");
    await kb.write("A field at the edge of town under a wide sky.");
    await kb.push("Place the photograph");
    await until(() => page().locator("dialog[open]").count(), open => open === 0, "the description window closed");
    await until(() => page().locator(".cb-status").first().innerText(), words => /Field at the edge of town/.test(words), "the photograph was placed");
  });

  await step("keyboard: a Recording block is added, with a recording of the author's own and its transcript", async () => {
    await kb.push("Add a block at the end");
    await kb.fill("Find a block", "recording");
    await kb.push(/^Recording with transcript/);
    await until(() => status(page()), words => words === "Recording with transcript added as block 3.", "the block was added");
    await kb.chooseFiles("Add your own recording", [recording]);
    await until(() => status(page()), words => /^Your recording “A welcome in my own voice.mp3” is added: \d+ seconds\. Write the exact words spoken in the transcript\.$/.test(words), "the recording was added");
    same((await focus(page())).name, "Transcript paragraph 1", "the keyboard is in the transcript");
    await kb.write(TRANSCRIPT);
    await kb.fill("Name of the recording", "A welcome", { back: true });
  });

  await step("screen: a lesson with its blocks (axe)", async () => { await axe(page(), "Lesson editor"); await picture(app!, "03-lesson"); });

  await step("keyboard: a second lesson is added and written, with a question a learner answers", async () => {
    await kb.push("Course details and lessons", { back: true });
    await until(() => heading(page()), found => found[0] === "Course details", "the course details opened");
    await kb.push("Add a lesson here, at the end of the section “Lessons”");
    await page().locator("dialog[open] h2", { hasText: "Add a lesson" }).waitFor();
    await axe(page(), "Add a lesson");
    await kb.write("One thing you can do");
    await kb.push("Add the lesson");
    await until(() => status(page()), words => words === "Lesson 2 added: “One thing you can do”, in “Lessons”, with 1 block.", "the lesson was added");
    await kb.push("Open lesson 2, One thing you can do");
    await kb.fill("Minutes it takes", "3");
    await kb.fill("Heading (optional)", "Choose one small thing");
    await kb.fill("Paragraph 1", "Pick one thing from this lesson and do it this week. It does not need to be large to matter.");
    await kb.push("Add a block at the end");
    await kb.fill("Find a block", "question");
    await kb.push(/^Question with feedback/);
    await until(() => status(page()), words => words === "Question with feedback added as block 2.", "the question was added");
    await kb.fill("Question", "A new colleague looks lost at the end of their first day. What helps most?");
    await kb.fill("Answer", "Ask what they still need, and show them where to find it.", { next: true });
    await kb.fill("Answer", "Leave them to work it out, as everyone has to.", { next: true });
    await kb.fill("Feedback for the answer that fits", "Yes. A short question at the right moment saves a new colleague hours.");
    await kb.fill("Feedback for any other answer", "Most people do work it out, but slowly, and some stop asking. A short question helps.");
    await axe(page(), "Lesson editor, with a question");
  });
  // ---- Courses are files ---------------------------------------------------------------------------------------------
  const courseFolders = () => existsSync(join(places.courses, "Courses")) ? readdirSync(join(places.courses, "Courses")) : [];
  const everyFile = (folder: string): string[] => existsSync(folder) ? readdirSync(folder, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? everyFile(join(folder, entry.name)).map(name => `${entry.name}/${name}`) : [entry.name]) : [];
  const kept = (id: string) => JSON.parse(readFileSync(join(places.courses, "Courses", id, "course.json"), "utf8")) as { title: string; file: { course: { title: string; lessons: { title: string; blocks: Record<string, unknown>[] }[] } } };

  const id = await step("keyboard: the course is closed, and it is a folder of ordinary files in Documents/Course Builder", async () => {
    await kb.push("Close this course", { back: true });
    await until(() => status(page()), words => words === `“${TITLE}” is kept in Your courses.`, "the course was kept and closed");
    same(courseFolders().length, 1, "one course folder");
    const course = courseFolders()[0];
    const files = everyFile(join(places.courses, "Courses", course));
    ok(files.includes("course.json"), `the course is a file: ${files.join(", ")}`);
    same(files.filter(name => name.startsWith("files/")).length, 2, `the photograph and the recording are files beside it: ${files.join(", ")}`);
    same(files.filter(name => name.endsWith(".tmp")), [], "no half-written file is left");
    const now = kept(course);
    same([now.title, now.file.course.lessons[0].title, now.file.course.lessons[0].blocks.length], [TITLE, "Their first week", 3], "what the file holds");
    ok(JSON.stringify(now).includes(TRANSCRIPT), "the transcript is in the file");
    // The recording on disk is the author's recording, byte for byte.
    const audio = files.find(name => name.startsWith("files/") && name.endsWith(".mp3"));
    ok(audio && readFileSync(join(places.courses, "Courses", course, audio)).equals(readFileSync(recording)), "the recording is kept as it was given");
    return course;
  });

  // ---- Versions --------------------------------------------------------------------------------------------------------
  await step("keyboard: a version is kept under a name", async () => {
    await kb.push(`Versions of ${TITLE}`);
    await page().locator("dialog[open] h2", { hasText: `Versions of “${TITLE}”` }).waitFor();
    same((await focus(page())).name, "Name for this version (optional)", "the keyboard is in the name");
    await kb.write("Before the rewrite");
    await kb.press("Enter");
    await until(() => status(page()), words => words.startsWith("Version kept: “Before the rewrite”, "), "the version was kept");
    same(everyFile(join(places.courses, "Courses", id, "versions")).length, 2, "the version is a file in the course's versions folder");
  });
  await step("screen: versions of a course (axe)", async () => { await axe(page(), "Versions"); await picture(app!, "04-versions"); });

  await step("keyboard: the course is changed after the version was kept", async () => {
    await kb.press("Escape");
    await until(() => page().locator("dialog[open]").count(), open => open === 0, "the versions window closed");
    await kb.push(`Open ${TITLE}`, { back: true });
    await kb.push("Open lesson 1, Their first week");
    await kb.fill("Heading (optional)", "A heading written later");
    await page().getByText(/^Draft kept on this computer at /).waitFor();
    await kb.push("Close this course", { back: true });
    await until(() => status(page()), words => words === `“${TITLE}” is kept in Your courses.`, "the course was kept and closed");
    ok(JSON.stringify(kept(id)).includes("A heading written later"), "the change is in the file");
  });

  await step("keyboard: the named version is restored, and the course is as it was then", async () => {
    await kb.push(`Versions of ${TITLE}`);
    await kb.push(/^Restore Before the rewrite, /);
    await until(() => status(page()), words => words.startsWith("Restored “Before the rewrite”, ") && words.endsWith("The course as it was is kept as a version; Undo the restore brings it back."), "the version was restored");
    const now = JSON.stringify(kept(id));
    ok(now.includes("What a first week is like") && !now.includes("A heading written later"), "the file holds the course as it was when the version was kept");
    ok(everyFile(join(places.courses, "Courses", id, "versions")).length >= 3, "the course as it was before the restore is kept as a version too");
    await kb.press("Escape");
  });

  // ---- A crash, and starting again -------------------------------------------------------------------------------------
  // The application is stopped here once the save has finished, with a half-written file from an earlier save put
  // beside the course by hand. Stopping it for real while a save is under way is further down ("stopped dead").
  await step("a crash just after a save, with a half-written file an earlier save left beside the course: the last kept copy opens, and the half-written file is cleared away", async () => {
    await kb.push(`Open ${TITLE}`, { back: true });
    await kb.push("Open lesson 1, Their first week");
    await kb.fill("Heading (optional)", "Typed just before the power went");
    const folder = join(places.courses, "Courses", id);
    // Nothing is pressed to save: a moment after the typing stops, the change is in the course's file.
    await until(() => readFileSync(join(folder, "course.json"), "utf8"), text => text.includes("Typed just before the power went"), "the change was kept without being asked");
    await page().getByText(/^Draft kept on this computer at /).waitFor();
    const good = readFileSync(join(folder, "course.json"));
    // What a save cut short leaves behind: a temporary file beside the course, never the course's own file.
    const half = good.subarray(0, Math.floor(good.length / 2));
    writeFileSync(join(folder, "course.json.0123456789ab.tmp"), half);
    const long = new Date(Date.now() - 20 * 60 * 1000);
    utimesSync(join(folder, "course.json.0123456789ab.tmp"), long, long);
    process.kill(app!.pid, "SIGKILL");
    await new Promise<void>(done => app!.app.process().once("exit", () => done()));
    await app!.app.close().catch(() => undefined);
    ok(readFileSync(join(folder, "course.json")).equals(good), "the course's file is whole after the crash");
    app = await begin();
    await until(() => status(page()), words => words.includes("One unfinished save from an earlier run was cleared away; every course is as it was last kept."), "the application said what it cleared away");
    same(everyFile(folder).filter(name => name.endsWith(".tmp")), [], "the half-written file is gone");
    ok(readFileSync(join(folder, "course.json")).equals(good), "the course's file is the last kept copy");
    same(await page().getByRole("button", { name: `Open ${TITLE}`, exact: true }).count(), 1, "the course is in Your courses");
  });

  await step("the window's size and place, and the text size, are remembered; what was typed just before quitting is kept", async () => {
    const kb2 = keys(page());
    await kb2.push(`Open ${TITLE}`);
    await kb2.push("Open lesson 1, Their first week");
    await app!.app.evaluate(({ BrowserWindow }) => { BrowserWindow.getAllWindows()[0].setBounds({ x: 60, y: 40, width: 1180, height: 860 }); });
    await menu(app!, "View", "Larger text");
    await until(() => app!.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.getZoomFactor()), factor => Math.abs(factor - 1.1) < 0.001, "the text is one step larger");
    await kb2.fill("Heading (optional)", "Typed just before quitting");
    // No wait for the draft to be kept: quitting keeps it.
    await quit(app!);
    ok(readFileSync(join(places.courses, "Courses", id, "course.json"), "utf8").includes("Typed just before quitting"), "quitting kept the open course");
    app = await begin();
    const now = await app.app.evaluate(({ BrowserWindow }) => { const window = BrowserWindow.getAllWindows()[0]; return { bounds: window.getBounds(), zoom: window.webContents.getZoomFactor() }; });
    same(now.bounds, { x: 60, y: 40, width: 1180, height: 860 }, "the window is where it was, at the size it was");
    ok(Math.abs(now.zoom - 1.1) < 0.001, `the text size is as it was (${now.zoom})`);
    await menu(app, "View", "Actual size");
    await until(() => app!.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.getZoomFactor()), factor => factor === 1, "the text is its actual size again");
  });

  // ---- After starting again: everything is found ---------------------------------------------------------------------
  let kb2 = keys(page());
  await step("after quitting and starting again, the course, its photograph, its recording and its versions are all found", async () => {
    await kb2.push(`Versions of ${TITLE}`);
    const versions = await page().locator("dialog[open]").innerText();
    ok(versions.includes("Before the rewrite") && /Kept versions \((\d+)\)/.test(versions) && Number(/Kept versions \((\d+)\)/.exec(versions)![1]) >= 3, `the versions are there: ${versions.slice(0, 300)}`);
    await kb2.press("Escape");
    await kb2.push(`Open ${TITLE}`, { back: true });
    await kb2.push("Open lesson 1, Their first week");
    same((await kb2.tabTo("Heading (optional)")).value, "Typed just before quitting", "the last thing typed");
    same((await kb2.tabTo("Description of the photograph, for people who cannot see it")).value, "A field at the edge of town under a wide sky.", "the photograph's description");
    same((await kb2.tabTo("Name of the recording")).value, "A welcome", "the recording's name");
    same((await kb2.tabTo("Transcript paragraph 1")).value, TRANSCRIPT, "the transcript");
    // The photograph is drawn from its file in the courses folder.
    const shown = await page().evaluate(async () => Promise.all([...document.querySelectorAll<HTMLImageElement>("#cb-main img")].map(async img => { if (!img.complete) await new Promise(done => { img.onload = img.onerror = done; }); return { from: new URL(img.src).protocol, width: img.naturalWidth }; })));
    ok(shown.length >= 1 && shown.every(img => img.width > 0), `the photograph is drawn: ${JSON.stringify(shown)}`);
  });

  await step("screen: Files, with the author's own photograph and recording (axe)", async () => {
    await kb2.push("Files", { back: true });
    await until(() => heading(page()), found => found[0] === "Files", "the Files screen opened");
    const words = await page().locator("#cb-main").innerText();
    ok(words.includes("2 files") && words.includes("A welcome in my own voice.mp3") && words.includes("Field at the edge of town.png"), `both files are listed: ${words.slice(0, 400)}`);
    await axe(page(), "Files");
    await picture(app!, "05-files");
  });

  // ---- Preview ---------------------------------------------------------------------------------------------------------
  // The frame is made again whenever what it shows changes, so it is looked for afresh each time.
  // The preview's own frame, by its address (preview.html?v=...). The builder also draws each lesson for a moment in a
  // frame kept off screen, to measure contrast (preview.html?measure=...#lesson-N): that one is 1280 pixels wide, holds
  // the same lesson and is gone a tenth of a second later, so it must never be taken for the preview.
  const player = async (hash = "") => { const frame = await until(() => page().frames().find(one => one.url().includes("/preview.html?v=") && one.url().endsWith(hash) && !one.isDetached()), Boolean, `the preview has a frame${hash ? ` at ${hash}` : ""}`); return frame!; };
  const previewed = async (width: number, name: string) => {
    await page().locator(`iframe[title="Preview at ${name} width"]`).waitFor();
    await until(async () => (await player("#lesson-1")).evaluate(() => window.innerWidth).catch(() => 0), got => got === width, `the preview is ${width} pixels wide`);
    const frame = await player("#lesson-1");
    await frame.locator("h1", { hasText: "Their first week" }).waitFor();
    same(await frame.locator(".learning-block").count(), 3, "the lesson's three blocks are drawn");
    const image = frame.locator("#view img").first();
    await image.scrollIntoViewIfNeeded();
    ok(await image.evaluate(async (img: HTMLImageElement) => { if (!img.complete) await new Promise(done => { img.onload = img.onerror = done; }); return img.naturalWidth > 0; }), "the author's photograph is drawn in the preview");
    same(await image.getAttribute("alt"), "A field at the edge of town under a wide sky.", "with its description");
    ok(await frame.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), "nothing in the preview scrolls sideways");
    return frame;
  };
  /** The kinds of block in the courses this run previews lesson by lesson and publishes. */
  const kindsShown = new Set<string>();
  /**
   * Every lesson of the open course, shown in the preview at one width. Each is drawn by the application's own course
   * player with its heading, every one of its blocks and every picture; nothing is wider than the frame; and nothing
   * was refused by the preview's policy or went wrong in its scripts.
   */
  const everyLesson = async (width: number, name: "desktop" | "phone", course: string, blocks: number[]) => {
    await page().locator('[data-view="preview"]').click();
    await until(() => heading(page()), found => found[0] === "Preview", "the preview opened");
    await page().locator(`input[name="cb-device"][value="${name}"]`).check();
    const lessons = (await page().locator("#cb-preview-shown option").allInnerTexts()).slice(1);
    same(lessons.length, blocks.length, `the preview offers each lesson of ${course}`);
    const plain = (words: string) => words.toLowerCase().replace(/[^a-z0-9]+/g, "");
    let pictures = 0;
    for (const [n, label] of lessons.entries()) {
      app!.errors.length = 0;
      await page().locator("#cb-preview-shown").selectOption({ index: n + 1 });
      await page().locator(`iframe[title="Preview at ${name} width"]`).waitFor();
      await until(async () => (await player(`#lesson-${n + 1}`)).evaluate(() => window.innerWidth).catch(() => 0), got => got === width, `lesson ${n + 1} of ${course} is shown ${width} pixels wide`);
      const frame = await player(`#lesson-${n + 1}`);
      await until(() => frame.locator("#view h1").first().innerText().catch(() => ""), words => plain(words) !== "" && plain(label).includes(plain(words)), `lesson ${n + 1} of ${course} is drawn under its title (${label})`);
      const seen = await frame.evaluate(async () => {
        const images = [...document.querySelectorAll<HTMLImageElement>("#view img")];
        // A picture below the fold is read only when it is scrolled to: here each is asked for now.
        await Promise.all(images.map(img => { img.loading = "eager"; return img.complete ? undefined : new Promise(done => { img.onload = img.onerror = done; setTimeout(done, 15000); }); }));
        return { blocks: document.querySelectorAll("#view .learning-block").length, images: images.length, broken: images.filter(img => !img.naturalWidth).map(img => img.currentSrc || img.src), sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      });
      same(seen.blocks, blocks[n], `every block of lesson ${n + 1} of ${course} is drawn at ${name} width`);
      same(seen.broken, [], `every picture in lesson ${n + 1} of ${course} is drawn at ${name} width`);
      ok(seen.sideways <= 1, `lesson ${n + 1} of ${course} scrolls sideways by ${seen.sideways} pixels at ${name} width`);
      same(app!.errors, [], `nothing was refused and nothing went wrong while lesson ${n + 1} of ${course} was drawn at ${name} width`);
      await axe(page(), `Preview of ${course}, lesson ${n + 1}, at ${name} width`);
      pictures += seen.images;
    }
    return { lessons: lessons.length, blocks: blocks.reduce((sum, count) => sum + count, 0), pictures };
  };
  await step("preview inside the application at desktop width: the lesson as a learner sees it, with the recording playing", async () => {
    await kb2.push("Preview", { back: true });
    await until(() => heading(page()), found => found[0] === "Preview", "the preview opened");
    ok((await page().locator(".cb-preview").innerText()).includes("as a learner sees it in One DSD"), "the preview says which application it is for");
    // The cover first, then the first lesson, chosen with the keyboard.
    await kb2.tabTo("Show");
    await kb2.press("Home");
    const cover = await player("#overview");
    await cover.locator("#outline").waitFor();
    ok((await cover.locator("#view").innerText()).includes(TITLE), "the cover shows the course's title");
    await axe(page(), "Preview of the cover");
    await kb2.press("ArrowDown");
    const lesson = await previewed(1280, "desktop");
    same(await lesson.locator(".brand small").innerText(), "As a learner sees it, for One DSD", "the preview's own header names the application");
    const rec = lesson.locator(".rec").first();
    await rec.locator(".rec-play").click();
    await rec.locator(".rec-play", { hasText: "Pause" }).waitFor();
    const seconds = await rec.locator("audio").evaluate((audio: HTMLAudioElement) => new Promise<number>((done, fail) => { const check = () => { if (audio.currentTime > 0) done(audio.duration); }; audio.addEventListener("timeupdate", check); check(); setTimeout(() => fail(new Error("The recording did not play.")), 10000); }));
    ok(seconds > 5, `the recording plays at its length (${seconds} seconds)`);
    await rec.locator(".rec-play").click();
    await axe(page(), "Preview at desktop width");
    await picture(app!, "06-preview-desktop");
  });
  await step("preview inside the application at phone width", async () => {
    await kb2.tabTo("Desktop 1280 pixels");
    await kb2.press("ArrowDown", 2);
    same((await focus(page())).name, "Phone 390 pixels", "the arrow keys move between widths");
    await previewed(390, "phone");
    await axe(page(), "Preview at phone width");
    await picture(app!, "07-preview-phone");
  });
  await step("the preview runs no script or style written into its page and no handler written on a tag; its own scripts and style are files of the application", async () => {
    const frame = await player("#lesson-1");
    const tried = await frame.evaluate(async () => {
      const blocked: string[] = [];
      addEventListener("securitypolicyviolation", event => blocked.push(event.violatedDirective));
      const win = window as unknown as { ran: string[] };
      win.ran = [];
      // A request of the preview's own.
      const fetched = await fetch("/media.json").then(() => "fetched", () => "refused");
      // What words in a course could try, if one ever reached the page as markup.
      const script = document.createElement("script");
      script.textContent = "window.ran.push('a script written into the page')";
      document.head.append(script);
      const holder = document.createElement("div");
      holder.innerHTML = '<img src="/not-there.png" onerror="window.ran.push(\'a handler on a picture\')"><button type="button" id="e2e-press" onclick="window.ran.push(\'a handler on a button\')">x</button><a id="e2e-link" href="javascript:window.ran.push(\'a script in a link\')">y</a>';
      document.body.append(holder);
      (holder.querySelector("#e2e-press") as HTMLButtonElement).click();
      (holder.querySelector("#e2e-link") as HTMLAnchorElement).click();
      const style = document.createElement("style");
      style.textContent = "body{outline:7px solid rgb(1,2,3) !important}";
      document.head.append(style);
      // The test tool's own call is let past the policy while it runs. After a wait the page is on its own, as its scripts are.
      await new Promise(done => setTimeout(done, 500));
      let evaluated = "refused";
      try { evaluated = String(new Function("return 'ran'")()); } catch { /* refused */ }
      const outline = getComputedStyle(document.body).outlineColor;
      holder.remove(); script.remove(); style.remove();
      return { ran: win.ran, blocked, evaluated, fetched, outline, scripts: [...document.scripts].map(one => one.getAttribute("src") ?? "(written in the page)"), styles: document.querySelectorAll("style").length };
    });
    same(tried.ran, [], "nothing written into the page ran");
    same([tried.evaluated, tried.fetched], ["refused", "refused"], "nor text made into code, nor a request of its own");
    ok(tried.outline !== "rgb(1, 2, 3)", "a style written into the page was not applied");
    for (const part of ["script-src-elem", "script-src-attr", "style-src-elem"]) ok(tried.blocked.includes(part), `the policy refused ${part}: ${tried.blocked.join(", ")}`);
    ok(tried.scripts.length > 0 && tried.scripts.every(src => src.startsWith("/") && src.endsWith(".js")), `every script of the preview is a file of the application: ${tried.scripts.join(", ")}`);
    ok(tried.scripts.includes("/preview-before.js") && tried.scripts.includes("/preview-after.js"), "the preview's own two scripts are files");
    same(tried.styles, 0, "and no style is written into the page");
    const policy = await page().evaluate(() => fetch("/preview.html").then(response => response.headers.get("content-security-policy") ?? ""));
    ok(policy.startsWith("default-src 'none'; script-src 'self'; style-src 'self'; style-src-attr 'unsafe-inline';") && policy.includes("connect-src 'none'") && !/script-src[^;]*unsafe/.test(policy), `the preview is served with its strict policy: ${policy}`);
    // What those tries wrote to the console is expected; anything after this is not.
    app!.errors.length = 0;
  });
  await step("a file kept with a course is data, never a page: it is not opened in the window or in a frame, and a page or a script among a course's files is not served at all", async () => {
    const photo = everyFile(join(places.courses, "Courses", id, "files")).find(name => /\.(png|webp|jpg)$/.test(name))!;
    const planted = join(places.courses, "Courses", id, "files", "page-5a1e0c2d.html");
    writeFileSync(planted, "<!doctype html><script>parent.document.title = 'changed by a planted page'</script>");
    try {
      const seen = await page().evaluate(async ([kept, plant]) => {
        const got = await fetch(kept);
        const inFrame: string[] = [];
        for (const address of [kept, plant]) {
          const frame = document.createElement("iframe");
          frame.title = "A frame made by the test";
          frame.src = address;
          document.body.append(frame);
          await new Promise(done => setTimeout(done, 700));
          try { inFrame.push(frame.contentWindow?.location.href ?? ""); } catch { inFrame.push("a page of another origin"); }
          frame.remove();
        }
        return { status: got.status, type: got.headers.get("content-type"), policy: got.headers.get("content-security-policy"), sniff: got.headers.get("x-content-type-options"), planted: (await fetch(plant)).status, inFrame, title: document.title };
      }, [`/kept/${id}/${photo}`, `/kept/${id}/page-5a1e0c2d.html`]);
      same([seen.status, seen.policy, seen.sniff], [200, "default-src 'none'; sandbox", "nosniff"], "the photograph is served as data that can do nothing");
      same(seen.planted, 404, "a page among the course's files is not served");
      same(seen.inFrame, ["about:blank", "about:blank"], "a frame pointed at either stays empty");
      same(seen.title, "Course Builder", "and the builder's page is untouched");
      same(await heading(page()), ["Preview"], "with the course still open in it");
    } finally { rmSync(planted, { force: true }); }
    app!.errors.length = 0;
  });

  // ---- Checks, find and replace, notes -----------------------------------------------------------------------------
  await step("screens: Checks, Find and replace, Notes (axe on each)", async () => {
    await kb2.push(/^Checks \(\d+\)$/, { back: true });
    await until(() => heading(page()), found => /^Checks/.test(found[0] ?? ""), "the checks opened");
    await axe(page(), "Checks");
    await picture(app!, "08-checks");
    await kb2.push("Find and replace", { back: true });
    await until(() => heading(page()), found => /^Find and replace/.test(found[0] ?? ""), "find and replace opened");
    await axe(page(), "Find and replace");
    await kb2.push("Notes", { back: true });
    await until(() => heading(page()), found => /^Notes/.test(found[0] ?? ""), "the notes opened");
    await axe(page(), "Notes");
  });

  await step("keyboard: one replacement is made in Find and replace, and one note for authors is written on a lesson", async () => {
    const file = () => readFileSync(join(places.courses, "Courses", id, "course.json"), "utf8");
    await kb2.push("Find and replace", { back: true });
    await until(() => heading(page()), found => /^Find and replace/.test(found[0] ?? ""), "find and replace opened");
    await kb2.fill("Find", "anyone who works beside");
    await until(() => page().locator(".cb-find").innerText(), words => words.includes("1 match in 1 place."), "the words were found");
    await kb2.fill("Replace with", "everyone who works beside");
    await kb2.push(/^Replace match 1: /);
    await until(() => page().locator(".cb-find").innerText(), words => words.includes("Replaced 1 match. Undo puts it back."), "the replacement was made, and said");
    await until(file, text => text.includes("For everyone who works beside someone new to the team.") && !text.includes("For anyone who works beside"), "the replacement is in the course's file");
    // A note for the people writing the course, on lesson 1.
    await kb2.push("Write", { back: true });
    await kb2.push("Course details and lessons");
    await until(() => heading(page()), found => found[0] === "Course details", "the course details opened");
    await kb2.push(/^Notes for authors: lesson 1, Their first week$/);
    await kb2.fill(/^New note on lesson 1, /, "Check the second paragraph with the team before publishing.");
    await kb2.push(/^Add the note: lesson 1, /);
    await until(() => status(page()), words => words === "Note added: lesson 1, Their first week.", "the note was added, and said");
    await until(file, text => text.includes("Check the second paragraph with the team before publishing."), "the note is in the course's file");
    await kb2.push("Notes", { back: true });
    await until(() => heading(page()), found => /^Notes/.test(found[0] ?? ""), "the notes opened");
    const notes = await page().locator(".cb-notes").innerText();
    ok(notes.includes("Check the second paragraph with the team before publishing.") && /Open notes \(1\)/.test(notes), `the note is listed as open: ${notes.slice(0, 300)}`);
    await axe(page(), "Notes, with a note");
  });

  // ---- Publishing ------------------------------------------------------------------------------------------------------
  const unzipped = async (zip: string, name: string) => { const got = await run("unzip", ["-p", zip, name]); ok(got.code === 0, `${name} is not in ${zip}`); return got.out; };
  const listed = async (zip: string) => (await run("unzip", ["-Z1", zip])).out.trim().split("\n");
  const publishedDsd = join(places.courses, "Published", TITLE);
  await step("keyboard: Publish writes the web copy, the TrainLink file and the course file into Published, and says what each is for", async () => {
    await kb2.push("Publish", { back: true });
    await page().locator("dialog[open] h2", { hasText: "Publish" }).waitFor();
    const says = await page().locator("dialog[open]").innerText();
    ok(says.includes("The web copy and the TrainLink file carry the One DSD header, Disability Services Division.") && says.includes("Every check passes."), `the Publish window: ${says.slice(0, 500)}`);
    await axe(page(), "Publish");
    await kb2.push("Publish", { next: true });
    await until(() => page().locator("dialog[open]").innerText(), words => words.includes(`Published: three files are in ${publishedDsd}.`), "the three files were published", 120000);
    same(readdirSync(publishedDsd).sort(), ["meeting-a-new-colleague-scorm12.zip", "meeting-a-new-colleague-web.zip", "meeting-a-new-colleague.course.json"], "the three files are in Published, under the course's name");
    const after = await page().locator("dialog[open]").innerText();
    for (const words of ["The web copy. Unzip it and open index.html to see the course in a browser, or put its files on any web server.", "The TrainLink file (SCORM 1.2). Add it to a learning system such as TrainLink as it is, without unzipping it.", "The course file. Keep it: it opens in Course Builder again at any time, with everything in the course. One DSD cannot show a course from this file as a page yet."]) ok(after.includes(words), `it says: ${words}`);
    ok(!/takes in/.test(after), "it does not say a website takes the course file in");
    same(everyFile(publishedDsd).filter(name => name.endsWith(".tmp")), [], "no half-written file is left");
    await axe(page(), "Publish, after publishing");
    await picture(app!, "09-published");
  });
  await step("keyboard: Open the folder shows the published files in the system's own file window", async () => {
    await kb2.push("Open the folder");
    await until(async () => (await system(app!)).opened, opened => opened.includes(publishedDsd), "the folder was handed to the system to open");
    await kb2.press("Escape");
    await until(() => page().locator("dialog[open]").count(), open => open === 0, "the Publish window closed");
  });
  await step("the published course file is a whole course: the course, its look, and the author's own files inside it", async () => {
    const file = JSON.parse(readFileSync(join(publishedDsd, "meeting-a-new-colleague.course.json"), "utf8")) as { format: string; course: { title: string; application?: string; lessons: unknown[] }; media?: Record<string, unknown> };
    same([file.format, file.course.title, file.course.lessons.length, file.course.application ?? "dsd"], ["course-builder", TITLE, 2, "dsd"], "the course in the file");
    same(Object.keys(file.media ?? {}).map(name => name.replace(/^.*\./, "")).sort(), ["mp3", "webp"], "the photograph and the recording are inside the course file");
  });
  await step("both packages carry the One DSD header and address, and the author's own files", async () => {
    for (const kind of ["web", "scorm12"]) {
      const zip = join(publishedDsd, `meeting-a-new-colleague-${kind}.zip`);
      const html = await unzipped(zip, "index.html");
      ok(html.includes("<strong>One DSD</strong> Disability Services Division") && html.includes('data-site="https://dsd.peopleaccessculture.com"'), `${kind}: the One DSD header and address`);
      const names = await listed(zip);
      same(names.filter(name => name.startsWith("course-media/in-file/")).length, 2, `${kind}: the photograph and the recording`);
      same(names.includes("imsmanifest.xml"), kind === "scorm12", `${kind}: the manifest`);
    }
  });
  const check = async (folder: string, name: string, files = "meeting-a-new-colleague") => {
    // The checker reads dist/courses/<name>-web.zip and -scorm12.zip under the repository, so the two files are lent to it.
    const lent = join(repo, "dist/courses");
    mkdirSync(lent, { recursive: true });
    const borrowed = ["web", "scorm12"].map(kind => join(lent, `desktop-e2e-${name}-${kind}.zip`));
    try {
      ["web", "scorm12"].forEach((kind, n) => copyFileSync(join(folder, `${files}-${kind}.zip`), borrowed[n]));
      const result = await run(process.execPath, [join(repo, "scripts/courses/check-packages.mjs"), `desktop-e2e-${name}`], { cwd: repo, env: { ...process.env, PLAYWRIGHT: join(desktop, "tests/e2e/browser.cjs"), AXE: axePath } });
      ok(result.code === 0, `The package checker found a problem:\n${result.out.slice(-3000)}`);
      return result.out.trim().split("\n").slice(-3).join(" | ");
    } finally { for (const file of borrowed) rmSync(file, { force: true }); }
  };
  await step("the package checker takes the whole course in both packages: the web copy, and the TrainLink file in its stand-in learning system", async () => {
    console.log(`      ${await check(publishedDsd, "dsd")}`);
  });
  /** The command line makes packages from the published course file (npm run course:export); every file in them is compared. */
  const sameAsCommandLine = async (folder: string, name: string) => {
    const lent = join(repo, "dist/courses"), mine = ["web", "scorm12"].map(kind => join(lent, `${name}-${kind}.zip`));
    const there = mine.map(file => existsSync(file));
    let files = 0;
    try {
      const exported = await run(process.execPath, [join(repo, "scripts/courses/export.ts"), join(folder, `${name}.course.json`)], { cwd: repo });
      ok(exported.code === 0, `The command line could not make the packages:\n${exported.out.slice(-2000)}`);
      for (const [n, kind] of ["web", "scorm12"].entries()) {
        const a = join(work, `compare-app-${kind}`), b = join(work, `compare-cli-${kind}`);
        for (const [zip, into] of [[join(folder, `${name}-${kind}.zip`), a], [mine[n], b]]) { rmSync(into, { recursive: true, force: true }); mkdirSync(into, { recursive: true }); ok((await run("unzip", ["-q", zip, "-d", into])).code === 0, `${zip} did not unzip`); }
        const names = everyFile(b).sort();
        same(everyFile(a).sort(), names, `${kind}: the same files`);
        for (const file of names) { ok(readFileSync(join(a, file)).equals(readFileSync(join(b, file))), `${kind}: ${file} differs from the command line's`); files++; }
        rmSync(a, { recursive: true, force: true }); rmSync(b, { recursive: true, force: true });
      }
    } finally { mine.forEach((file, n) => { if (!there[n]) rmSync(file, { force: true }); }); }
    return files;
  };
  await step("the command line makes the same packages from the published course file: every file in them is the same, byte for byte", async () => {
    console.log(`      ${await sameAsCommandLine(publishedDsd, "meeting-a-new-colleague")} files compared`);
  });
  if (process.env.KEEP) {
    // For the next check in line: the course file as the application published it (docs/COURSE-BUILDER-DESKTOP.md).
    mkdirSync(process.env.KEEP, { recursive: true });
    for (const name of readdirSync(publishedDsd)) copyFileSync(join(publishedDsd, name), join(process.env.KEEP, name));
  }

  // ---- A course for One DHS ------------------------------------------------------------------------------------------
  const publishedDhs = join(work, "For One DHS");
  await step("keyboard: the course is said to be for One DHS, and the preview follows", async () => {
    await kb2.push("Write", { back: true });
    await kb2.push("Course details and lessons");
    await until(() => heading(page()), found => found[0] === "Course details", "the course details opened");
    await kb2.tabTo("One DSD");
    await kb2.press("ArrowDown");
    const now = await focus(page());
    same([now.name, now.checked], ["One DHS", true], "the arrow key chooses One DHS");
    await kb2.push("Preview", { back: true });
    await until(() => heading(page()), found => found[0] === "Preview", "the preview opened");
    ok((await page().locator(".cb-preview").innerText()).includes("as a learner sees it in One DHS"), "the preview says it is for One DHS");
    const cover = await player("#overview");
    await until(() => cover.locator(".brand small").innerText().catch(() => ""), words => words === "As a learner sees it, for One DHS", "the preview's header names One DHS");
  });
  await step("keyboard: Choose another folder asks in the system's own window, and the packages carry the One DHS header and address", async () => {
    mkdirSync(publishedDhs, { recursive: true });
    await answer(app!, { folder: publishedDhs });
    await kb2.push("Publish", { back: true });
    await page().locator("dialog[open] h2", { hasText: "Publish" }).waitFor();
    ok((await page().locator("dialog[open]").innerText()).includes("The web copy and the TrainLink file carry the One DHS header, People, Access and Culture."), "the Publish window names the One DHS header");
    await kb2.push("Choose another folder");
    await until(() => page().locator("dialog[open]").innerText(), words => words.includes(`Published: three files are in ${publishedDhs}.`), "the three files were published in the chosen folder", 120000);
    ok((await system(app!)).asked.some(asked => asked.startsWith("open: ") && asked.endsWith("openDirectory,createDirectory")), `the system's folder window was shown: ${(await system(app!)).asked.join(" | ")}`);
    ok((await page().locator("dialog[open]").innerText()).includes("The course file. Keep it: it opens in Course Builder again at any time, with everything in the course. One DHS cannot show a course from this file as a page yet."), "it says what the course file is for, and that One DHS cannot show it yet");
    for (const kind of ["web", "scorm12"]) {
      const html = await unzipped(join(publishedDhs, `meeting-a-new-colleague-${kind}.zip`), "index.html");
      ok(html.includes("<strong>One DHS</strong> People, Access and Culture") && html.includes('data-site="https://dhs.peopleaccessculture.com"') && !html.includes("One DSD"), `${kind}: the One DHS header and address, and no other`);
    }
    same((JSON.parse(readFileSync(join(publishedDhs, "meeting-a-new-colleague.course.json"), "utf8")) as { course: { application?: string } }).course.application, "dhs", "the course file says the course is for One DHS");
    // Publishing somewhere else leaves what was published before as it was.
    same(readdirSync(publishedDsd).length, 3, "the files published before are still there");
    await kb2.press("Escape");
  });
  await step("the package checker takes the One DHS packages too", async () => { console.log(`      ${await check(publishedDhs, "dhs")}`); });

  // ---- The course file, out and in -----------------------------------------------------------------------------------
  const savedFile = join(work, "Sent to a colleague", "Meeting a new colleague.course.json");
  await step("keyboard: Download the course file asks where in the system's Save window, and writes the whole course there", async () => {
    mkdirSync(join(work, "Sent to a colleague"), { recursive: true });
    await answer(app!, { save: savedFile });
    await kb2.push("Download the course file", { back: true });
    await until(() => status(page()), words => words.startsWith(`Course file saved: ${savedFile}, `) && words.endsWith("with the course’s own files. Open it here again at any time."), "the application said where the course file was saved");
    const file = JSON.parse(readFileSync(savedFile, "utf8")) as { format: string; course: { title: string; lessons: unknown[] }; media: Record<string, unknown> };
    same([file.format, file.course.title, file.course.lessons.length, Object.keys(file.media).length], ["course-builder", TITLE, 2, 2], "the saved file is the whole course");
    ok((await system(app!)).asked.some(asked => asked.startsWith("save: ")), "the system's Save window was shown");
  });

  await step("menu: File, Open a course file shows the system's Open window and opens the file chosen there", async () => {
    await kb2.push("Close this course", { back: true });
    await until(() => status(page()), words => words === `“${TITLE}” is kept in Your courses.`, "the course was kept and closed");
    await answer(app!, { open: savedFile });
    await menu(app!, "File", "Open a course file");
    // The course is already kept here, so nothing takes its place without being asked.
    await page().locator("dialog[open] h2", { hasText: `“${TITLE}” is already kept here` }).waitFor();
    ok((await system(app!)).asked.some(asked => asked.startsWith("open: ") && asked.endsWith("openFile")), `the system's Open window was shown: ${(await system(app!)).asked.join(" | ")}`);
    await axe(page(), "A course file that is already kept here");
    await kb2.push("Keep both", { back: true });
    await until(() => courseFolders().length, count => count === 2, "the file was added as a course of its own");
    await until(() => status(page()), words => words === `Opened “${TITLE}” from Meeting a new colleague.course.json. Both are kept in Your courses.`, "the application said what it did");
    const copy = courseFolders().find(name => name !== id)!;
    same(everyFile(join(places.courses, "Courses", copy)).filter(name => name.startsWith("files/")).length, 2, "the photograph and the recording came in with the course file");
  });

  await step("keyboard: the second course is renamed, closed and deleted; its folder goes, and the first course is untouched", async () => {
    const first = readFileSync(join(places.courses, "Courses", id, "course.json"));
    await kb2.fill("Course title", "A copy to throw away");
    await kb2.push("Close this course", { back: true });
    await until(() => status(page()), words => words === "“A copy to throw away” is kept in Your courses.", "the copy was kept and closed");
    await kb2.push("Delete A copy to throw away");
    await page().locator("dialog[open]").waitFor();
    await axe(page(), "Delete a course");
    const asks = await page().locator("dialog[open]").innerText();
    await kb2.push(/^Delete/, { next: true });
    await until(() => courseFolders().length, count => count === 1, `the course's folder was removed (the window asked: ${asks.slice(0, 200)})`);
    same(courseFolders(), [id], "the course that is left is the first one");
    ok(readFileSync(join(places.courses, "Courses", id, "course.json")).equals(first), "and its file is as it was");
  });

  // ---- The menu ------------------------------------------------------------------------------------------------------------
  await step("the menu is plain: File, Edit, View, Help, each command with a letter or a key of its own", async () => {
    const shown = await app!.app.evaluate(({ Menu }) => Menu.getApplicationMenu()!.items.map(top => ({ label: top.label, items: top.submenu!.items.filter(item => item.visible && item.type !== "separator").map(item => `${item.label}${item.accelerator ? ` [${item.accelerator}]` : ""}`) })));
    same(shown.map(top => top.label), ["&File", "&Edit", "&View", "&Help"], "the menus");
    same(shown[0].items, ["&New course [CmdOrCtrl+N]", "&Open a course file… [CmdOrCtrl+O]", "Open the &courses folder", "&Where courses are kept", "&Quit [CmdOrCtrl+Q]"], "File");
    same(shown[1].items.map(item => item.replace(/&/g, "").replace(/ \[.*$/, "")), ["Undo", "Redo", "Cut", "Copy", "Paste", "Delete", "Select All"], "Edit");
    same(shown[2].items.map(item => item.replace(/^(&?)Toggle Full Screen.*$|^&Full screen.*$/, "&Full screen")), ["&Larger text [CmdOrCtrl+Plus]", "&Smaller text [CmdOrCtrl+-]", "&Actual size [CmdOrCtrl+0]", "&Full screen"], "View");
    same(shown[3].items, ["&About Course Builder"], "Help");
  });
  /** A real key press on the application's window, as from a keyboard (x-keys.py): the way the menu's own keys are reached. */
  const realKeys = async (chord: string) => {
    const at = await app!.app.evaluate(({ BrowserWindow }) => { const window = BrowserWindow.getAllWindows()[0]; window.focus(); const box = window.getBounds(); return [box.x + Math.round(box.width / 2), box.y + Math.round(box.height / 2)]; });
    const pressed = await run("python3", [join(desktop, "tests/e2e/x-keys.py"), String(at[0]), String(at[1]), chord]);
    ok(pressed.code === 0, `The key press could not be made: ${pressed.out}`);
  };
  await step("real keys: Ctrl+N starts a new course; Ctrl with plus, minus and zero change the text size; Ctrl+O shows the Open window", async () => {
    await realKeys("ctrl+n");
    await until(() => focus(page()), now => now.name === "Course title", "Ctrl+N puts the keyboard in the new course's title");
    const zoom = () => app!.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.getZoomFactor());
    await realKeys("ctrl+equal");
    await until(zoom, factor => Math.abs(factor - 1.1) < 0.001, "Ctrl and = makes the text larger");
    await realKeys("ctrl+shift+plus");
    await until(zoom, factor => Math.abs(factor - 1.25) < 0.001, "Ctrl and + makes it larger again");
    await realKeys("ctrl+minus");
    await until(zoom, factor => Math.abs(factor - 1.1) < 0.001, "Ctrl and - makes it smaller");
    await realKeys("ctrl+0");
    await until(zoom, factor => factor === 1, "Ctrl and 0 is the actual size");
    const asked = (await system(app!)).asked.length;
    await answer(app!, { open: undefined });
    await realKeys("ctrl+o");
    await until(async () => (await system(app!)).asked, list => list.length === asked + 1 && list.at(-1)!.startsWith("open: ") && list.at(-1)!.endsWith("openFile"), "Ctrl+O shows the system's Open window");
  });
  await step("menu: File, Open the courses folder hands the folder to the system's own file window", async () => {
    const before = (await system(app!)).opened.length;
    await menu(app!, "File", "Open the courses folder");
    await until(async () => (await system(app!)).opened, opened => opened.length === before + 1 && opened.at(-1) === places.courses, "the courses folder was handed to the system to open");
  });
  await step("menu: Help, About shows the application's name and version (axe)", async () => {
    await menu(app!, "Help", "About Course Builder");
    await page().locator("dialog[open] h2", { hasText: "About Course Builder" }).waitFor();
    const says = await page().locator("dialog[open]").innerText();
    ok(says.includes("Course Builder, version 0.1.0") && says.includes("works without an internet connection and sends nothing anywhere"), `About: ${says}`);
    await axe(page(), "About");
    await picture(app!, "10-about");
    await kb2.press("Escape");
    await until(() => page().locator("dialog[open]").count(), open => open === 0, "About closed");
  });

  // ---- Where courses are kept ------------------------------------------------------------------------------------------
  const elsewhere = join(work, "Another place");
  await step("menu: File, Where courses are kept shows the folder, and nothing moves until it is asked for", async () => {
    await menu(app!, "File", "Where courses are kept");
    await page().locator("dialog[open] h2", { hasText: "Where courses are kept" }).waitFor();
    same(await page().locator("#cb-where-path").innerText(), places.courses, "the folder is shown");
    await axe(page(), "Where courses are kept");
    await picture(app!, "11-where");
    // The system's window is closed without a choice: nothing happens.
    await answer(app!, { folder: undefined });
    await kb2.push("Move the courses to another place");
    await until(() => page().locator("dialog[open]").innerText(), words => words.includes("No folder was chosen. Your courses stay where they are."), "closing the folder window changes nothing");
    // A folder is chosen, and the application asks before it moves anything.
    // The chosen folder has other things in it, so the courses get a Course Builder folder of their own inside it.
    mkdirSync(elsewhere, { recursive: true });
    writeFileSync(join(elsewhere, "Something else.txt"), "Not a course.");
    await answer(app!, { folder: elsewhere });
    await kb2.push("Move the courses to another place", { back: true });
    await page().locator("dialog[open] h3", { hasText: "Move the courses?" }).waitFor();
    const plan = await page().locator("dialog[open]").innerText();
    ok(plan.includes(join(elsewhere, "Course Builder")) && plan.includes("Your 1 course, with its versions and files, and everything you have published, will be copied to the folder you chose."), `the plan is spelled out: ${plan.slice(0, 900)}`);
    same(existsSync(join(elsewhere, "Course Builder")), false, "nothing has been moved yet");
    await axe(page(), "Where courses are kept, asking before a move");
    await kb2.push("Leave the courses where they are");
    await until(() => page().locator("dialog[open] h3").count(), count => count === 0, "the plan was put away");
    same([existsSync(join(elsewhere, "Course Builder")), courseFolders()], [false, [id]], "and nothing was moved");
  });
  await step("keyboard: the courses are moved to another place; each file is checked, then the old copies are removed", async () => {
    const before = Object.fromEntries(everyFile(places.courses).map(name => [name, createHash("sha256").update(readFileSync(join(places.courses, name))).digest("hex")]));
    const from = places.courses, to = join(elsewhere, "Course Builder");
    await kb2.push("Move the courses to another place", { back: true });
    await page().locator("dialog[open] h3", { hasText: "Move the courses?" }).waitFor();
    await kb2.push("Move the courses there");
    await until(() => page().locator("dialog[open]").innerText(), words => words.includes(`Your courses are now kept in ${to}. Each file was checked after it was copied, and the old copies were then removed.`), "the application said what it did", 60000);
    places.courses = to;
    const after = Object.fromEntries(everyFile(to).map(name => [name, createHash("sha256").update(readFileSync(join(to, name))).digest("hex")]));
    same(after, before, "every file is in the new place, the same as it was");
    same(everyFile(from), [], "nothing is left in the old place");
    same((JSON.parse(readFileSync(settings, "utf8")) as { coursesFolder: string }).coursesFolder, to, "the application remembers the new place");
    same(await page().locator("#cb-where-path").innerText(), to, "and shows it");
    same(readFileSync(join(elsewhere, "Something else.txt"), "utf8"), "Not a course.", "what else was in the chosen folder is untouched");
    await kb2.press("Escape");
    same(await page().getByRole("button", { name: `Open ${TITLE}`, exact: true }).count(), 1, "the course is still in Your courses");
  });

  // ---- Larger text -----------------------------------------------------------------------------------------------------
  await step("a small screen and larger text: in a window of 1280 by 720 at 200%, every screen still fits, opens at its start, and has nothing cut off (axe on each)", async () => {
    const zoom = () => app!.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.getZoomFactor());
    // The smallest screen the application is meant for: a laptop's 1280 by 720.
    const was = await app!.app.evaluate(({ BrowserWindow }) => { const own = BrowserWindow.getAllWindows()[0]; const bounds = own.getBounds(); own.setBounds({ ...bounds, width: 1280, height: 720 }); return bounds; });
    await until(() => page().evaluate(() => innerHeight), height => height <= 720, "the window is 720 high");
    for (let n = 0; n < 5; n++) await menu(app!, "View", "Larger text");
    await until(zoom, factor => factor === 2, "the text is at 200%");
    await page().waitForTimeout(300);
    const kb4 = keys(page());
    /** Where the keyboard was put when the screen changed, the screen starts there: a lesson opens at its title, not at its middle. */
    const startsInSight = async (name: string) => {
      const at = await page().evaluate(() => { const main = document.getElementById("cb-main"); return main && document.activeElement === main ? { top: Math.round(main.getBoundingClientRect().top), height: innerHeight } : undefined; });
      if (at) ok(at.top >= -1 && at.top < at.height - 40, `${name} opens with its start in sight (it starts at ${at.top} in a window ${at.height} high)`);
      return Boolean(at);
    };
    const opened: string[] = [];
    const screen = async (name: string) => {
      await page().waitForTimeout(200);
      if (await startsInSight(`${name} at 200%`)) opened.push(name);
      await fitsItsWindow(page(), `${name} at 200%`); await axe(page(), `${name} at 200%`); await picture(app!, `12-200-${name.toLowerCase().replace(/[^a-z]+/g, "-")}`);
    };
    await screen("Your courses");
    await menu(app!, "File", "Where courses are kept");
    await page().locator("dialog[open] h2", { hasText: "Where courses are kept" }).waitFor();
    await screen("Where courses are kept");
    await kb4.press("Escape");
    await kb4.push(`Versions of ${TITLE}`);
    await page().locator("dialog[open] h2", { hasText: "Versions of" }).waitFor();
    await screen("Versions");
    await kb4.press("Escape");
    await kb4.push(`Open ${TITLE}`, { back: true });
    await until(() => heading(page()), found => found[0] === "Course details", "the course opened");
    await screen("Course details");
    await kb4.push("Open lesson 1, Their first week");
    await until(() => heading(page()), found => found[0] === "Lesson 1: Their first week", "the lesson opened");
    await screen("Lesson editor");
    await kb4.push("Add a block at the end");
    await page().locator("dialog[open] h2", { hasText: "Add a block" }).waitFor();
    await screen("Add a block");
    await kb4.press("Escape");
    await kb4.push("Preview", { back: true });
    await until(() => heading(page()), found => found[0] === "Preview", "the preview opened");
    await (await player("#lesson-1")).locator("h1", { hasText: "Their first week" }).waitFor();
    await screen("Preview");
    await kb4.push(/^Checks \(\d+\)$/, { back: true });
    await screen("Checks");
    await kb4.push("Files", { back: true });
    await until(() => heading(page()), found => found[0] === "Files", "the Files screen opened");
    await screen("Files");
    await kb4.push("Publish", { back: true });
    await page().locator("dialog[open] h2", { hasText: "Publish" }).waitFor();
    await screen("Publish");
    await kb4.press("Escape");
    same(opened, ["Lesson editor", "Preview", "Checks", "Files"], "the screens the keyboard was moved to the start of, each checked to open there");
    // Every field the Tab key lands on in the lesson is in sight: none is left under the window's edge.
    await kb4.push("Write", { back: true });
    await until(() => heading(page()), found => found[0] === "Lesson 1: Their first week", "the lesson is showing again");
    const hidden: string[] = [];
    for (let n = 0; n < 60; n++) {
      await kb4.press("Tab");
      const at = await page().evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el || el === document.body || el.tagName === "IFRAME") return undefined;
        const box = el.getBoundingClientRect();
        // A field taller than the window cannot be shown whole; its start must be.
        const whole = box.height <= innerHeight - 8 ? box.top >= -2 && box.bottom <= innerHeight + 2 : box.top >= -2 && box.top < innerHeight - 40;
        return whole && box.left >= -2 && box.right <= innerWidth + 2 ? undefined : `${el.tagName.toLowerCase()} “${(el.getAttribute("aria-label") || (el as HTMLInputElement).labels?.[0]?.textContent || el.textContent || "").trim().slice(0, 50)}” (${Math.round(box.left)},${Math.round(box.top)} to ${Math.round(box.right)},${Math.round(box.bottom)} in ${innerWidth} by ${innerHeight})`;
      });
      if (at) hidden.push(at);
    }
    same(hidden, [], "every one of the next 60 controls the Tab key landed on was in sight");
    await menu(app!, "View", "Actual size");
    await until(zoom, factor => factor === 1, "the text is its actual size again");
    await app!.app.evaluate(({ BrowserWindow }, bounds) => { BrowserWindow.getAllWindows()[0].setBounds(bounds); }, was);
    await until(() => app!.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getBounds().height), height => height === was.height, "the window is the size it was");
    await kb4.push("Close this course", { back: true });
    await until(() => status(page()), words => words === `“${TITLE}” is kept in Your courses.`, "the course was kept and closed");
  });

  // ---- One window ------------------------------------------------------------------------------------------------------
  await step("starting the application a second time opens nothing new: the first window comes to the front", async () => {
    await app!.app.evaluate(({ app: electron, BrowserWindow }) => {
      const state = (globalThis as unknown as { e2e: { second?: number; focused?: number } }).e2e;
      state.second = 0; state.focused = 0;
      electron.on("second-instance", () => { state.second!++; });
      BrowserWindow.getAllWindows()[0].on("focus", () => { state.focused!++; });
      BrowserWindow.getAllWindows()[0].blur();
    });
    const second = await run(electronPath, [...(process.getuid?.() === 0 ? ["--no-sandbox"] : []), `--user-data-dir=${places.data}`, desktop], { wait: 30000 });
    same(second.code, 0, `the second start ends by itself: ${second.out.slice(-300)}`);
    const seen = await until(() => app!.app.evaluate(({ BrowserWindow }) => ({ ...(globalThis as unknown as { e2e: { second: number; focused: number } }).e2e, windows: BrowserWindow.getAllWindows().length, minimized: BrowserWindow.getAllWindows()[0].isMinimized() })), now => now.second === 1, "the first application was told of the second start");
    same([seen.windows, seen.minimized], [1, false], "there is still one window, and it is showing");
    same(courseFolders(), [id], "the courses folder is as it was");
  });

  // ---- The application's check of itself -------------------------------------------------------------------------------
  // "Course Builder.exe" --self-check <folder> is what an installed copy is checked with on Windows. Here it runs while
  // Course Builder is open, is given that open copy's own data folder on the command line, and still keeps to its own.
  type SelfCheck = { passed: boolean; application: string; version: string; electron: string; platform: string; milliseconds: number; outboundRequests: number; windowShown: boolean; steps: { step: string; result: string; reason: string }[] };
  const selfCheck = async (folder: string, more: string[] = []) => {
    const done = await run(electronPath, [...(process.getuid?.() === 0 ? ["--no-sandbox"] : []), `--user-data-dir=${places.data}`, `--proxy-server=http://127.0.0.1:${watch.port}`, ...more, desktop, "--self-check", folder], { wait: 300000 });
    const written = join(folder, "self-check.json");
    return { code: done.code, out: done.out, report: existsSync(written) ? JSON.parse(readFileSync(written, "utf8")) as SelfCheck : undefined };
  };
  const checked = join(work, "self check");
  await step("--self-check: the application writes, versions, publishes and reopens a course in a folder of its own, shows no window, and reports each step", async () => {
    const before = { settings: readFileSync(settings, "utf8"), courses: courseFolders(), windows: await app!.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length) };
    await app!.app.evaluate(() => { (globalThis as unknown as { e2e: { second?: number } }).e2e.second = 0; });
    const outside = join(work, "self-check-from-its-start.json");
    const done = await selfCheck(checked, [`--log-net-log=${outside}`, "--net-log-capture-mode=Everything"]);
    same(done.code, 0, `the self-check ends with code 0:\n${done.out.slice(-3000)}`);
    const made = done.report;
    ok(made, "self-check.json was written");
    const failed = made.steps.filter(one => one.result !== "pass");
    same(failed, [], "every step passed");
    same([made.passed, made.outboundRequests, made.windowShown], [true, 0, false], "it passed, with no outbound request and no window shown");
    same([made.application, made.version, made.platform], ["Course Builder", JSON.parse(readFileSync(join(desktop, "package.json"), "utf8")).version, process.platform], "it names the application, its version and the platform");
    same(made.electron, await app!.app.evaluate(() => process.versions.electron), "and the Electron it ran on");
    ok(made.milliseconds > 0 && made.steps.every(one => one.step && one.reason), "it says how long it took, and every step has a plain reason");
    for (const words of ["A course is created and kept", "A lesson is added with a text block", "A photograph is added as the author's own file", "A knowledge check is added", "A version is kept", "The course is changed", "The version is restored", "The course is published",
      "The web copy is a zip file that holds index.html", "The TrainLink file (SCORM 1.2) holds imsmanifest.xml and the page it starts", "The course is closed, opened again from the disk, and is the same", "Nothing was sent or fetched over the network", "No window was shown"])
      ok(made.steps.some(one => one.step === words), `the report has the step “${words}”`);
    console.log(`      ${made.steps.length} steps passed in ${made.milliseconds} ms; Electron ${made.electron} on ${made.platform}`);
    // Seen from outside: a record kept from the very start of that run, and the proxy it was told to use.
    const seen = readNetLog(outside);
    same([seen.network, seen.addresses], [[], []], "the engine's record of the whole run, from its start, holds no request and no address");
    same(watch.asked, [], "and nothing asked the proxy for anything");
    // The open Course Builder was left alone: not told of a second start, its settings and its courses as they were.
    same(await app!.app.evaluate(() => (globalThis as unknown as { e2e: { second: number } }).e2e.second), 0, "the open application was not told of a second start");
    same([readFileSync(settings, "utf8"), courseFolders(), await app!.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)], [before.settings, before.courses, before.windows], "its settings, its courses and its window are as they were");
    same(readdirSync(checked).sort(), ["courses", "network-record.json", "self-check.json", "user-data"], "everything the check made is inside its own folder");
    same(readdirSync(join(checked, "courses", "Published", "Self-check course")).sort(), ["self-check-course-scorm12.zip", "self-check-course-web.zip", "self-check-course.course.json"], "the three published files");
  });
  await step("--self-check: the course it published is a whole course for the package checker, in both packages", async () => {
    console.log(`      ${await check(join(checked, "courses", "Published", "Self-check course"), "self-check", "self-check-course")}`);
  });
  await step("--self-check: a folder that already holds a run is refused in plain words, nothing in it is changed, and the code is not 0", async () => {
    const before = everyFile(join(checked, "courses")).sort();
    const again = await selfCheck(checked);
    same(again.code, 1, `the code: ${again.out.slice(-600)}`);
    same([again.report?.passed, again.report?.steps.length, again.report?.steps[0].result], [false, 1, "fail"], "the report says it did not pass, and why");
    ok(again.report!.steps[0].reason.includes("already holds something") && again.report!.steps[0].reason.includes("new or empty folder"), `the reason is plain: ${again.report!.steps[0].reason}`);
    same(everyFile(join(checked, "courses")).sort(), before, "the earlier run's files are as they were");
    const none = await run(electronPath, [...(process.getuid?.() === 0 ? ["--no-sandbox"] : []), desktop, "--self-check"], { wait: 60000 });
    ok(none.code === 2 && none.out.includes("--self-check needs a folder after it"), `with no folder it says what it needs and ends with code 2: ${none.code} ${none.out.slice(-300)}`);
    same(watch.asked, [], "nothing asked the proxy for anything");
  });

  // ---- The delivery -------------------------------------------------------------------------------------------------------
  // What goes to a Windows computer is a zip of the application's own files, which the installer unpacks into
  // resources/app under an Electron it has renamed. The same is done here with this computer's Electron, and the copy
  // that results is asked to check itself: so a file missing from the zip, or anything that only works from the
  // source folder, fails here and not on the person's computer.
  if (process.platform === "linux") await step("the delivery: the payload zip, unpacked as the installer unpacks it under a renamed Electron, is a whole application and passes its own check", async () => {
    const out = join(work, "delivery");
    const made = await run(process.execPath, [join(desktop, "scripts/package.mjs"), out], { env: { ...process.env, SKIP_BUILD: "1" }, wait: 120000 });
    same(made.code, 0, `the delivery was made:\n${made.out.slice(-1500)}`);
    const version = JSON.parse(readFileSync(join(desktop, "package.json"), "utf8")).version as string;
    const name = `course-builder-app-${version}.zip`;
    same(readdirSync(out).sort(), ["INSTALL.txt", name, `${name}.sha256`, "install-course-builder.ps1", "uninstall-course-builder.ps1"].sort(), "the five files of the delivery");
    const payload = readFileSync(join(out, name)), sum = createHash("sha256").update(payload).digest("hex");
    same(readFileSync(join(out, `${name}.sha256`), "utf8"), `${sum}  ${name}\r\n`, "the SHA-256 beside the payload is the payload's");
    const steps = readFileSync(join(out, "INSTALL.txt"), "utf8");
    ok(steps.includes(`-Payload ".\\${name}" -PayloadSha256 "${sum}"`), "INSTALL.txt gives the install line with this payload's name and SHA-256");
    ok(steps.includes(`Electron ${await app!.app.evaluate(() => process.versions.electron)}`), "and names the Electron the application was tested on");
    // Made twice from the same files, the payload is the same bytes.
    const twice = await run(process.execPath, [join(desktop, "scripts/package.mjs"), join(work, "delivery again")], { env: { ...process.env, SKIP_BUILD: "1" }, wait: 120000 });
    same([twice.code, createHash("sha256").update(readFileSync(join(work, "delivery again", name))).digest("hex")], [0, sum], "making the delivery again gives the same payload, byte for byte");

    const installed = join(work, "installed", "Course Builder"), exe = join(installed, "Course Builder");
    cpSync(dirname(electronPath), installed, { recursive: true });
    renameSync(join(installed, "electron"), exe);
    chmodSync(exe, 0o755);
    rmSync(join(installed, "resources", "default_app.asar"));
    const names = zipFiles(payload).map(file => file.name);
    for (const file of names) {
      const at = join(installed, "resources", "app", ...file.split("/"));
      mkdirSync(dirname(at), { recursive: true });
      writeFileSync(at, zipFile(payload, file)!);
    }
    same(names.slice().sort(), everyFile(join(desktop, "dist")).sort(), "the payload holds every file of the built application, and nothing else");
    const bytes = names.reduce((sum, file) => sum + statSync(join(installed, "resources", "app", ...file.split("/"))).size, 0);
    const into = join(work, "installed", "self check");
    const done = await run(exe, [...(process.getuid?.() === 0 ? ["--no-sandbox"] : []), `--proxy-server=http://127.0.0.1:${watch.port}`, "--self-check", into], { cwd: tmpdir(), wait: 300000 });
    const report = existsSync(join(into, "self-check.json")) ? JSON.parse(readFileSync(join(into, "self-check.json"), "utf8")) as SelfCheck & { packaged: boolean } : undefined;
    same(done.code, 0, `the installed copy's self-check ends with code 0:\n${done.out.slice(-3000)}`);
    ok(report, "self-check.json was written");
    same(report.steps.filter(one => one.result !== "pass"), [], "every step passed");
    same([report.passed, report.packaged, report.outboundRequests, report.windowShown, report.version], [true, true, 0, false, version], "it ran as an installed copy, with no outbound request and no window shown");
    same(watch.asked, [], "and nothing asked the proxy for anything");
    console.log(`      ${name}: ${payload.length} bytes, ${names.length} files, ${bytes} bytes unpacked; ${report.steps.length} self-check steps passed as an installed copy`);
  });

  // ---- The course that comes with the application ---------------------------------------------------------------------
  const kb5 = keys(page());
  let toolkitId = "";
  const toolkitCourse = () => (JSON.parse(readFileSync(join(places.courses, "Courses", toolkitId, "course.json"), "utf8")) as { file: { course: { lessons: { blocks: { kind: string }[] }[] } } }).file.course;
  await step("the Equity Analysis Toolkit course opens as a copy", async () => {
    const before = courseFolders();
    await kb5.push("Open the Equity Analysis Toolkit course");
    await until(() => status(page()), words => words.startsWith("A copy of “") && words.includes("is open. It is kept in Your courses; the course in One DSD stays as it is."), "the Toolkit course opened as a copy", 60000);
    toolkitId = (await until(() => courseFolders().filter(name => !before.includes(name)), added => added.length === 1, "the copy is a folder of its own in Your courses"))[0];
    await until(() => existsSync(join(places.courses, "Courses", toolkitId, "course.json")), Boolean, "the copy is kept");
    await axe(page(), "Course details of the Toolkit course");
  });
  for (const [width, name] of [[1280, "desktop"], [390, "phone"]] as const) {
    await step(`the Toolkit course in the preview at ${name} width: every lesson is drawn whole, with nothing refused and nothing off its side (axe on each)`, async () => {
      const shown = await everyLesson(width, name, "the Toolkit course", toolkitCourse().lessons.map(lesson => lesson.blocks.length));
      for (const lesson of toolkitCourse().lessons) for (const block of lesson.blocks) kindsShown.add(block.kind);
      console.log(`      ${shown.lessons} lessons, ${shown.blocks} blocks, ${shown.pictures} pictures`);
    }, 8 * 60 * 1000);
  }
  let toolkitPublished = { folder: "", name: "" };
  await step("the Toolkit course publishes; its packages hold the same files, byte for byte, as the command line makes", async () => {
    await kb5.push("Publish", { back: true });
    await page().locator("dialog[open] h2", { hasText: "Publish" }).waitFor();
    await kb5.push("Publish", { next: true });
    const said = await until(() => page().locator("dialog[open]").innerText(), words => /Published: three files are in |could not|cannot|was not/.test(words), "the Toolkit course was published", 600000);
    const folder = /Published: three files are in (.+?)\.(\s|$)/.exec(said)?.[1];
    ok(folder && existsSync(folder), `the Toolkit course was published: ${said.slice(-600)}`);
    const made = readdirSync(folder).sort();
    const name = made.find(file => file.endsWith("-web.zip"))!.replace(/-web\.zip$/, "");
    same(made, [`${name}-scorm12.zip`, `${name}-web.zip`, `${name}.course.json`], "the three files");
    const files = await sameAsCommandLine(folder, name);
    console.log(`      ${files} files compared`);
    toolkitPublished = { folder, name };
    await kb5.press("Escape");
    await kb5.push("Close this course", { back: true });
    await until(() => status(page()), words => /is kept in Your courses\.$/.test(words), "the course was kept and closed");
  }, 12 * 60 * 1000);
  await step("the package checker takes the whole Toolkit course in both of the packages the application made", async () => {
    console.log(`      ${await check(toolkitPublished.folder, "toolkit", toolkitPublished.name)}`);
  }, 20 * 60 * 1000);

  // ---- Nothing leaves the computer -----------------------------------------------------------------------------------
  await step("every file the pages asked the application for was there: the player's files and the program's media", async () => {
    same(notFound, [], "nothing of the player or the media was asked for and not found");
  });
  await step("the application quits from its menu", async () => { await quit(app!); app = undefined; });

  // ---- When the courses folder is not there ------------------------------------------------------------------------------
  // Each of the runs below has folders of its own, beside the main run's, so nothing here touches the course above.
  await step("a courses folder that is not where it was: nothing is made in its place, and the application asks; Look again opens it once it is back (axe)", async () => {
    const own = placesFor("missing");
    app = await beginIn(own);
    const first = keys(page());
    await first.fill("Course title", "Kept on a drive");
    await first.press("Enter");
    await until(() => status(page()), words => words === "Started “Kept on a drive”.", "a course was started");
    await page().getByText(/^Draft kept on this computer at /).waitFor();
    await quit(app); app = undefined;
    const before = everyFile(own.courses).sort();
    ok(before.some(name => name.endsWith("/course.json")), `the course is a file in the courses folder: ${before.join(", ")}`);
    // The drive is unplugged, or the folder is renamed: the folder the application remembers is not there.
    const away = `${own.courses} (not connected)`;
    renameSync(own.courses, away);
    app = await beginIn(own);
    same(await heading(page()), ["The courses folder is not where it was"], "the application says the folder is not there");
    const says = await page().locator(".cb-trouble").innerText();
    ok(says.includes(`Your courses were kept in ${own.courses}. That folder is not there now, and Course Builder has not made a new one in its place.`) && says.includes("Nothing was deleted by Course Builder."), `it says what happened: ${says.slice(0, 400)}`);
    same(existsSync(own.courses), false, "no new, empty folder was made where the courses were");
    const screen = await page().locator(".course-builder").innerText();
    ok(!screen.includes("No course is kept here yet.") && await page().locator('[data-tool="open"]').count() === 0, "it does not show an empty list as if there had never been a course");
    const ways = await page().locator('[data-tool="way-on"]').allInnerTexts();
    same([ways[0], ways[1], ways.at(-1)], ["Look again", "Choose the folder your courses are in", "Start with an empty courses folder there"], `the ways on are offered, the one that changes nothing first: ${ways.join(" | ")}`);
    await axe(page(), "The courses folder is not where it was");
    await picture(app, "13-courses-folder-not-there");
    const again = keys(page());
    await again.push("Look again");
    await new Promise(done => setTimeout(done, 500));
    same(await heading(page()), ["The courses folder is not where it was"], "looking again while it is still gone asks again");
    same(existsSync(own.courses), false, "and still makes nothing");
    // The drive is connected again.
    renameSync(away, own.courses);
    await again.push("Look again");
    await until(() => page().getByRole("button", { name: "Open Kept on a drive", exact: true }).count(), count => count === 1, "the course is listed once its folder is back");
    same(everyFile(own.courses).sort(), before, "and every file in the folder is as it was");
    await quit(app); app = undefined;
  });

  // ---- A course that cannot be kept --------------------------------------------------------------------------------------
  await step("a course that cannot be kept is never shown as kept: the page says so, and Course Builder keeps it by itself once the disk takes files again; while it cannot, the course and the window stay open, a copy is set aside, and it is offered back at the next start (axe)", async () => {
    const own = placesFor("not-kept");
    app = await beginIn(own);
    const kbn = keys(page());
    await kbn.fill("Course title", "Not lost");
    await kbn.press("Enter");
    await until(() => status(page()), words => words === "Started “Not lost”.", "a course was started");
    await page().getByText(/^Draft kept on this computer at /).waitFor();
    const [course] = readdirSync(join(own.courses, "Courses"));
    const folder = join(own.courses, "Courses", course), held = join(work, "not-kept", "held");
    const aside = join(own.data, "Courses not kept", `${course}.json`), line = page().locator(".cb-saved");
    // The disk stops taking the course's files: its folder is taken away and a plain file stands where it was.
    const stopTaking = () => { renameSync(folder, held); writeFileSync(folder, "Not a folder."); };
    const takeAgain = () => { rmSync(folder); renameSync(held, folder); };
    stopTaking();
    const first = "Words typed the first time the disk would not take them.";
    await kbn.fill("Summary", first);
    await until(() => line.innerText(), words => words.startsWith("The changes to this course are not kept yet."), "the page says the changes are not kept", 30000);
    await until(() => existsSync(aside) ? readFileSync(aside, "utf8") : "", text => text.includes(first), "a copy of the course as it is now is set aside in the application's own data");
    // The disk takes files again. Nothing more is typed: Course Builder's own next try keeps the course, and says so.
    takeAgain();
    await until(() => line.innerText(), words => /^Draft kept on this computer at /.test(words), "Course Builder tried again by itself, kept the course, and says so", 45000);
    ok(readFileSync(join(folder, "course.json"), "utf8").includes(first), "the words typed while the disk would not take them are in the course's file");
    await until(() => existsSync(aside), there => !there, "the copy that was set aside is cleared away once the course is kept where it belongs");
    same(await line.getAttribute("role"), null, "and the line is no longer an alert");
    const keptBefore = readFileSync(join(folder, "course.json"), "utf8");
    // The disk stops again, and this time stays stopped until after Course Builder is closed.
    stopTaking();
    const typed = "Words typed while the disk would not take them.";
    await kbn.fill("Summary", typed);
    await until(() => line.innerText(), words => words.startsWith("The changes to this course are not kept yet."), "the page says again that the changes are not kept", 30000);
    const words = await line.innerText();
    ok(!/Draft kept on this computer/.test(words) && words.includes("Course Builder keeps trying.") && words.includes("Download the course file"), `it does not say the draft was kept, and says what to do: ${words}`);
    ok(!words.includes("Try again."), `it does not ask the author to try again: Course Builder does that itself: ${words}`);
    same(await line.getAttribute("role"), "alert", "and it is said at once to a screen reader");
    await until(() => existsSync(aside) ? readFileSync(aside, "utf8") : "", text => text.includes(typed), "a copy of the course as it is now is set aside in the application's own data");
    await axe(page(), "A course that is not kept yet");
    await picture(app, "14-not-kept-yet");
    // Closing the course would put the working copy away: it stays open instead.
    await kbn.push("Close this course", { back: true });
    await until(() => status(page()), said => said.startsWith("“Not lost” is not kept yet, so it stays open."), "closing the course is stopped, and the page says why");
    same(await heading(page()), ["Course details", "Lessons and sections"], "the course is still open");
    same((await focus(page())).name, "Download the course file", "the keyboard is on the way to put the work somewhere safe");
    // Quitting: the window stays open and asks.
    await menu(app, "File", "Quit");
    await page().locator("dialog[open] h2", { hasText: "“Not lost” is not kept yet" }).waitFor();
    const asks = await page().locator("dialog[open]").innerText();
    ok(asks.includes("A copy of the course as it is now has been set aside in Course Builder’s own data on this computer.") && asks.includes("Course Builder offers that copy back the next time it opens."), `the question says where the work is: ${asks}`);
    same((await focus(page())).name, "Stay in Course Builder", "the keyboard starts on the choice that loses nothing");
    await axe(page(), "Closing with a course that is not kept");
    await kbn.press("Enter");
    await until(() => page().locator("dialog[open]").count(), open => open === 0, "the question was put away");
    await new Promise(done => setTimeout(done, 1500));
    same(await app.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().filter(one => one.isVisible()).length), 1, "the window is still open");
    same(await page().getByLabel("Summary", { exact: true }).inputValue(), typed, "with the words still in it");
    // Asked again, and this time closed: the copy that was set aside stays on the computer.
    await menu(app, "File", "Quit");
    await page().locator("dialog[open] h2", { hasText: "“Not lost” is not kept yet" }).waitFor();
    const left = gone(app);
    await kbn.tabTo("Close Course Builder", { back: true });
    // The window closes on this key, before the key is let go.
    await page().keyboard.press("Enter").catch(() => undefined);
    await within(30000, left, "The application did not close when it was told to.");
    app = undefined;
    ok(readFileSync(aside, "utf8").includes(typed), "the copy that was set aside is still there after closing");
    // The disk takes files again.
    takeAgain();
    same(readFileSync(join(folder, "course.json"), "utf8"), keptBefore, "the course in the courses folder is as it was last kept, without the words");
    app = await beginIn(own);
    same((await heading(page()))[0], "A course could not be kept last time", "the next start offers the copy back, first on the page");
    await axe(page(), "A course that was set aside is offered back");
    await picture(app, "15-set-aside-offered-back");
    await keys(page()).push(/^Put it back in Your courses/);
    await until(() => status(page()), said => said.startsWith("“Not lost” is back in Your courses as it was when Course Builder closed."), "the copy was put back, and the page says so");
    ok(readFileSync(join(folder, "course.json"), "utf8").includes(typed), "the words typed while the disk would not take them are in the course's file");
    ok(everyFile(join(folder, "versions")).length >= 1, "the course as it was kept before is kept as a version");
    same(existsSync(aside), false, "and the copy that was set aside is cleared away");
    same(await page().locator("#cb-aside-title").count(), 0, "nothing is offered back any more");
    await quit(app); app = undefined;
  });

  // ---- Files in the courses folder that cannot be read, or are a second copy ------------------------------------------------
  await step("a course whose file was cut short is named on the page while the course that reads stays listed, and is listed again once its file is whole; a second copy a sync program left beside a course is found and kept as a version (axe)", async () => {
    const own = placesFor("unread");
    app = await beginIn(own);
    let kbu = keys(page());
    for (const title of ["Reads whole", "Cut short"]) {
      await kbu.fill("Course title", title);
      await kbu.press("Enter");
      await until(() => status(page()), words => words === `Started “${title}”.`, `“${title}” was started`);
      await page().getByText(/^Draft kept on this computer at /).waitFor();
      await kbu.push("Close this course");
      await page().getByRole("button", { name: `Open ${title}`, exact: true }).waitFor();
    }
    await quit(app); app = undefined;
    const folderOf = (title: string) => {
      const id = readdirSync(join(own.courses, "Courses")).find(name => (JSON.parse(readFileSync(join(own.courses, "Courses", name, "course.json"), "utf8")) as { title: string }).title === title);
      if (!id) throw new Error(`No course named ${title} is in the folder.`);
      return join(own.courses, "Courses", id);
    };
    const whole = folderOf("Reads whole"), cut = folderOf("Cut short");
    // One course's file is cut short, as a sync or a full disk can leave it; and a second copy of the other is set beside it.
    const good = readFileSync(join(cut, "course.json")), half = good.subarray(0, Math.floor(good.length / 2));
    writeFileSync(join(cut, "course.json"), half);
    const record = JSON.parse(readFileSync(join(whole, "course.json"), "utf8")) as { changed: number };
    const second = "course-OTHER-COMPUTER.json", secondTitle = "Reads whole, as changed on the other computer";
    writeFileSync(join(whole, second), JSON.stringify({ ...record, title: secondTitle, changed: record.changed + 60000 }));

    app = await beginIn(own);
    kbu = keys(page());
    const notes = page().locator("section.cb-note", { has: page().locator("#cb-folder-notes") });
    await notes.waitFor();
    same(await page().locator("#cb-folder-notes").innerText(), "One course could not be read just now", "the page says one course could not be read");
    const said = await notes.innerText();
    ok(said.includes(join(cut, "course.json")) && said.includes("This file is not whole") && said.includes("Course Builder has left it exactly as it is"), `it names the file and says why, and that the file is untouched: ${said}`);
    ok(said.includes("Another copy of a course was found") && said.includes(join(whole, second)) && said.includes("Open Versions for the course to keep it as a version"), `it names the second copy and says what to do with it: ${said}`);
    same(await page().getByRole("button", { name: "Open Reads whole", exact: true }).count(), 1, "the course that reads is still listed");
    same(await page().getByRole("button", { name: "Open Cut short", exact: true }).count(), 0, "the course that does not read is not listed as if it were whole");
    ok(readFileSync(join(cut, "course.json")).equals(half), "the file that is not whole is exactly as it was");
    await axe(page(), "A course that could not be read, and another copy of a course");
    await picture(app, "21-could-not-be-read");

    await kbu.push("Versions of Reads whole");
    await page().locator("dialog[open] h2", { hasText: "Versions of “Reads whole”" }).waitFor();
    same(await page().locator("#cb-copies-title").innerText(), "Another copy of this course was found", "Versions shows the second copy");
    await axe(page(), "Versions, with another copy of the course");
    await kbu.push(`Keep as a version: ${secondTitle}`);
    await until(() => status(page()), words => words.includes(`The other copy, “${secondTitle}”, is kept as a version of this course.`), "the copy was kept as a version, and the page says so");
    same(existsSync(join(whole, second)), false, "the second copy's file is gone: what it held is in the version");
    const versions = readdirSync(join(whole, "versions")).map(name => JSON.parse(readFileSync(join(whole, "versions", name), "utf8")) as { name?: string; title?: string });
    ok(versions.some(version => version.title === secondTitle && (version.name ?? "").includes(second)), `a version holds the second copy, named after its file: ${JSON.stringify(versions.map(version => version.name))}`);
    same((JSON.parse(readFileSync(join(whole, "course.json"), "utf8")) as { title: string }).title, "Reads whole", "the course itself is as it was");
    same(await page().locator("#cb-copies-title").count(), 0, "no copy is offered any more");
    await kbu.press("Escape");
    await page().locator("dialog[open]").waitFor({ state: "detached" }).catch(() => undefined);

    // The file is whole again (a sync finished, or the author put a copy back): Try again lists the course.
    writeFileSync(join(cut, "course.json"), good);
    await kbu.push("Try again");
    await page().getByRole("button", { name: "Open Cut short", exact: true }).waitFor();
    same(await page().locator("#cb-folder-notes").count(), 0, "nothing is said to be unread any more");
    await quit(app); app = undefined;
  });

  // ---- Stopped dead while saving -----------------------------------------------------------------------------------------
  // The application is stopped with SIGKILL, which gives it no warning and lets nothing finish, while a save is under
  // way: at the moment a save's own half-made file appears on the disk, or at a moment chosen by chance around it.
  const sha = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
  /** What a course's folder must be however the application was stopped. Read here from the disk, not by the application. */
  const wholeOnDisk = (root: string, course: string) => {
    const folder = join(root, "Courses", course);
    const record = JSON.parse(readFileSync(join(folder, "course.json"), "utf8")) as { id: string; title: string; file: { format: string; course: { title: string; summary: string; lessons: { blocks: unknown[] }[] } } };
    ok(record.id === course && record.file?.format === "course-builder" && typeof record.file.course?.title === "string" && Array.isArray(record.file.course.lessons), "course.json reads as a whole course");
    const described = existsSync(join(folder, "about")) ? readdirSync(join(folder, "about")).filter(name => name.endsWith(".json")) : [];
    for (const name of described) {
      const about = JSON.parse(readFileSync(join(folder, "about", name), "utf8")) as { type: string; name: string; print: string };
      const file = join(folder, "files", name.slice(0, -5));
      ok(typeof about.type === "string" && typeof about.name === "string" && existsSync(file), `${name} describes a file that is there`);
      same(sha(readFileSync(file)), about.print, `the bytes of ${name.slice(0, -5)} are the bytes its description was written for`);
    }
    const used = [...new Set([...JSON.stringify(record.file).matchAll(/\/course-media\/in-file\/([^"\\]+)/g)].map(found => found[1]))];
    for (const name of used) ok(described.includes(`${name}.json`), `the course shows ${name}, which is kept with it whole`);
    const versions = existsSync(join(folder, "versions")) ? readdirSync(join(folder, "versions")).filter(name => /^\d+\.json$/.test(name)) : [];
    for (const name of versions) {
      const version = JSON.parse(readFileSync(join(folder, "versions", name), "utf8")) as { course: string; time: number; file: { course: { lessons: unknown[] } } };
      ok(version.course === course && version.time === Number(name.slice(0, -5)) && Array.isArray(version.file?.course?.lessons), `version ${name} reads as a whole course`);
    }
    return { summary: record.file.course.summary, files: described.length, used, versions: versions.length, blocks: record.file.course.lessons.reduce((sum, lesson) => sum + lesson.blocks.length, 0) };
  };
  /**
   * Does something that makes the application save, and stops the application dead: at the moment a half-made file
   * of the kind given appears in the course's folder, or so many milliseconds after the act is done.
   * Answers the half-made files that stop left on the disk.
   */
  const stopDuring = async (running: Running, folder: string, when: RegExp | number, act: () => Promise<unknown>): Promise<string[]> => {
    const halves = () => everyFile(folder).filter(name => name.endsWith(".tmp"));
    const before = halves();
    for (const part of ["versions", "files", "about"]) mkdirSync(join(folder, part), { recursive: true });
    let stopped = false;
    const stop = () => { if (!stopped) { stopped = true; try { process.kill(running.pid, "SIGKILL"); } catch { /* It has already gone. */ } } };
    const left = gone(running);
    // Each folder a save writes in is watched by itself, so the system hands over the name of every file made there.
    // (A watch of the whole tree learns of a new file by listing the folder again, and misses one that has already
    // been renamed into place.)
    const watchers = typeof when === "number" ? [] : ["", "versions", "files", "about"].map(part => watchFolder(join(folder, part), (_event, name) => { if (name && when.test(part ? `${part}/${String(name)}` : String(name))) stop(); }));
    try {
      // Once the application is stopped, whatever the act was still waiting for fails: that is expected. A failure
      // while the application is still running is the act's own, and is said.
      let own: unknown;
      const acting = act().catch(error => { if (!stopped) own = error; });
      if (typeof when === "number") { await acting; await new Promise(done => setTimeout(done, when)); stop(); }
      await within(30000, left, `The application was not stopped: no file like ${String(when)} was being written.`).catch(error => { throw own ?? error; });
      await acting;
    } finally { for (const watcher of watchers) watcher.close(); }
    await running.app.close().catch(() => undefined);
    return halves().filter(name => !before.includes(name));
  };
  const stops = placesFor("stopped");
  const tally = { course: "", cut: 0, halves: 0, kept: 0, kills: 0 };
  await step("stopped dead ten times while typing is being saved: every time the course opens whole, at the words last kept or the words just typed", async () => {
    app = await beginIn(stops);
    const first = keys(page());
    await first.fill("Course title", "Stopped while saving");
    await first.press("Enter");
    await until(() => status(page()), words => words === "Started “Stopped while saving”.", "a course was started");
    await page().getByText(/^Draft kept on this computer at /).waitFor();
    const course = readdirSync(join(stops.courses, "Courses"))[0], folder = join(stops.courses, "Courses", course);
    tally.course = course;
    let last = wholeOnDisk(stops.courses, course).summary;
    for (let n = 1; n <= 10; n++) {
      const next = `Summary number ${n}, typed just before the application was stopped.`;
      // Odd turns stop it the moment the save's half-made file appears; even turns at a moment chosen by chance around the save.
      const cut = await stopDuring(app, folder, n % 2 ? /^course\.json\.[0-9a-f]{12}\.tmp$/ : 360 + Math.floor(Math.random() * 200), () => page().getByLabel("Summary", { exact: true }).fill(next));
      tally.kills++;
      if (cut.length) tally.cut++;
      tally.halves += cut.length;
      const now = wholeOnDisk(stops.courses, course);
      ok(now.summary === last || now.summary === next, `after stop ${n} the course holds the words last kept or the words just typed, never a mixture: ${now.summary.slice(0, 80)}`);
      if (now.summary === next) tally.kept++;
      app = await beginIn(stops);
      same(await page().locator("#cb-folder-notes").count(), 0, `after stop ${n} the application reads every course`);
      await page().getByRole("button", { name: "Open Stopped while saving", exact: true }).click();
      await until(() => heading(page()), found => found[0] === "Course details", `after stop ${n} the course opens`);
      same(await page().getByLabel("Summary", { exact: true }).inputValue(), now.summary, `after stop ${n} the application shows what the file holds`);
      last = now.summary;
    }
    console.log(`      ${tally.kills} stops; ${tally.cut} left a half-made file beside the course (the save was cut short); after ${tally.kept} the words just typed had been kept, after ${tally.kills - tally.kept} the words kept before`);
  });
  await step("stopped dead ten more times while a photograph is being kept and while a version is being kept: every file kept with the course has its bytes and its description, and every version reads", async () => {
    const course = tally.course, folder = join(stops.courses, "Courses", course);
    const openIt = async () => {
      await page().getByRole("button", { name: "Open Stopped while saving", exact: true }).click();
      await until(() => heading(page()), found => found[0] === "Course details", "the course opens");
    };
    // The course is open from the step before. Five photographs, each stopped at a different part of keeping it.
    // The fourth is stopped a moment after the photograph was placed and kept, so one photograph is in the course for the stops that follow.
    const parts: [string, RegExp | number][] = [["the photograph's bytes", /^files\/.+\.tmp$/], ["the photograph's description", /^about\/.+\.tmp$/], ["the course, as the photograph was placed", /^course\.json\.[0-9a-f]{12}\.tmp$/], ["a moment after the photograph was placed and kept", 300], ["the photograph's bytes", /^files\/.+\.tmp$/]];
    let withPhotograph = 0;
    for (const [n, [what, half]] of parts.entries()) {
      const mine = makePhotograph(join(work, "stopped", `Photograph ${n + 1}.png`), 1200 + n * 40, 800 + n * 10);
      await page().getByRole("button", { name: /^Open lesson 1, / }).click();
      await until(() => heading(page()), found => /^Lesson 1: /.test(found[0] ?? ""), "the lesson opens");
      await page().getByRole("button", { name: "Add a block at the end", exact: true }).click();
      await page().locator("dialog[open]").getByLabel("Find a block").fill("photograph");
      await page().locator("dialog[open]").getByRole("button", { name: /^Photograph/ }).first().click();
      await until(() => status(page()), words => /^Photograph added as block \d+\.$/.test(words), "a Photograph block was added");
      // The block itself is kept before the photograph is chosen, so the stop below is at the photograph.
      await new Promise(done => setTimeout(done, 1200));
      const before = wholeOnDisk(stops.courses, course);
      const input = page().locator('input[type="file"][accept*="image"]').last();
      const cut = await stopDuring(app!, folder, half, async () => {
        await input.setInputFiles(mine);
        await page().locator("dialog[open] textarea").fill(`Photograph ${n + 1}: a field under a wide sky.`);
        await page().locator("dialog[open]").getByRole("button", { name: "Place the photograph", exact: true }).click();
        if (typeof half === "number") await until(() => wholeOnDisk(stops.courses, course).used.length, count => count > before.used.length, "the photograph was placed, and the course was kept with it");
      });
      tally.kills++;
      if (cut.length) tally.cut++;
      tally.halves += cut.length;
      const now = wholeOnDisk(stops.courses, course);
      ok(now.files >= before.files && now.blocks >= before.blocks && before.used.every(name => now.used.includes(name)), `after the stop at ${what}, nothing that was kept is gone`);
      if (now.used.length > before.used.length) withPhotograph++;
      if (typeof half === "number") same(now.used.length, before.used.length + 1, "the photograph that was placed and kept is in the course, with its bytes and its description");
      app = await beginIn(stops);
      same(await page().locator("#cb-folder-notes").count(), 0, `after the stop at ${what}, the application reads every course`);
      await openIt();
      // Every photograph the course shows is drawn from the file kept with it.
      await page().locator('[data-view="files"]').click();
      await until(() => heading(page()), found => found[0] === "Files", "the Files screen opens");
      const listed = await page().locator("#cb-main").innerText();
      ok(now.files === 0 ? true : listed.includes(`${now.files} file`), `after the stop at ${what}, the application lists the ${now.files} files kept with the course: ${listed.slice(0, 200)}`);
      await page().locator('[data-view="write"]').click();
      await until(() => heading(page()), found => found[0] === "Course details" || /^Lesson 1: /.test(found[0] ?? ""), "the course is shown again");
      if (!(await heading(page()))[0].startsWith("Course details")) { await page().getByRole("button", { name: "Course details and lessons", exact: true }).click(); await until(() => heading(page()), found => found[0] === "Course details", "the course details open"); }
    }
    // Five versions, each stopped while its file was being written.
    await page().getByRole("button", { name: "Close this course", exact: true }).click();
    await until(() => status(page()), words => words === "“Stopped while saving” is kept in Your courses.", "the course was kept and closed");
    let versionsKept = 0;
    for (let n = 1; n <= 5; n++) {
      const before = wholeOnDisk(stops.courses, course);
      await page().getByRole("button", { name: "Versions of Stopped while saving", exact: true }).click();
      await page().locator("dialog[open] h2", { hasText: "Versions of “Stopped while saving”" }).waitFor();
      await page().getByLabel("Name for this version (optional)").fill(`Version ${n}, kept as the application was stopped`);
      const cut = await stopDuring(app!, folder, n % 2 ? /^versions\/.+\.tmp$/ : Math.floor(Math.random() * 60), () => page().keyboard.press("Enter"));
      tally.kills++;
      if (cut.length) tally.cut++;
      tally.halves += cut.length;
      const now = wholeOnDisk(stops.courses, course);
      ok(now.versions >= before.versions, `after stop ${n} while a version was kept, every version kept before is still there`);
      if (now.versions > before.versions) versionsKept++;
      app = await beginIn(stops);
      same(await page().locator("#cb-folder-notes").count(), 0, `after stop ${n} while a version was kept, the application reads every course`);
      await page().getByRole("button", { name: "Versions of Stopped while saving", exact: true }).click();
      await page().locator("dialog[open] h2", { hasText: "Versions of “Stopped while saving”" }).waitFor();
      await until(() => page().locator("dialog[open] .cb-version").count(), count => count >= now.versions, `after stop ${n}, the application lists the ${now.versions} versions on the disk`);
      ok(!(await page().locator("dialog[open]").innerText()).includes("could not be read"), `after stop ${n}, no version is said to be unreadable`);
      await page().keyboard.press("Escape");
      await until(() => page().locator("dialog[open]").count(), open => open === 0, "the versions window closed");
    }
    const end = wholeOnDisk(stops.courses, course);
    console.log(`      ${tally.kills} stops in all; ${tally.cut} of them left a half-made file (the write was cut short). The course now has ${end.blocks} blocks, ${end.files} files kept with it (${end.used.length} shown in it, ${withPhotograph} placed before a stop), ${end.versions} versions (${versionsKept} kept before a stop)`);
    ok(tally.kills >= 20, "the application was stopped at least twenty times");
    ok(tally.cut >= 5, `at least five of the stops cut a write short (${tally.cut} did), so the stops were in the middle of saving`);
    ok(withPhotograph >= 1 && end.used.length >= 1, "a photograph that was placed is still in the course after the stops that followed");
    await quit(app!); app = undefined;
    // The half-made files those stops left are cleared away at a later start, once they are old enough to be nobody's work in hand.
    const halves = everyFile(folder).filter(name => name.endsWith(".tmp"));
    same(halves.length, tally.halves, "each stop that cut a write short left its half-made file, and nothing else did");
    const long = new Date(Date.now() - 20 * 60 * 1000);
    for (const name of halves) utimesSync(join(folder, name), long, long);
    app = await beginIn(stops);
    await until(() => status(page()), words => words.includes(`${halves.length} unfinished saves from an earlier run were cleared away; every course is as it was last kept.`), "a later start clears the half-made files away, and says so");
    same(everyFile(folder).filter(name => name.endsWith(".tmp")), [], "none is left");
    same(wholeOnDisk(stops.courses, course), end, "and the course, its files and its versions are exactly as they were");
    await quit(app); app = undefined;
  });

  // ---- A course with the newer kinds of block ----------------------------------------------------------------------------
  const sampleRun = placesFor("sample");
  let samplePublished = { folder: "", name: "" };
  await step("a course file holding fourteen more kinds of block opens from the menu; each lesson is drawn in the preview at desktop and at phone width, and a download link there says where it works (axe on each)", async () => {
    // The sample reads one picture by a path from the repository's own folder.
    const here = process.cwd();
    process.chdir(repo);
    const sample = (() => { try { return sampleFile(); } finally { process.chdir(here); } })();
    const file = join(work, "sample", "Sample of every new block.course.json");
    writeFileSync(file, JSON.stringify(sample));
    app = await beginIn(sampleRun);
    await answer(app, { open: file });
    await menu(app, "File", "Open a course file");
    await until(() => status(page()), words => words.startsWith("Opened “Sample of every new block”"), "the course file opened", 30000);
    same(await status(page()), "Opened “Sample of every new block” from Sample of every new block.course.json. It is kept in Your courses.", "with everything in it");
    const blocks = sample.course.lessons.map(lesson => lesson.blocks.length);
    for (const lesson of sample.course.lessons) for (const block of lesson.blocks) kindsShown.add(block.kind);
    for (const [width, name] of [[1280, "desktop"], [390, "phone"]] as const) {
      const shown = await everyLesson(width, name, "the sample course", blocks);
      console.log(`      at ${name} width: ${shown.lessons} lessons, ${shown.blocks} blocks, ${shown.pictures} pictures`);
    }
    // A download link in the preview: the browser engine's own downloads are off, so the preview says where the link works.
    await page().locator('input[name="cb-device"][value="desktop"]').check();
    const at = sample.course.lessons.findIndex(lesson => lesson.blocks.some(block => block.kind === "downloads"));
    await page().locator("#cb-preview-shown").selectOption({ index: at + 1 });
    await until(async () => (await player(`#lesson-${at + 1}`)).evaluate(() => window.innerWidth).catch(() => 0), got => got === 1280, "the lesson with downloads is shown");
    const frame = await player(`#lesson-${at + 1}`);
    const links = frame.locator("#view a[download]");
    same(await links.count(), 3, "the lesson's three download links are drawn");
    for (const n of [0, 2]) {
      await links.nth(n).focus();
      await page().keyboard.press("Enter");
      await until(() => status(page()), words => words === "A download link saves its file in the published course. The preview does not save files.", "the builder says where a download link works");
      await until(() => frame.locator("#preview-note").innerText(), words => words === "A download link saves its file in the published course. The preview does not save files.", "and so does the preview itself");
    }
    ok(!frame.isDetached() && frame.url().endsWith(`#lesson-${at + 1}`), "the preview stays where it was");
    same(app.errors, [], "and nothing went wrong");
    ok((await page().locator(".cb-preview").innerText()).includes("A download link saves its file only in the published course."), "the words above the preview say so too");
  }, 8 * 60 * 1000);
  await step("the sample course publishes from the application, and the package checker takes the whole of it in both packages", async () => {
    const kbs = keys(page());
    await kbs.push("Publish", { back: true });
    await page().locator("dialog[open] h2", { hasText: "Publish" }).waitFor();
    await kbs.push("Publish", { next: true });
    const said = await until(() => page().locator("dialog[open]").innerText(), words => /Published: three files are in |could not|cannot|was not/.test(words), "the sample course was published", 180000);
    const folder = /Published: three files are in (.+?)\.(\s|$)/.exec(said)?.[1];
    ok(folder && existsSync(folder), `the sample course was published: ${said.slice(-600)}`);
    const name = readdirSync(folder).find(file => file.endsWith("-web.zip"))!.replace(/-web\.zip$/, "");
    samplePublished = { folder, name };
    for (const kind of ["web", "scorm12"]) ok((await listed(join(folder, `${name}-${kind}.zip`))).some(inZip => inZip.endsWith("meeting-notes-5a1e0c2d.txt")), `the ${kind} package carries the document the Downloads block links to`);
    console.log(`      ${await check(folder, "sample", name)}`);
    await kbs.press("Escape");
  }, 12 * 60 * 1000);
  await step("the window itself cannot be sent to a file kept with a course: it stays on the builder's page, with the course still open", async () => {
    const [course] = readdirSync(join(sampleRun.courses, "Courses"));
    const address = `/kept/${course}/portrait-7b3f9a10.webp`;
    same(await page().evaluate(kept => fetch(kept).then(got => [got.status, got.headers.get("content-type")]), address), [200, "image/webp"], "the photograph is there to be read as data");
    const before = await heading(page());
    // The window is asked to go there, as a link or a script could ask. (Nothing after this step asks the page to wait.)
    await page().evaluate(kept => { location.href = kept; }, address);
    await new Promise(done => setTimeout(done, 800));
    same(await app!.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.getURL()), "course-builder://app/", "the window stays on the builder's own page");
    same(await heading(page()), before, "with the course still open in it");
    await quit(app!); app = undefined;
  });
  await step("between them, the courses this run opened, previewed and published in the application hold every kind of block the builder offers", async () => {
    const offered = [...readFileSync(join(repo, "lib/courses/builder/kinds.ts"), "utf8").matchAll(/^  \{ kind: "(\w+)"/gm)].map(found => found[1]);
    same(offered.length, 28, "the builder's list of blocks has 28 kinds");
    same(offered.filter(kind => !kindsShown.has(kind)), [], "each of them was in a course this run previewed lesson by lesson and published");
    console.log(`      ${kindsShown.size} kinds: ${[...kindsShown].sort().join(", ")}`);
  });
  await step("a start clears the unfinished settings file an earlier run left in the application's own data folder and no other file, and an ordinary close leaves none", async () => {
    const own = placesFor("left-settings");
    // What a run leaves when it ends in the middle of writing its settings, beside two files that are not the application's.
    const left = join(own.data, "settings.json.414e8ea1807d.tmp"), others = [join(own.data, "settings.json.tmp"), join(own.data, "notes.414e8ea1807d.tmp")];
    writeFileSync(left, '{ "window": {');
    for (const other of others) writeFileSync(other, "not the application's");
    const running = await beginIn(own);
    ok(!existsSync(left), "the file the writer left is gone once the application has started");
    same(others.map(path => readFileSync(path, "utf8")), ["not the application's", "not the application's"], "files with other names are as they were");
    // Closed as a person closes it. The window's place is written as it closes, and the application waits for that.
    await quit(running);
    same(readdirSync(own.data).filter(name => /^settings\.json\.[0-9a-f]{12}\.tmp$/.test(name)), [], "closing left no unfinished settings file");
    const kept = JSON.parse(readFileSync(join(own.data, "settings.json"), "utf8")) as { coursesFolder?: string; window?: { width: number } };
    ok(kept.coursesFolder === own.courses && (kept.window?.width ?? 0) > 0, `the settings file is whole and holds the window's place: ${JSON.stringify(kept)}`);
  });
  await step("told to find a proxy, as Windows tells every program unless a person has turned that off, the engine looks for none: no proxy script is asked for and no name is looked up, in the application and in its self-check", async () => {
    // A run with folders of its own, started with the switch that tells the engine to detect a proxy. On Windows that
    // setting comes from the computer and reaches the engine a moment after it starts; here it is given at the start,
    // and the engine acts on it when it is first asked which proxy an address would go through. Asking sends nothing.
    const own = placesFor("told-to-find-a-proxy");
    const running = await beginIn(own, ["--proxy-auto-detect"]);
    same(await running.app.evaluate(({ app }) => app.commandLine.hasSwitch("proxy-auto-detect")), true, "the run was started with the switch that tells the engine to detect a proxy");
    same(await running.app.evaluate(({ session }) => session.defaultSession.resolveProxy("https://course-builder-e2e.invalid/")), "DIRECT", "asked which proxy an address would go through, the session answers none");
    await quit(running);
    const seen = readNetLog(running.netLog);
    same(seen.network, [], "the engine's record holds no search for a proxy, no name looked up and no socket");
    same(seen.addresses, [], "and names no address (a search looks up the name wpad)");
    same(seen.noted, ["PROXY_CONFIG_CHANGED (NONE): settings that say to connect directly"], "what the record names and does not count is the engine's note that it connects directly");
    same(netLogEntries(running.netLog, "PROXY_CONFIG_CHANGED").map(entry => JSON.stringify(entry.new_config)), ["{}"], "the engine noted its proxy settings once, and they say to connect directly");
    for (const settings of netLogEntries(running.netLog, "DNS_CONFIG_CHANGED")) same([settings.secure_dns_mode, (settings.doh_config as { servers: unknown[] }).servers], [0, []], "names are not looked up over a secure channel to a name service");
    // The self-check, told the same thing: its own record, and a record kept from the very start of its run.
    const folder = join(work, "self check told to find a proxy"), outside = join(work, "self-check-told-to-find-a-proxy.json");
    const done = await selfCheck(folder, ["--proxy-auto-detect", `--log-net-log=${outside}`, "--net-log-capture-mode=Everything"]);
    same([done.code, done.report?.passed, done.report?.outboundRequests], [0, true, 0], `the self-check passes with no outbound request:\n${done.out.slice(-2000)}`);
    const network = done.report!.steps.find(one => one.step === "Nothing was sent or fetched over the network");
    ok(network?.result === "pass" && network.reason.includes("no search for a proxy, no name looked up and no connection"), `its network step says what it found: ${network?.reason}`);
    const whole = readNetLog(outside);
    same([whole.network, whole.addresses], [[], []], "the record of that whole run, from its start, holds no search for a proxy and no address");
    same(watch.asked, [], "and the proxy every run is told to use was asked for nothing");
    console.log(`      told to detect a proxy: ${seen.events} entries in the application's record and ${whole.events} in the self-check's, none of them a search for a proxy, a lookup or a socket; ${done.report!.steps.length} self-check steps passed`);
  });
  await step("the watch is a real one: a request made on purpose, outside the application's own rules, is in the engine's record; even then its name is not looked up, and the proxy the run was told to use is not asked", async () => {
    // A run of its own, with its own folders, whose record is not read with the others. The request is made from the
    // main process, in a session of its own, to a name that does not exist.
    const control: Places = { work: join(work, "control"), data: join(work, "control", "application data"), courses: join(work, "control", "courses") };
    mkdirSync(control.data, { recursive: true });
    writeFileSync(join(control.data, "settings.json"), JSON.stringify({ coursesFolder: control.courses }));
    const running = await start(control, watch);
    const answer = await running.app.evaluate(async ({ session }) => { try { return `answered ${(await session.fromPartition("e2e-control").fetch("http://course-builder-e2e.invalid/control")).status}`; } catch (error) { return String(error); } });
    await quit(running);
    const seen = readNetLog(running.netLog);
    ok(seen.network.some(name => name.startsWith("URL_REQUEST")) && seen.addresses.some(address => address.includes("course-builder-e2e.invalid")), `the net log recorded it: ${seen.network.slice(0, 6).join(", ")}`);
    ok(answer.includes("ERR_NAME_NOT_RESOLVED"), `the request ended with its name not found: ${answer}`);
    same(seen.network.filter(name => /HOST_RESOLVER|DNS_|UDP_|SOCKET_ALIVE|SOCKET_OPEN|PAC_|WPAD/.test(name)), [], "the name was answered by the application's own rule: the record holds no lookup, no socket and no search for a proxy");
    same(netLogEntries(running.netLog, "PROXY_CONFIG_CHANGED").map(entry => JSON.stringify(entry.new_config)), ["{}"], "the engine's proxy settings say to connect directly");
    same(watch.asked, [], "and the proxy the run was told to use was asked for nothing: the application uses no proxy");
  });
  await step("no network request left the application in any of its runs", async () => {
    const logs = readdirSync(work).filter(name => /^net-log-\d+\.json$/.test(name));
    same(logs.length, launched, "each run kept a record of its network use");
    const network: string[] = [], addresses: string[] = [];
    let events = 0;
    for (const log of logs) { const seen = readNetLog(join(work, log)); events += seen.events; network.push(...seen.network); addresses.push(...seen.addresses); }
    console.log(`      ${logs.length} runs of the application, ${events} entries in the engine's network record, ${network.length} of them a request, a search for a proxy, a lookup or a connection; the proxy every run was told to use was asked for ${watch.asked.length} things`);
    same(network, [], "the network record holds no request, no search for a proxy, no name looked up and no connection");
    same(addresses, [], "and no address");
    same(watch.asked, [], "nothing asked the proxy for anything");
    outbound = network.length + watch.asked.length;
  });
} catch (error) {
  failed = error;
  console.log(`\n${error instanceof Error ? error.stack ?? error.message : String(error)}`);
  if (app) {
    // A page that has stopped answering is not waited for: each of these gives up after a few seconds.
    const seen = <T,>(read: Promise<T>, none: T) => within(5000, read, "no answer").catch(() => none);
    console.log("\nOn the screen when it failed:");
    console.log(`  headings: ${(await seen(heading(app.page), [])).join(" | ")}`);
    console.log(`  status: ${await seen(status(app.page), "")}`);
    console.log(`  focus: ${JSON.stringify(await seen(focus(app.page), null))}`);
    console.log(`  ${(await seen(controls(app.page), [])).join("\n  ")}`);
    console.log(`  the application: ${await stateOf(app)}`);
    if (app.errors.length) console.log(`  errors: ${app.errors.join(" | ")}`);
    await seen(app.page.screenshot({ path: join(work, "failed.png") }), undefined);
    console.log(`  picture: ${join(work, "failed.png")}`);
  }
} finally {
  if (app) {
    const running = app;
    // Closed as it would be by a person; if it does not close, this run's own application is stopped by its process id.
    await within(15000, running.app.close(), "it did not close").catch(() => { try { process.kill(running.pid, "SIGKILL"); } catch { /* It has already gone. */ } });
  }
  await watch.stop();
}
if (!failed && !process.env.KEEP_WORK) rmSync(work, { recursive: true, force: true });
const violations = axeResults.reduce((sum, one) => sum + one.violations, 0);
console.log(`\naxe (wcag2a, wcag2aa, wcag21a, wcag21aa), ${axeResults.length} screens:`);
for (const one of axeResults) console.log(`  ${one.violations} violations  ${one.screen}${one.rules.length ? `  (${one.rules.join(", ")})` : ""}`);
console.log(`\n${stepCount()} steps, ${report().failures.length} failed. axe violations: ${violations} on ${axeResults.length} screens. Network use by the application, in the engine's record of every run: ${outbound ?? "not counted, the run stopped before its last step"}.`);
process.exit(failed ? 1 : 0);
