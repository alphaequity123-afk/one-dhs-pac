/**
 * The end-to-end run: the REAL application, started as a person starts it, from an empty courses folder to a published
 * course, by keyboard. Each step is numbered and says what it proved. Run it with: npm run desktop:test
 * (desktop/scripts/e2e.mjs builds the application first and gives it a screen on a computer that has none).
 */
import { createHash } from "node:crypto";
import { chmodSync, copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { zipFile, zipFiles } from "../../main/zip-read.ts";
import {
  answer, axe, axePath, axeResults, controls, desktop, electronPath, fitsItsWindow, focus, heading, keys, makePhotograph, menu, notFound, ok, quit, readNetLog, refusingProxy, repo, report, run, same, start,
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
const begin = async () => { launched++; return start(places, watch); };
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
  await step("a crash in the middle of a save loses nothing: the last kept copy opens, and the half-written file is cleared away", async () => {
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
  const player = async (hash = "") => { const frame = await until(() => page().frames().find(one => one.url().includes("/preview.html") && one.url().endsWith(hash) && !one.isDetached()), Boolean, `the preview has a frame${hash ? ` at ${hash}` : ""}`); return frame!; };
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
    for (const words of ["The web copy. Unzip it and open index.html to see the course in a browser, or put its files on any web server.", "The TrainLink file (SCORM 1.2). Add it to a learning system such as TrainLink as it is, without unzipping it.", "The course file. It is what One DSD takes in, and it opens in Course Builder again at any time."]) ok(after.includes(words), `it says: ${words}`);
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
    ok((await page().locator("dialog[open]").innerText()).includes("The course file. It is what One DHS takes in, and it opens in Course Builder again at any time."), "it says which application takes the course file");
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
    // Seen from outside: a record kept from the very start of that run, and the proxy.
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
  await step("the Equity Analysis Toolkit course opens as a copy and publishes; its packages hold the same files, byte for byte, as the command line makes", async () => {
    const kb5 = keys(page());
    await kb5.push("Open the Equity Analysis Toolkit course");
    await until(() => status(page()), words => words.startsWith("A copy of “") && words.includes("is open. It is kept in Your courses; the course in One DSD stays as it is."), "the Toolkit course opened as a copy", 60000);
    await axe(page(), "Course details of the Toolkit course");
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
    await kb5.press("Escape");
    await kb5.push("Close this course", { back: true });
    await until(() => status(page()), words => /is kept in Your courses\.$/.test(words), "the course was kept and closed");
  });

  // ---- Nothing leaves the computer -----------------------------------------------------------------------------------
  await step("every file the pages asked the application for was there: the player's files and the program's media", async () => {
    same(notFound, [], "nothing of the player or the media was asked for and not found");
  });
  await step("the application quits from its menu", async () => { await quit(app!); app = undefined; });
  await step("the watch is a real one: a request made on purpose, outside the application's own rules, is seen by it", async () => {
    // A run of its own, with its own folders. The request goes to a name that does not exist, by way of the refusing proxy.
    const control: Places = { work: join(work, "control"), data: join(work, "control", "application data"), courses: join(work, "control", "courses") };
    mkdirSync(control.data, { recursive: true });
    writeFileSync(join(control.data, "settings.json"), JSON.stringify({ coursesFolder: control.courses }));
    const running = await start(control, watch);
    await running.app.evaluate(async ({ session }) => { await session.fromPartition("e2e-control").fetch("http://course-builder-e2e.invalid/control").catch(() => undefined); });
    await until(() => watch.asked, asked => asked.length === 1, "the proxy saw the request made on purpose");
    await quit(running);
    const seen = readNetLog(running.netLog);
    ok(seen.network.some(name => name.startsWith("URL_REQUEST")) && seen.addresses.some(address => address.includes("course-builder-e2e.invalid")), `the net log recorded it: ${seen.network.slice(0, 6).join(", ")}`);
    same(watch.asked.splice(0), ["GET http://course-builder-e2e.invalid/control"], "and that was the only thing the proxy was asked for, in every run");
  });
  await step("no network request left the application in any of its runs", async () => {
    const logs = readdirSync(work).filter(name => /^net-log-\d+\.json$/.test(name));
    same(logs.length, launched, "each run kept a record of its network use");
    const network: string[] = [], addresses: string[] = [];
    let events = 0;
    for (const log of logs) { const seen = readNetLog(join(work, log)); events += seen.events; network.push(...seen.network); addresses.push(...seen.addresses); }
    console.log(`      ${logs.length} runs of the application, ${events} entries in the engine's network record, ${network.length} of them a request, a lookup or a connection; ${watch.asked.length} requests reached the proxy`);
    same(network, [], "the network record holds no request, no name looked up and no connection");
    same(addresses, [], "and no address");
    same(watch.asked, [], "nothing asked the proxy for anything");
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
console.log(`\n${stepCount()} steps, ${report().failures.length} failed. axe violations: ${violations} on ${axeResults.length} screens. Outbound requests from the application: ${watch.asked.length}.`);
process.exit(failed ? 1 : 0);
