/**
 * Checks the two packages `npm run course:export` writes for a slide course, as they are delivered: the web copy
 * (<slug>-web.zip) and the TrainLink file (<slug>-scorm12.zip). The twin of scripts/courses/check-packages.mjs for
 * lesson courses. Every check names what it looks for; the first one that fails stops the run.
 *
 *   - the files: imsmanifest.xml at the root of the SCORM package, valid against the three bundled XSDs (xmllint), its
 *     identifier course-<course id>, no author note anywhere, and the same bytes when the course is exported again;
 *   - the web copy over http and from file://, walked by keyboard alone from the start page to the end page;
 *   - the SCORM package in the stand-in learning system (scripts/courses/package/stand-in.html), by keyboard:
 *     incomplete at launch, Exit course and relaunch resume at the saved slide, completed once every main slide is
 *     seen, still completed on a later visit, suspend_data under 4,096 characters, and no score, interaction or
 *     objective calls;
 *   - every slide's recording, played from both packages: as long as the course says, with its captions;
 *   - every file a button hands over, taken by keyboard from both packages, whole and under its own name;
 *   - axe on every slide of both packages at 1440 pixels (slide view) and 390 (reading view);
 *   - reflow: no sideways scrolling on any slide at 320 and 640 pixels.
 *
 * Usage: node scripts/slides/check-packages.mjs [course.slides.json] [--media folder]
 *   (default: the example course in tests/fixtures/slides/, with its files in tests/fixtures/slides/files)
 *
 * Playwright and axe-core are not part of the application. Give their places when they are not found:
 *   PLAYWRIGHT=/path/to/node_modules/playwright AXE=/path/to/axe.min.js
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, extname, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { unnumberedWords } from "../../lib/slides/unnumbered.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT || "playwright");
const axe = readFileSync(process.env.AXE || require.resolve("axe-core/axe.min.js"), "utf8");

const args = process.argv.slice(2);
const source = args.find(arg => arg.endsWith(".slides.json")) ?? join(root, "tests/fixtures/slides/example.slides.json");
const mediaAt = args.indexOf("--media");
const mediaFolder = mediaAt >= 0 ? args[mediaAt + 1] : args.some(arg => arg.endsWith(".slides.json")) ? null : join(root, "tests/fixtures/slides/files");
const file = JSON.parse(readFileSync(source, "utf8"));
// Learners see titles without slide numbers or counts (lib/slides/unnumbered.ts), so the checks expect the same.
const course = unnumberedWords(file.course);
const slides = course.sections.flatMap(section => section.slides);
// The player's welcome back names the section when the course has more than one, and never a slide number.
const welcomeBack = slide => {
  const section = course.sections.find(entry => entry.slides.includes(slide));
  return course.sections.length > 1 ? `Welcome back. Continue in ${section.title}, at ${slide.title}.` : `Welcome back. Continue at ${slide.title}.`;
};
const main = slides.filter(slide => !slide.extra);

let checks = 0;
const ok = (value, message) => { checks++; assert.ok(value, message); };
const same = (value, expected, message) => { checks++; assert.deepEqual(value, expected, message); };

// ---------------------------------------------------------------------------------------------------------------
// The packages, written by the command the owner runs, twice.

const work = mkdtempSync(join(tmpdir(), "slide-packages-"));
const out = join(root, "dist/courses");
const names = { web: `${course.slug}-web.zip`, scorm: `${course.slug}-scorm12.zip` };
const hadOut = existsSync(out);
const exportOnce = () => {
  const run = spawnSync(process.execPath, ["scripts/courses/export.ts", source, ...(mediaFolder ? ["--media", mediaFolder] : [])], { cwd: root, encoding: "utf8" });
  if (run.status !== 0) throw new Error(`The export did not finish:\n${run.stderr || run.stdout}`);
  return Object.fromEntries(Object.entries(names).map(([kind, name]) => [kind, readFileSync(join(out, name))]));
};
const first = exportOnce();
const second = exportOnce();
for (const kind of ["web", "scorm"]) {
  const hash = data => createHash("sha256").update(data).digest("hex");
  same(hash(second[kind]), hash(first[kind]), `${names[kind]}: the same course gives the same bytes`);
  writeFileSync(join(work, names[kind]), first[kind]);
}
for (const name of Object.values(names)) rmSync(join(out, name), { force: true });
if (!hadOut && existsSync(out) && !readdirSync(out).length) rmSync(join(root, "dist"), { recursive: true, force: true });

for (const [kind, folder] of [["web", "web"], ["scorm", "lms/course"]]) {
  mkdirSync(join(work, folder), { recursive: true });
  const unzip = spawnSync("unzip", ["-q", join(work, names[kind]), "-d", join(work, folder)], { encoding: "utf8" });
  if (unzip.status !== 0) throw new Error(`${names[kind]} did not unzip: ${unzip.stderr}`);
}
writeFileSync(join(work, "lms/index.html"), readFileSync(join(root, "scripts/courses/package/stand-in.html")));

// ---------------------------------------------------------------------------------------------------------------
// The files

const scormFolder = join(work, "lms/course");
const manifest = readFileSync(join(scormFolder, "imsmanifest.xml"), "utf8");
ok(manifest.includes(`identifier="course-${course.id}"`), "SCORM: the manifest's identifier is course-<course id>");
const lint = spawnSync("xmllint", ["--nonet", "--noout", "--schema", "adlcp_rootv1p2.xsd", "imsmanifest.xml"], { cwd: scormFolder, encoding: "utf8" });
same(lint.status, 0, `SCORM: imsmanifest.xml validates against the bundled XSDs\n${lint.stderr}`);
ok(!existsSync(join(work, "web/imsmanifest.xml")), "web copy: no manifest");
const walkFiles = folder => readdirSync(folder, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? walkFiles(join(folder, entry.name)) : [join(folder, entry.name)]);
const notes = slides.map(slide => slide.authorNote).filter(Boolean);
for (const path of [...walkFiles(join(work, "web")), ...walkFiles(scormFolder)]) {
  if (!/\.(html|js|css|xml|vtt|json)$/.test(path)) continue;
  const text = readFileSync(path, "utf8");
  for (const note of notes) ok(!text.includes(note), `${relative(work, path)}: no author note`);
  ok(!text.includes("authorNote"), `${relative(work, path)}: no author notes kept`);
}

// ---------------------------------------------------------------------------------------------------------------
// A server for the unzipped packages, and a browser

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".xml": "text/xml", ".xsd": "text/xml", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".mp4": "video/mp4", ".vtt": "text/vtt", ".woff2": "font/woff2", ".pdf": "application/pdf" };
const server = createServer((request, response) => {
  const path = join(work, decodeURIComponent(new URL(request.url, "http://x").pathname));
  if (!path.startsWith(work) || !existsSync(path) || statSync(path).isDirectory()) return response.writeHead(404).end();
  const { size } = statSync(path), range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range ?? "");
  const from = range ? Number(range[1]) : 0, to = range?.[2] ? Number(range[2]) : size - 1;
  response.writeHead(range ? 206 : 200, { "Content-Type": TYPES[extname(path)] ?? "application/octet-stream", "Accept-Ranges": "bytes", "Content-Length": to - from + 1, ...(range ? { "Content-Range": `bytes ${from}-${to}/${size}` } : {}) });
  createReadStream(path, { start: from, end: to }).pipe(response);
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const http = `http://127.0.0.1:${server.address().port}`;
const fileUrl = pathToFileURL(work).href;
const browser = await chromium.launch();

/** A page that keeps every error and every request that leaves the packages. */
async function open(viewport = { width: 1440, height: 900 }, setup) {
  const context = await browser.newContext({ viewport, reducedMotion: "reduce" });
  if (setup) await context.addInitScript(setup);
  const page = await context.newPage(), problems = [];
  page.setDefaultTimeout(15000);
  page.on("pageerror", error => problems.push(error.message));
  page.on("console", message => { if (message.type() === "error") problems.push(message.text()); });
  // A full browser shows a PDF with a viewer of its own, which is at an address inside the browser.
  context.on("request", request => { if (!request.url().startsWith(http) && !request.url().startsWith(fileUrl) && !/^(data|blob|chrome-extension):/.test(request.url())) problems.push(`outside: ${request.url()}`); });
  return { context, page, problems };
}

const focused = view => view.locator("body").evaluate(() => {
  const node = document.activeElement;
  return node ? { id: node.id, tag: node.tagName.toLowerCase(), text: node.textContent.trim().replace(/\s+/g, " ") } : null;
});

async function tabTo(page, view, matches, what, most = 120) {
  for (let n = 0; n < most; n++) {
    await page.keyboard.press("Tab");
    const now = await focused(view);
    if (now && matches(now)) return now;
  }
  throw new Error(`Tab never reached ${what}`);
}

/** From the slide on screen, by Tab and Enter alone, to slide `to` (an index into `slides`). */
async function keyboardTo(page, view, from, to, where) {
  for (let n = from; n < to; n++) {
    await view.locator(`.stage[data-slide="${slides[n].id}"]`).waitFor();
    const now = await focused(view);
    same([now?.id, now?.tag, now?.text], ["slide-title", "h1", slides[n].title], `${where}: slide ${n + 1} opens with the focus on its heading`);
    await tabTo(page, view, f => f.id === "next", `Next on slide ${n + 1}`);
    await page.keyboard.press("Enter");
  }
}

async function beginByKeyboard(page, view, where) {
  await view.locator("#slide-title").waitFor();
  same((await focused(view))?.id, "slide-title", `${where}: the start page's heading has the focus`);
  await tabTo(page, view, f => f.text === "Begin without sound" || f.text === "Begin", "Begin");
  await page.keyboard.press("Enter");
}

async function noViolations(view, what) {
  await view.locator("body").evaluate((_, code) => { if (!window.axe) (0, eval)(code); }, axe);
  const result = await view.locator("body").evaluate(() => window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] } }));
  same(result.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(" ")).slice(0, 4).join(", ")}`), [], `${what}: axe finds nothing`);
}

const sideways = page => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** A learning system that answers and keeps nothing, so the SCORM page runs as it does in one. */
const quietApi = () => {
  const values = {};
  window.API = {
    LMSInitialize: () => "true", LMSFinish: () => "true", LMSCommit: () => "true", LMSGetLastError: () => "0", LMSGetErrorString: () => "", LMSGetDiagnostic: () => "",
    LMSGetValue: key => values[key] ?? (key === "cmi.core.lesson_status" ? "not attempted" : ""), LMSSetValue: (key, value) => { values[key] = String(value); return "true"; },
  };
};

// ---------------------------------------------------------------------------------------------------------------

/** The web copy by keyboard alone, from the start page to the end page. */
async function webWalk(name, address) {
  const { context, page, problems } = await open();
  await page.goto(address);
  await beginByKeyboard(page, page, name);
  await keyboardTo(page, page, 0, slides.length, name);
  await page.locator("h1", { hasText: "You have reached the end" }).waitFor();
  same((await focused(page))?.text, "You have reached the end", `${name}: the end page's heading has the focus`);
  same(problems, [], `${name}: no errors and no outside requests`);
  await context.close();
}

/** The SCORM package in the stand-in learning system, by keyboard alone. */
async function scormWalk() {
  const { context, page, problems } = await open({ width: 1440, height: 900 }, () => {
    if (window !== window.top || location.protocol === "about:") return;
    let real;
    const calls = JSON.parse(sessionStorage.getItem("calls") || "[]");
    Object.defineProperty(window, "API", { get: () => real, set: api => {
      real = Object.fromEntries(Object.entries(api).map(([name, f]) => [name, (...a) => { calls.push([name, ...a]); sessionStorage.setItem("calls", JSON.stringify(calls)); return f(...a); }]));
    } });
  });
  const frame = page.frameLocator("#sco");
  const kept = () => page.evaluate(() => JSON.parse(localStorage.getItem("cmi12")));
  await page.goto(`${http}/lms/index.html?strict=1`);
  await frame.locator("#exit-course").waitFor();
  same((await kept())["cmi.core.lesson_status"], "incomplete", "SCORM: incomplete at launch");
  await frame.locator("#slide-title").focus();
  await beginByKeyboard(page, frame, "SCORM");
  const half = Math.max(1, Math.floor(slides.length / 2));
  await keyboardTo(page, frame, 0, half, "SCORM");
  await frame.locator(`.stage[data-slide="${slides[half].id}"]`).waitFor();
  same((await kept())["cmi.core.lesson_location"], slides[half].id, "SCORM: the place is the slide on screen");
  same((await kept())["cmi.core.lesson_status"], "incomplete", "SCORM: still incomplete halfway");
  await tabTo(page, frame, f => f.id === "exit-course", "Exit course", 200);
  await page.keyboard.press("Enter");
  await frame.getByRole("heading", { name: "Your progress is saved" }).waitFor();
  same((await kept())["cmi.core.exit"], "suspend", "SCORM: kept on leaving");

  // Relaunch: offered the saved slide, and on by keyboard to the end.
  await page.reload();
  await frame.locator(".resume p").waitFor();
  same(await frame.locator(".resume p").innerText(), welcomeBack(slides[half]), "SCORM: relaunch offers the saved slide");
  await frame.locator("#slide-title").focus();
  await tabTo(page, frame, f => f.text === "Continue", "Continue");
  await page.keyboard.press("Enter");
  await keyboardTo(page, frame, half, slides.length, "SCORM, resumed");
  await frame.locator("h1", { hasText: "You have reached the end" }).waitFor();
  same((await kept())["cmi.core.lesson_status"], "completed", "SCORM: completed once every main slide is seen");
  const data = (await kept())["cmi.suspend_data"];
  ok(data.length < 4096, `SCORM: suspend_data is under 4,096 characters (${data.length})`);

  // A later visit keeps it completed.
  await page.reload();
  await frame.locator("#exit-course").waitFor();
  await frame.getByRole("button", { name: /^Begin/ }).first().click();
  await frame.locator(".stage").waitFor();
  await page.waitForTimeout(300);
  same((await kept())["cmi.core.lesson_status"], "completed", "SCORM: a later visit keeps it completed");

  const calls = await page.evaluate(() => JSON.parse(sessionStorage.getItem("calls") || "[]"));
  same(calls.filter(([, key]) => /cmi\.core\.score|cmi\.interactions|cmi\.objectives/.test(key ?? "")), [], "SCORM: no score, interaction or objective calls");
  ok(calls.some(([name, key, value]) => name === "LMSSetValue" && key === "cmi.core.lesson_status" && value === "completed"), "SCORM: completion is reported");
  same(problems, [], "SCORM: no errors and no outside requests");
  await context.close();
}

/**
 * Every slide's recording, played from the package as it is delivered. A browser that cannot play a kind of recording
 * at all (the small Chromium that comes with Playwright has no M4A) says nothing about the package: those are named.
 */
async function recordings(name, address, setup) {
  const told = slides.filter(slide => slide.narration?.media), item = id => course.media.find(entry => entry.id === id);
  if (!told.length) return;
  const { context, page, problems } = await open(undefined, setup), unplayed = [];
  const sound = () => page.evaluate(() => { const { currentTime, duration, paused, error } = document.querySelector("audio"); return { currentTime, duration, paused, error: error?.message }; });
  await page.goto(address);
  await page.getByRole("button", { name: "Begin without sound", exact: true }).click();
  for (const slide of told) {
    const { type, seconds } = item(slide.narration.media), cues = item(slide.narration.captions)?.cues, where = `${name}: the recording of “${slide.title}”`;
    if (!await page.evaluate(kind => document.createElement("audio").canPlayType(kind), type === "audio/mp4" ? 'audio/mp4; codecs="mp4a.40.2"' : type)) { unplayed.push(slide.title); continue; }
    await page.locator("#open-contents").click();
    await page.locator(`#contents [data-contents="${slide.id}"]`).click();
    await page.locator(`.stage[data-slide="${slide.id}"]`).waitFor();
    await page.locator("#play").click();
    await page.waitForFunction(() => { const audio = document.querySelector("audio"); return audio.error || (audio.currentTime > 0.3 && audio.duration > 0); });
    const now = await sound(), shown = (await page.locator("#caption-band").innerText()).replace(/\s+/g, " ").trim();
    same([now.error, now.paused], [undefined, false], `${where} plays`);
    if (seconds) ok(Math.abs(now.duration - seconds) < 0.6, `${where} is as long as the course says: ${now.duration} for ${seconds} seconds`);
    if (cues) ok(cues.some(cue => cue.text.replace(/\s+/g, " ").trim() === shown), `${where} has its captions under the slide: “${shown}”`);
    await page.locator("#play").click();
  }
  same(problems, [], `${name}: no errors from its recordings`);
  if (unplayed.length) console.log(`${name}: this browser has no M4A, so these recordings were not played: ${unplayed.join("; ")}`);
  await context.close();
}

/**
 * What a press gives the learner: a file that is saved, or a PDF in a tab of its own, which is what a full browser does
 * with a course opened from a folder. Its name, and what is in it.
 */
async function given(context, page, key, where) {
  const taken = new Promise((done, fail) => {
    const late = setTimeout(() => fail(new Error(`${where}: no file came`)), 15000);
    const give = async (name, path) => { clearTimeout(late); done({ name, bytes: readFileSync(path) }); };
    page.once("download", async file => give(file.suggestedFilename(), await file.path()));
    context.once("page", tab => void tab.waitForURL(/^file:.*\.pdf$/).then(async () => { const path = fileURLToPath(tab.url()); await tab.close(); await give(path.split(/[\\/]/).pop(), path); }, () => undefined));
  });
  await page.keyboard.press(key);
  return taken;
}

/** Every file a button hands over: taken by keyboard, whole, under the name the package keeps it by, with the course still open behind it. */
async function downloads(name, folder, address, setup) {
  const offers = slides.flatMap(slide => slide.objects.filter(object => object.kind === "button").flatMap(button =>
    button.when.flatMap(rule => [...rule.then, ...(rule.otherwise ?? [])]).filter(action => action.do === "download").map(action => ({ slide, button, id: action.file }))));
  if (!offers.length) return;
  const { context, page, problems } = await open(undefined, setup);
  await page.goto(address);
  await page.getByRole("button", { name: /^Begin/ }).first().click();
  for (const { slide, button, id } of offers) {
    await page.locator("#open-contents").click();
    await page.locator(`#contents [data-contents="${slide.id}"]`).click();
    await page.locator(`.stage[data-slide="${slide.id}"]`).waitFor();
    await tabTo(page, page, f => f.text === button.label, `“${button.label}”`);
    const { src, fileName } = await page.evaluate(id => { const { media, downloads } = window.SLIDE_COURSE, file = downloads.find(entry => entry.id === id); return { ...media.find(item => item.id === file.media), ...file }; }, id);
    const where = `${name}: “${button.label}” on “${slide.title}”`, taken = await given(context, page, "Enter", where);
    ok(/^downloads\/[\w-]+\.[a-z0-9]+$/.test(src), `${where}: the package keeps the file under a name of its own (${src})`);
    ok([fileName, src.split("/").pop()].includes(taken.name), `${where}: it is given under that name (${taken.name})`);
    ok(taken.bytes.equals(readFileSync(join(work, folder, src))), `${where}: it is the whole file`);
    same([await page.locator(".stage").getAttribute("data-slide"), (await focused(page))?.text], [slide.id, button.label], `${where}: the course is where it was`);
  }
  same(problems, [], `${name}: no errors from its downloads`);
  await context.close();
}

/** axe on the start page, every slide and the end page. */
async function axeEverySlide(name, address, viewport, setup) {
  const { context, page, problems } = await open(viewport, setup);
  await page.goto(address);
  await noViolations(page, `${name} at ${viewport.width}: start page`);
  await page.getByRole("button", { name: /^Begin/ }).first().click();
  for (const [n, slide] of slides.entries()) {
    await page.locator(`.stage[data-slide="${slide.id}"]`).waitFor();
    await noViolations(page, `${name} at ${viewport.width}: slide ${n + 1}`);
    await page.locator("#next").click();
  }
  await page.locator("h1", { hasText: "You have reached the end" }).waitFor();
  await noViolations(page, `${name} at ${viewport.width}: end page`);
  same(problems, [], `${name} at ${viewport.width}: no errors`);
  await context.close();
}

/** No sideways scrolling on any page of the course. */
async function reflow(name, address, width, setup) {
  const { context, page } = await open({ width, height: 800 }, setup);
  await page.goto(address);
  same(await sideways(page), 0, `${name} at ${width}: the start page does not scroll sideways`);
  await page.getByRole("button", { name: /^Begin/ }).first().click();
  for (const [n, slide] of slides.entries()) {
    await page.locator(`.stage[data-slide="${slide.id}"]`).waitFor();
    same(await sideways(page), 0, `${name} at ${width}: slide ${n + 1} does not scroll sideways`);
    await page.locator("#next").click();
  }
  same(await sideways(page), 0, `${name} at ${width}: the end page does not scroll sideways`);
  await context.close();
}

try {
  await webWalk("web copy over http", `${http}/web/index.html`);
  await webWalk("web copy from a file", `${fileUrl}/web/index.html`);
  await scormWalk();
  await recordings("web copy over http", `${http}/web/index.html`);
  await recordings("web copy from a file", `${fileUrl}/web/index.html`);
  await recordings("SCORM package", `${http}/lms/course/index.html`, quietApi);
  await downloads("web copy over http", "web", `${http}/web/index.html`);
  await downloads("web copy from a file", "web", `${fileUrl}/web/index.html`);
  await downloads("SCORM package", "lms/course", `${http}/lms/course/index.html`, quietApi);
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    await axeEverySlide("web copy", `${http}/web/index.html`, viewport);
    await axeEverySlide("SCORM package", `${http}/lms/course/index.html`, viewport, quietApi);
  }
  for (const width of [320, 640]) {
    await reflow("web copy", `${http}/web/index.html`, width);
    await reflow("SCORM package", `${http}/lms/course/index.html`, width, quietApi);
  }
  console.log(`Slide packages: ${checks} checks passed for ${course.title} (${slides.length} slides, ${main.length} on the main path).`);
} finally {
  await browser.close();
  server.close();
  rmSync(work, { recursive: true, force: true });
}
