/**
 * Opens a course's two packages in a browser and takes the whole course, as a learner would.
 * Usage: node scripts/courses/check-packages.mjs <course>     after npm run course:export -- <course>
 *
 * The SCORM package is opened by a small stand-in for a learning system (package/stand-in.html), never the real one.
 * The web copy is opened from a web server and from a file:// address. Then every page is checked for accessibility
 * at 1440 and 390 pixels and for sideways scrolling at 320.
 *
 * Playwright and axe-core are not part of the application. Give their places when they are not found:
 *   PLAYWRIGHT=/path/to/node_modules/playwright AXE=/path/to/axe.min.js SHOTS=/folder/for/pictures
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFileSync, createReadStream, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, extname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const id = process.argv[2];
if (!id) throw new Error("Name the course: node scripts/courses/check-packages.mjs <course>");
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || "playwright");
const axe = readFileSync(process.env.AXE || createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const shots = process.env.SHOTS;
if (shots) mkdirSync(shots, { recursive: true });

// Each package is opened from its own new folder, so nothing outside the zip can help it.
const work = mkdtempSync(join(tmpdir(), "course-check-"));
for (const [kind, folder] of [["web", "web"], ["scorm12", "lms/course"]]) {
  mkdirSync(join(work, folder), { recursive: true });
  execFileSync("unzip", ["-q", join(root, `dist/courses/${id}-${kind}.zip`), "-d", join(work, folder)]);
}
copyFileSync(join(root, "scripts/courses/package/stand-in.html"), join(work, "lms/index.html"));

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".xml": "text/xml", ".webp": "image/webp", ".avif": "image/avif", ".mp3": "audio/mpeg", ".woff2": "font/woff2", ".pdf": "application/pdf", ".txt": "text/plain" };
const server = createServer((request, response) => {
  const file = join(work, decodeURIComponent(new URL(request.url, "http://x").pathname));
  if (!file.startsWith(work) || !existsSync(file) || statSync(file).isDirectory()) return response.writeHead(404).end();
  const { size } = statSync(file), range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range ?? "");
  const from = range ? Number(range[1]) : 0, to = range?.[2] ? Number(range[2]) : size - 1;
  response.writeHead(range ? 206 : 200, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream", "Accept-Ranges": "bytes", "Content-Length": to - from + 1, ...(range ? { "Content-Range": `bytes ${from}-${to}/${size}` } : {}) });
  createReadStream(file, { start: from, end: to }).pipe(response);
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const http = `http://127.0.0.1:${server.address().port}`;
const file = pathToFileURL(work).href;
const browser = await chromium.launch();
const course = JSON.parse(readFileSync(join(work, "web/course-copy/course-data.js"), "utf8").replace(/^window\.COURSE = /, "").replace(/;\n$/, ""));
// A course written in the course builder may carry block backgrounds (docs/COURSE-ENGINE.md).
const lookFile = join(work, "web/course-copy/look.js");
const look = existsSync(lookFile) ? JSON.parse(readFileSync(lookFile, "utf8").replace(/^window\.COURSE_LOOK = /, "").replace(/;\n$/, "")) : { backgrounds: {} };
const total = course.lessons.length, half = Math.ceil(total / 2);
let checks = 0;
const ok = (value, message) => { checks++; assert.ok(value, message); };
const same = (value, expected, message) => { checks++; assert.deepEqual(value, expected, message); };

/** What a page may load: its own package, and the PDF viewer built into Chrome and Edge, which no network brings. */
const OWN = [http, file, "data:", "chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai/"];
/** A page that keeps every error and every request that leaves the package. */
async function open(options = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce", ...options });
  const page = await context.newPage(), problems = [];
  page.setDefaultTimeout(15000);
  page.on("pageerror", error => problems.push(error.message));
  page.on("console", message => { if (message.type() === "error") problems.push(message.text()); });
  page.on("requestfailed", request => { if (!/ERR_ABORTED/.test(request.failure()?.errorText)) problems.push(`failed: ${request.url()}`); });
  context.on("request", request => { if (!OWN.some(start => request.url().startsWith(start))) problems.push(`outside: ${request.url()}`); });
  return { context, page, problems };
}

/** Everything one lesson offers, used once. `view` is the page, or the frame a learning system shows it in. */
async function takeLesson(page, view, n) {
  const lesson = course.lessons[n - 1], at = `lesson ${n}`;
  await view.locator("h1", { hasText: lesson.title }).waitFor();
  same(await view.locator(".learning-block").count(), lesson.blocks.length, `${at}: every block is drawn`);
  const tones = look.backgrounds[lesson.id] ?? [];
  same(await view.locator(".learning-block").evaluateAll(blocks => blocks.map(b => b.className.match(/\bbg-(blue|navy)\b/)?.[1] ?? "white")), lesson.blocks.map((_, i) => tones[i] ?? "white"), `${at}: every block on its background`);

  // Recordings: each loads at its stated length, plays, pauses and has its transcript.
  for (const details of await view.locator("details.more-audio").all()) await details.locator("summary").first().click();
  for (const player of await view.locator(".rec").all()) {
    await player.locator(".rec-play").click();
    await player.locator(".rec-play", { hasText: "Pause" }).waitFor();
    const audio = player.locator("audio");
    await audio.evaluate(a => new Promise((resolve, reject) => { if (a.currentTime > 0) return resolve(); a.addEventListener("timeupdate", () => { if (a.currentTime > 0) resolve(); }); setTimeout(() => reject(new Error("The recording does not play.")), 8000); }));
    ok(Math.abs(await audio.evaluate(a => a.duration) - Number(await player.locator(".rec-seek").getAttribute("max"))) < 2, `${at}: recording length`);
    await player.locator(".rec-play").click();
    await player.locator("summary").click();
    ok((await player.locator(".rec-words").innerText()).length > 40, `${at}: transcript`);
  }
  // Pictures arrive once they are scrolled to. A full picture arrives when it is opened, below.
  for (const picture of await view.locator("#view img:not(dialog img)").all()) {
    await picture.scrollIntoViewIfNeeded();
    ok(await picture.evaluate(async img => { if (!img.complete) await new Promise(done => { img.onload = img.onerror = done; }); return img.naturalWidth > 0; }), `${at}: picture`);
  }
  for (const card of await view.locator(".flashcard").all()) {
    const front = await card.innerText();
    await card.click();
    ok(await card.innerText() !== front && await card.getAttribute("aria-pressed") === "true", `${at}: card turns`);
  }
  for (const tab of await view.locator("[data-tab]").all()) {
    await tab.click();
    const number = await tab.getAttribute("data-tab");
    same(await tab.evaluate(b => [...b.closest(".switch").querySelectorAll("[data-panel]")].filter(p => !p.hidden).map(p => p.dataset.panel)), [number], `${at}: step opens`);
  }
  for (const quiz of await view.locator(".quiz").all()) {
    for (const option of await quiz.locator(".option").all()) {
      await option.click();
      ok((await quiz.locator(".feedback").innerText()).includes(await option.getAttribute("data-feedback")), `${at}: feedback`);
    }
  }
  for (const item of await view.locator("select.sort").all()) await item.selectOption(await item.getAttribute("data-answer"));
  same(await view.locator(".sort-done:visible").count(), lesson.blocks.filter(b => b.kind === "sorting").length, `${at}: sorting`);
  for (const button of await view.locator(".keepgoing").all()) await button.click();
  // Tables: a caption, and headings that say what each cell is.
  for (const table of await view.locator("table.data-table").all()) {
    ok(await table.locator("caption").count() === 1 && await table.locator('th[scope="col"]').count() > 0, `${at}: table caption and headings`);
  }
  // Charts: the drawing is named by its caption, and the same numbers open as a table.
  for (const button of await view.locator(".chart-toggle").all()) {
    const numbers = view.locator(`[id="${await button.getAttribute("aria-controls")}"]`);
    ok(!await numbers.isVisible() && await button.getAttribute("aria-expanded") === "false", `${at}: chart numbers start shut`);
    await button.click();
    ok(await numbers.locator("table").isVisible() && await button.getAttribute("aria-expanded") === "true", `${at}: chart numbers as a table`);
    await button.click();
    ok(!await numbers.isVisible(), `${at}: chart numbers shut again`);
  }
  // Open the full picture: Escape and Close shut it, and focus goes back to the button.
  for (const button of await view.locator(".picture-open").all()) {
    const dialog = view.locator(`[id="${await button.getAttribute("data-dialog")}"]`);
    for (const shut of ["Escape", "Close"]) {
      await button.click();
      ok(await dialog.evaluate(d => d.open), `${at}: full picture opens`);
      ok(await dialog.locator("img").evaluate(async img => { if (!img.complete) await new Promise(done => { img.onload = img.onerror = done; }); return img.naturalWidth > 0; }), `${at}: full picture`);
      if (shut === "Escape") await dialog.press("Escape"); else await dialog.getByRole("button", { name: "Close" }).click();
      ok(!await dialog.evaluate(d => d.open) && await button.evaluate(b => document.activeElement === b), `${at}: ${shut} shuts the full picture and focus returns`);
    }
  }
  // A practice conversation: each choice shows its response and the next step, with focus on it, until the end.
  for (const talk of await view.locator(".talk").all()) {
    let taken = 0;
    while (await talk.locator(".talk-choice").count() && taken < 20) {
      await talk.locator(".talk-choice").first().click();
      taken++;
      same(await talk.locator(".talk-path > li").count(), taken, `${at}: the conversation so far stays on the page`);
      ok(await talk.locator(".talk-now h3").evaluate(h => document.activeElement === h), `${at}: focus moves to the next step`);
    }
    ok(await talk.locator(".talk-end").count() === 1, `${at}: the conversation ends`);
    ok(!/score|points/i.test(await talk.innerText()), `${at}: no score`);
    await talk.getByRole("button", { name: "Start again" }).click();
    same(await talk.locator(".talk-path > li").count(), 0, `${at}: Start again`);
  }
  for (const link of await view.locator(".downloads a").all()) {
    const href = await link.getAttribute("href"), size = statSync(join(work, "web", href)).size;
    // From a folder (file://) a browser shows plain text in place of saving it, and a PDF too when it has a viewer for
    // one, as Chrome and Edge do; Back returns to the lesson.
    const here = page.url(), mayShow = here.startsWith("file:") && /\.(txt|pdf)$/.test(href);
    const saved = page.waitForEvent("download"), shown = mayShow ? page.waitForURL(url => url.href.endsWith(href), { waitUntil: "commit" }) : saved;
    // Only one of the two happens: the wait for the other is let go.
    for (const wait of [saved, shown]) wait.catch(() => {});
    await link.click();
    const download = await Promise.any([saved, shown]);
    if (download) { same(statSync(await download.path()).size, size, `${at}: download`); continue; }
    if (href.endsWith(".txt")) same((await page.evaluate(() => document.body.innerText)).trim(), readFileSync(join(work, "web", href), "utf8").trim(), `${at}: plain text opened`);
    else same(await page.evaluate(() => document.contentType), "application/pdf", `${at}: PDF opened`);
    await page.goBack();
    await page.waitForURL(here);
  }
}

/** A lesson is finished once its foot has been on the screen (finished by viewing, docs/COURSE-ENGINE.md). */
async function viewToTheEnd(view, at) {
  await view.locator(".reading > .foot").scrollIntoViewIfNeeded();
  await view.getByRole("button", { name: "Completed · Undo" }).waitFor();
  ok(true, `${at}: finished by viewing it to the end`);
}

/** 1 when a lesson just opened shows its foot on the screen at once, and is finished by that; otherwise 0. */
async function finishedOnOpening(view) {
  const foot = view.locator(".reading > .foot");
  await foot.waitFor();
  if (!await foot.evaluate(el => el.getBoundingClientRect().top < innerHeight)) return 0;
  await view.getByRole("button", { name: "Completed · Undo" }).waitFor();
  return 1;
}

/** The number of finished lessons shown beside the lessons. */
const shown = async view => (await view.locator("#prog, #outline .progressline").first().innerText()).match(/\d+ of \d+/)[0];
const heading = view => view.locator("h1").first().innerText();

/** Takes the course from start to finish, leaving once half way. `leave` closes it and opens it again. */
async function walk({ page, view, leave }) {
  same(await heading(view), course.shortTitle ?? course.title, "opens at the overview");
  const logo = await view.locator(".dhs-header__logo").boundingBox(), header = await view.locator(".dhs-header").boundingBox();
  ok(logo.x - header.x < 30 && logo.y - header.y < 30, "the DHS logo is at the top left");
  await view.getByRole("link", { name: "Start course" }).click();
  for (let n = 1; n <= total; n++) {
    await takeLesson(page, view, n);
    if (n === 2) {
      await view.getByRole("link", { name: "Previous lesson" }).click();
      await view.locator("h1", { hasText: course.lessons[0].title }).waitFor();
      await view.getByRole("button", { name: "Next lesson" }).click();
      await view.locator("h1", { hasText: course.lessons[1].title }).waitFor();
    }
    await viewToTheEnd(view, `lesson ${n}`);
    if (n === half) {
      view = await leave();
      await view.locator("h1", { hasText: course.lessons[n - 1].title }).waitFor();
      same(await shown(view), `${n} of ${total}`, "returns with the finished lessons");
    }
    same(await view.locator("#complete-next").innerText(), n < total ? "Next lesson" : "Back to the course overview", `lesson ${n}: the button at its foot`);
    await view.locator("#complete-next").click();
    if (n < total) await view.locator("h1", { hasText: course.lessons[n].title }).waitFor();
  }
  await view.locator("#outline").waitFor();
  same(await shown(view), `${total} of ${total}`, "every lesson is finished");
  return view;
}

async function webWalk(name, address) {
  const { context, page, problems } = await open();
  await page.goto(address);
  await walk({ page, view: page, leave: async () => { await page.goto("about:blank"); await page.goto(address); return page; } });
  await page.goto("about:blank");
  await page.goto(address);
  same(await shown(page), `${total} of ${total}`, "stays finished on a return visit");
  same(await page.locator("#exit-course").count(), 0, "a web copy has no exit button");
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Reset progress" }).click();
  same(await shown(page), `0 of ${total}`, "reset");
  same(problems, [], `${name}: no errors and no outside requests`);
  await context.close();
  console.log(`${name}: ${total} lessons taken`);
}

async function scormWalk() {
  const { context, page, problems } = await open();
  // Notes every call the course makes, in order, with its answer.
  await page.addInitScript(() => {
    if (window !== window.top || location.protocol === "about:") return;
    let real;
    const visit = JSON.parse(sessionStorage.getItem("visits") || "[]");
    visit.push([]);
    const note = call => { visit.at(-1).push(call); sessionStorage.setItem("visits", JSON.stringify(visit)); };
    Object.defineProperty(window, "API", { get: () => real, set: api => {
      real = Object.fromEntries(Object.entries(api).map(([name, f]) => [name, (...args) => { const answer = f(...args); note([name, ...args, answer]); return answer; }]));
    } });
  });
  const frame = () => page.frameLocator("#sco");
  const kept = () => page.evaluate(() => JSON.parse(localStorage.getItem("cmi12")));
  await page.goto(`${http}/lms/index.html?strict=1`);
  await frame().locator("#exit-course").waitFor();
  same((await kept())["cmi.core.lesson_status"], "incomplete", "first launch is incomplete");

  const view = await walk({ page, view: frame(), leave: async () => {
    // Leaves by the button.
    await frame().getByRole("button", { name: "Exit course" }).click();
    await frame().getByRole("heading", { name: "Your progress is saved" }).waitFor();
    const record = await kept();
    same([record["cmi.core.lesson_status"], record["cmi.core.exit"], record["cmi.core.lesson_location"]], ["incomplete", "suspend", course.lessons[half - 1].id], "kept on leaving");
    await page.reload();
    return frame();
  } });
  same((await kept())["cmi.core.lesson_status"], "completed", "completed with the last lesson");

  // Leaves by closing the page, returns, undoes a lesson and leaves again: it stays completed.
  await page.reload();
  same(await shown(frame()), `${total} of ${total}`, "stays finished on a return visit");
  await frame().locator(".lessonlink").first().click();
  await frame().getByRole("button", { name: "Completed · Undo" }).click();
  // Worksheet responses are kept in this browser, for this learner only.
  const answer = () => frame().locator("[data-question]").last();
  if (course.full) {
    await frame().locator("body").evaluate(() => { location.hash = "#analysis-1"; });
    await answer().fill("Kept for one learner");
  }
  await page.goto("about:blank");
  // A file on the stand-in's own address, where what it kept can be read (about:blank has no storage).
  await page.goto(`${http}/lms/course/imsmanifest.xml`);
  same(JSON.parse((await kept())["cmi.suspend_data"]).done.length, total - 1, "the undone lesson is kept");
  await page.goto(`${http}/lms/index.html?strict=1`);
  await frame().locator("h1").first().waitFor();
  await frame().locator("#exit-course:visible").waitFor();
  // A later visit opens at the undone lesson, which viewing finishes again only when its foot is on the screen.
  same(await shown(frame()), `${total - 1 + await finishedOnOpening(frame())} of ${total}`, "the undone lesson is kept, until it is viewed again");
  same((await kept())["cmi.core.lesson_status"], "completed", "stays completed");
  if (course.full) {
    await frame().locator("body").evaluate(() => { location.hash = "#analysis-1"; });
    same(await answer().inputValue(), "Kept for one learner", "worksheet responses are kept");
    const other = await context.newPage();
    await other.addInitScript(() => { window.API = { LMSInitialize: () => "true", LMSGetValue: name => name === "cmi.core.student_id" ? "someone-else" : "", LMSSetValue: () => "true", LMSCommit: () => "true", LMSFinish: () => "true" }; });
    await other.goto(`${http}/lms/course/index.html#analysis-1`);
    same(await other.locator("[data-question]").last().inputValue(), "", "another learner starts with an empty worksheet");
    await other.close();
  }

  const visits = await page.evaluate(() => JSON.parse(sessionStorage.getItem("visits")));
  same(visits.length, 4, "four visits");
  const sizes = [];
  visits.forEach((calls, i) => {
    const names = calls.map(call => call[0]), last = i === visits.length - 1, name = `visit ${i + 1}`;
    ok(calls.every(call => call[0] === "LMSGetValue" || call.at(-1) === "true"), `${name}: every call was accepted`);
    same([names[0], names.filter(x => x === "LMSInitialize").length], ["LMSInitialize", 1], `${name}: starts once, first`);
    if (!last) {
      same([names.at(-1), names.filter(x => x === "LMSFinish").length], ["LMSFinish", 1], `${name}: finishes once, last`);
      same(names.at(-2), "LMSCommit", `${name}: saves before it finishes`);
      const time = calls.filter(call => call[1] === "cmi.core.session_time");
      same(time.length, 1, `${name}: time once`);
      ok(/^\d{4}:\d\d:\d\d\.\d\d$/.test(time[0][2]) && time[0][2] !== "0000:00:00.00", `${name}: time ${time[0][2]}`);
    }
    // Nothing is left unsaved: a commit follows every value.
    ok(names.lastIndexOf("LMSCommit") > names.lastIndexOf("LMSSetValue"), `${name}: commit after changes`);
    ok(!calls.some(call => /score/.test(call[1])), `${name}: no score`);
    sizes.push(...calls.filter(call => call[1] === "cmi.suspend_data" && call[0] === "LMSSetValue").map(call => call[2].length));
  });
  const statuses = visits.map(calls => calls.filter(call => call[0] === "LMSSetValue" && call[1] === "cmi.core.lesson_status").map(call => call[2]));
  same(statuses, [["incomplete"], ["completed"], [], []], "status is written when it changes, never after completion");
  const ids = course.lessons.map(lesson => lesson.id);
  // Lesson 2 goes back to lesson 1 and on again.
  same(visits.slice(0, 2).flat().filter(call => call[0] === "LMSSetValue" && call[1] === "cmi.core.lesson_location").map(call => call[2]),
    total > 1 ? [ids[0], ids[1], ids[0], ...ids.slice(1)] : ids, "each lesson in turn");
  ok(Math.max(...sizes) <= 4096, "suspend_data within its limit");
  same(problems, [], "SCORM: no errors and no outside requests");
  await context.close();
  console.log(`SCORM: ${total} lessons taken in ${visits.length} visits, ${visits.flat().length} calls, largest suspend_data ${Math.max(...sizes)} of 4096 characters`);
  return view;
}

/** The SCORM package with no learning system, and with one that will not start. */
async function scormAlone() {
  const alone = await open();
  await alone.page.goto(`${file}/lms/course/index.html#lesson-1`);
  await alone.page.locator("#complete-next").click();
  await alone.page.locator("h1", { hasText: course.lessons[1]?.title ?? "" }).waitFor();
  const before = total > 1 ? 1 + await finishedOnOpening(alone.page) : 1;
  await alone.page.goto("about:blank");
  await alone.page.goto(`${file}/lms/course/index.html`);
  same(await shown(alone.page), `${before} of ${total}`, "keeps its place without a learning system");
  same([await alone.page.locator("#exit-course").isVisible(), await alone.page.locator("#copy-notice").isVisible()], [false, false], "no exit button or message");
  same(alone.problems, [], "SCORM alone: no errors");
  await alone.context.close();
  const refused = await open();
  await refused.page.addInitScript(() => { window.API = { LMSInitialize: () => "false", LMSGetValue: () => "", LMSSetValue: () => "false", LMSCommit: () => "false", LMSFinish: () => "false" }; });
  await refused.page.goto(`${http}/lms/course/index.html`);
  ok(await refused.page.locator("#copy-notice", { hasText: "not recording your progress" }).isVisible(), "says when progress is not recorded");
  await refused.context.close();
  console.log("SCORM alone and refused: ran as a web copy");
}

/** Accessibility and width, on the overview, every lesson, the worksheet when there is one, and the closing page. */
async function layout() {
  const views = ["#overview", ...course.lessons.map((_, i) => `#lesson-${i + 1}`), ...(course.full ? course.full.stages.map((_, i) => `#analysis-${i + 1}`) : [])];
  const found = [];
  let pages = 0;
  for (const width of [1440, 390, 320]) {
    const { context, page, problems } = await open({ viewport: { width, height: width === 1440 ? 900 : 844 } });
    // The package as a learning system opens it, so the exit button is there too.
    await page.addInitScript(() => { window.API = { LMSInitialize: () => "true", LMSGetValue: () => "", LMSSetValue: () => "true", LMSCommit: () => "true", LMSFinish: () => "true" }; });
    await page.goto(`${http}/lms/course/index.html`);
    for (const view of [...views, "closed"]) {
      if (view === "closed") await page.locator("#exit-course").click();
      else await page.evaluate(hash => new Promise(resolve => { if (location.hash === hash) return resolve(); addEventListener("hashchange", () => resolve(), { once: true }); location.hash = hash; }), view);
      await page.evaluate(async () => {
        await document.fonts.ready;
        for (const d of document.querySelectorAll("details")) d.open = true;
        for (const b of document.querySelectorAll(".quiz .option:first-of-type, .flashcard:first-child, .chart-toggle, .talk-choice:first-child")) b.click();
        for (const s of document.querySelectorAll("select.sort")) { s.value = s.dataset.answer; s.dispatchEvent(new Event("change", { bubbles: true })); }
        for (const i of document.querySelectorAll("#view img")) i.loading = "eager";
        await Promise.all([...document.querySelectorAll("#view img")].map(i => i.decode().catch(() => {})));
      });
      const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      ok(extra <= 0, `${view} scrolls sideways by ${extra} pixels at ${width}`);
      pages++;
      if (shots && ["#overview", "#lesson-1", `#lesson-${total}`, "closed"].includes(view)) await page.screenshot({ path: join(shots, `${width}-${view.replace("#", "")}.png`), fullPage: view === "#overview" });
      if (width === 320) continue;
      await page.evaluate(axe);
      const { violations } = await page.evaluate(() => window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] }));
      checks++;
      for (const v of violations) found.push({ width, view, impact: v.impact, id: v.id, count: v.nodes.length, first: v.nodes[0].html.slice(0, 160), why: v.nodes[0].failureSummary?.split("\n")[1] });
    }
    same(problems, [], `${width}: no errors`);
    await context.close();
  }
  for (const f of found) console.log(`axe ${f.impact} ${f.id} ×${f.count} at ${f.width} ${f.view}: ${f.first} — ${f.why}`);
  same(found.filter(f => /serious|critical/.test(f.impact)).length, 0, "no serious or critical accessibility findings");
  console.log(`Layout: ${pages} pages, ${found.length} accessibility findings, none serious or critical; no sideways scroll at 1440, 390 or 320`);
}

try {
  await scormWalk();
  await scormAlone();
  await webWalk("Web copy over http", `${http}/web/index.html`);
  await webWalk("Web copy from file://", `${file}/web/index.html`);
  await layout();
  console.log(`${checks} checks passed.`);
} finally {
  await browser.close();
  server.close();
  rmSync(work, { recursive: true, force: true });
}
