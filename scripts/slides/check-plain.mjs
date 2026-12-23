/**
 * Opens the slide builder in a plain page, with no website around it and no style sheet but its own
 * (scripts/slides/plain/), and checks what a person would meet there: that it is drawn with its own typeface, round
 * buttons and fields, that every screen opens, that a course that is not kept is never shown as saved, that a host
 * which adds files through its own window or deletes for good is served, and that axe finds nothing on any screen,
 * at the usual size, at 200% zoom and with the browser's text size set twice as large. Every check names what it looks for; the first
 * one that fails stops the run.
 *
 * Usage: node scripts/slides/check-plain.mjs
 *
 * It needs no database and no server: it builds the page into a folder of its own, serves it on this computer only,
 * and removes the folder afterwards. Playwright and axe-core are not part of the application. Give their places when
 * they are not found:
 *   PLAYWRIGHT=/path/to/node_modules/playwright AXE=/path/to/axe.min.js SHOTS=/folder/for/pictures
 */
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildPlain, servePlain } from "./plain/build.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT || "playwright");
const axe = readFileSync(process.env.AXE || require.resolve("axe-core/axe.min.js"), "utf8");
const shots = process.env.SHOTS;
if (shots) mkdirSync(shots, { recursive: true });

let checks = 0;
const ok = (value, message) => { checks++; assert.ok(value, message); };
const same = (value, expected, message) => { checks++; assert.deepEqual(value, expected, message); };
const log = text => console.log(`  ${text}`);
const TABS = ["properties", "objects", "panels", "reading", "narration", "values", "media", "course"];
const TITLE = "An example slide course";

const cleanups = [];
async function cleanUp() { for (const step of cleanups.reverse()) { try { await step(); } catch { /* keep going */ } } }
process.on("SIGINT", () => { void cleanUp().then(() => process.exit(130)); });

try {
const out = mkdtempSync(join(tmpdir(), "slide-builder-plain-"));
cleanups.push(() => rmSync(out, { recursive: true, force: true }));
await buildPlain(out);
const served = await servePlain(out);
cleanups.push(() => served.stop());
const browser = await chromium.launch();
cleanups.push(() => browser.close());

// ---------------------------------------------------------------------------------------------------------------
// Helpers

/** A page of the plain builder. Anything the page reports as wrong, and any file it asks for and does not get, is kept. */
async function open(query = "", { width = 1440, height = 900, scale = 1, motion = "no-preference", text = 16, now = "" } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, reducedMotion: motion, acceptDownloads: true });
  const page = await context.newPage();
  // The browser's own setting for the size of text, which a page's rem and em follow. 16 is the usual size.
  if (text !== 16) await (await context.newCDPSession(page)).send("Page.setFontSizes", { fontSizes: { standard: text, fixed: Math.round(text * 13 / 16) } });
  const problems = [];
  page.on("pageerror", error => problems.push(`page error: ${error.message}`));
  page.on("console", message => { if (message.type() === "error") problems.push(`console: ${message.text()}`); });
  page.on("response", response => { if (response.status() >= 400) problems.push(`${response.status()} ${new URL(response.url()).pathname}`); });
  if (now) await page.clock.setFixedTime(new Date(now));
  await page.goto(`${served.url}${query}`);
  await page.locator("#slide-builder").waitFor();
  await page.evaluate(() => document.fonts.ready);
  return { context, page, problems };
}

async function runAxe(page, where) {
  if (!(await page.evaluate(() => "axe" in window))) await page.addScriptTag({ content: axe });
  const result = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] })).violations.map(v => `${v.id}: ${v.nodes.slice(0, 3).map(n => n.target.join(" ")).join(" | ")}`));
  same(result, [], `axe finds nothing on ${where}`);
}

/** Nothing scrolls sideways, and no words are cut off by the box they are in. */
async function fits(page, where) {
  same(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, `nothing scrolls sideways on ${where}`);
  const cut = await page.evaluate(() => [...document.querySelectorAll("#slide-builder *, dialog.sb-dialog[open] *")].filter(node => {
    if (!(node instanceof HTMLElement) || node.matches(".sr-only, .sr-only *, .sb-measure, option, .sb-thumb, .sb-thumb *, iframe")) return false;
    const words = [...node.childNodes].some(child => child.nodeType === 3 && child.textContent.trim());
    if (!words || node.getClientRects().length === 0) return false;
    const style = getComputedStyle(node);
    // Words kept for a screen reader alone.
    if (style.clipPath === "inset(50%)") return false;
    const clips = value => value === "hidden" || value === "clip";
    return (clips(style.overflowX) && node.scrollWidth > node.clientWidth + 1) || (clips(style.overflowY) && node.scrollHeight > node.clientHeight + 1);
  }).map(node => `<${node.tagName.toLowerCase()} class="${node.className}"> ${node.textContent.trim().slice(0, 30)}`));
  same(cut, [], `no words are cut off on ${where}`);
}

async function shot(page, name) { if (shots) await page.screenshot({ path: join(shots, `${name}.png`) }); }

const saveState = page => page.locator("[data-save]").getAttribute("data-save");
const kept = (page, id) => page.evaluate(course => window.plainHost.kept(course), id);
const courseId = page => page.evaluate(() => { const place = window.plainHost.nav.place(); return place.screen === "list" ? null : place.course; });

async function openEditor(page) {
  await page.locator("[data-course-link]").first().click();
  await page.locator(".sb-editor").waitFor();
  await page.locator(".sb-canvas-stage iframe").waitFor();
  await page.waitForFunction(() => document.querySelector(".sb-canvas-stage iframe")?.contentDocument?.querySelector("#frame *") !== null, undefined, { timeout: 30000 });
  await page.mouse.move(0, 0);
}

/** Every screen of the builder in turn. `seen(name)` runs at each. */
async function everyScreen(page, seen) {
  await seen("list");
  await openEditor(page);
  await seen("editor");
  for (const tab of TABS) {
    await page.locator(`#sb-tab-${tab}`).click();
    await seen(`editor-${tab}`);
  }
  await page.locator("#sb-tab-objects").click();
  await page.locator("[data-object-button]").first().click();
  await page.locator("#sb-tab-properties").click();
  await seen("editor-object");
  await page.locator(".sb-map .sb-menu-button").first().click();
  await page.locator(".sb-menu-list").waitFor();
  await seen("editor-menu");
  await page.keyboard.press("Escape");
  await page.locator("[data-check-open]").click();
  await page.locator("#sb-check-panel").waitFor();
  await page.waitForFunction(() => !document.querySelector("#sb-check-panel [aria-busy='true']"));
  await seen("editor-check");
  await page.locator("[data-check-open]").click();
  await page.locator("[data-publish-open]").click();
  await page.locator("dialog.sb-dialog[open]").waitFor();
  await page.waitForTimeout(1200);
  await seen("publish");
  await page.keyboard.press("Escape");
  await page.locator("dialog.sb-dialog[open]").waitFor({ state: "detached" }).catch(() => {});
  await page.locator("[data-preview-link]").click();
  await page.locator(".sb-preview").waitFor();
  await page.frameLocator(".sb-preview-area iframe").locator("main h1, main h2").first().waitFor({ timeout: 30000 });
  await seen("preview");
}

// ---------------------------------------------------------------------------------------------------------------
console.log("The builder's own look, with no other style sheet");
{
  const { context, page, problems } = await open();
  const sheets = await page.evaluate(() => [...document.styleSheets].map(sheet => new URL(sheet.href).pathname));
  same(sheets, ["/page.css", "/plain.css"], "the page has the builder's sheet and the page's own two lines, and no other");
  same(await page.evaluate(() => document.fonts.check('16px "Google Sans Flex"')), true, "the typeface the page declares is loaded");
  const look = await page.evaluate(() => {
    const of = (selector, names) => { const style = getComputedStyle(document.querySelector(selector)); return Object.fromEntries(names.map(name => [name, style.getPropertyValue(name)])); };
    return {
      root: of("#slide-builder", ["font-family", "font-size", "line-height", "color"]),
      heading: of("#slide-builder h1", ["font-size", "font-weight", "color"]),
      button: of("#slide-builder .sb-card .sb-button:not([type=submit])", ["border-top-left-radius", "min-height", "font-weight", "font-family", "font-size", "cursor"]),
      send: of('#slide-builder button[type="submit"]', ["background-color", "color"]),
      field: of('#slide-builder input[type="text"]', ["border-top-left-radius", "min-height", "border-top-width", "background-color", "font-size"]),
      link: of("#slide-builder [data-course-link]", ["color", "text-decoration-line", "min-height"]),
      hidden: of("#slide-builder .sr-only", ["position", "width", "height", "overflow-x"]),
      page: getComputedStyle(document.body).margin,
    };
  });
  same(look.root, { "font-family": '"Google Sans Flex", "Segoe UI", system-ui, sans-serif', "font-size": "16px", "line-height": "24.8px", color: "rgb(18, 40, 58)" }, "the builder sets its own typeface, text size and color");
  same(look.heading, { "font-size": "33.6px", "font-weight": "600", color: "rgb(255, 255, 255)" }, "the list's heading is white, on the bar every screen starts with where the builder has the window to itself");
  same(await page.evaluate(() => { const bar = getComputedStyle(document.querySelector(".sb-head")); return [bar.borderImageSource.includes("rgb(0, 56, 101)"), bar.borderImageSource.includes("rgb(120, 190, 33)")]; }), [true, true], "that bar is navy with the header's green line under it");
  same(look.button, { "border-top-left-radius": "999px", "min-height": "44px", "font-weight": "600", "font-family": look.root["font-family"], "font-size": "16px", cursor: "pointer" }, "a button is round, 44 pixels high, in the builder's typeface");
  same(look.send, { "background-color": "rgb(56, 103, 22)", color: "rgb(255, 255, 255)" }, "the button that sends a form is green with white words");
  same(look.field, { "border-top-left-radius": "999px", "min-height": "44px", "border-top-width": "1px", "background-color": "rgb(255, 255, 255)", "font-size": "16px" }, "a field has an edge, a white face and the builder's text size");
  same(look.link, { color: "rgb(0, 90, 139)", "text-decoration-line": "underline", "min-height": "44px" }, "the way to another screen reads as a link and is 44 pixels high");
  same(look.hidden, { position: "absolute", width: "1px", height: "1px", "overflow-x": "hidden" }, "words for screen readers alone take no room");
  same(look.page, "0px", "the page has no margin of its own");
  same(await page.evaluate(() => { const app = document.querySelector(".sb-app"); return [app.getBoundingClientRect().width, getComputedStyle(app).backgroundColor]; }), [1440, "rgb(241, 244, 248)"], "the builder fills the window, on the websites' soft ground");
  same(await page.evaluate(() => document.querySelector("#slide-builder").getBoundingClientRect().width), 1132, "the list of courses keeps to the websites' column");
  await openEditor(page);
  const drawn = await page.evaluate(() => {
    const box = selector => { const b = document.querySelector(selector).getBoundingClientRect(); return [Math.round(b.width), Math.round(b.height)]; };
    return { editor: box("#slide-builder")[0], map: box(".sb-map")[0], side: box(".sb-side")[0], stage: box(".sb-canvas-stage"), check: box('.sb-slide-row input[type="checkbox"]') };
  });
  same(drawn, { editor: 1440, map: 302, side: 360, stage: [694, 390], check: [24, 24] }, "the slide has nearly half of a window 1440 wide, and a slide's check box is large enough to press");
  same(await page.evaluate(() => [document.documentElement.scrollHeight, innerHeight]), [900, 900], "the editor takes exactly the window, so the slide stays in sight as the map and the tabs scroll");
  ok(await page.frameLocator(".sb-canvas-stage iframe").locator("#frame").getByText("Welcome to the example course").count(), "the canvas draws the slide as learners see it");
  same(problems, [], "the page reports nothing wrong and every file it asks for is there");
  await context.close();
  log("typeface, text, buttons, fields, links and measures");
}

console.log("What the marks and the narrow columns leave to be read");
{
  const { context, page } = await open();
  // A course in the list: its title first, then what is known of it on one line, with its two buttons side by side at the end.
  const row = await page.evaluate(() => {
    const tr = document.querySelector("[data-course-table] tbody tr"), middle = box => Math.round((box.top + box.bottom) / 2);
    const words = cell => { const range = document.createRange(); range.selectNodeContents(document.createTreeWalker(cell, NodeFilter.SHOW_TEXT).nextNode()); return range.getBoundingClientRect(); };
    const [title, changed, version] = [...tr.querySelectorAll(":scope > :is(th, td)")].map(words), buttons = [...tr.querySelectorAll(".sb-button")].map(button => button.getBoundingClientRect());
    return { known: [middle(changed), middle(version)], buttons: buttons.map(middle), titleFirst: title.bottom <= changed.top, buttonsAtEnd: Math.min(...buttons.map(box => box.left)) > Math.max(title.right, version.right) };
  });
  same([row.known[0] - row.known[1], row.buttons[0] - row.buttons[1], row.titleFirst, row.buttonsAtEnd], [0, 0, true, true], `a course in the list has its title first, what is known of it on one line, and its buttons at the end (${JSON.stringify(row)})`);
  same(await page.evaluate(() => [...document.querySelectorAll("[data-course-table] tbody tr:first-child td[data-name]")].map(cell => [cell.dataset.name, getComputedStyle(cell, "::before").content])), [["Last changed", '"Last changed: " / ""']], "the name of what is known stands before it, and is not said twice");
  same(await page.evaluate(() => ["table", "rowgroup", "row", "columnheader", "rowheader", "cell"].map(role => document.querySelectorAll(`[data-course-table][role="${role}"], [data-course-table] [role="${role}"]`).length > 0)), [true, true, true, true, true, true], "and to a screen reader the list is a table with its columns");
  await openEditor(page);
  // The course map is a narrow column: a title has room for a few words on a line, and no word is broken in two.
  const map = await page.evaluate(() => {
    const broken = [], widths = [];
    for (const title of document.querySelectorAll(".sb-slide-title")) {
      widths.push(Math.round(title.parentElement.getBoundingClientRect().width));
      for (const node of title.childNodes) for (const word of node.textContent.matchAll(/\S+/g)) {
        const range = document.createRange();
        range.setStart(node, word.index);
        range.setEnd(node, word.index + word[0].length);
        if (new Set([...range.getClientRects()].map(box => Math.round(box.top))).size > 1) broken.push(word[0]);
      }
    }
    return { broken, narrowest: Math.min(...widths) };
  });
  same(map.broken, [], "no word of a slide's title is broken in the course map");
  ok(map.narrowest >= 135, `a slide's title has room beside its buttons in the course map (${map.narrowest} pixels)`);

  // What marks an object on the canvas stands around it: it never covers the letters an author is working on.
  const under = marks => page.evaluate(selector => {
    const frame = document.querySelector(".sb-canvas-stage iframe"), at = frame.getBoundingClientRect(), covered = [];
    const boxes = [...document.querySelectorAll(selector)].map(mark => mark.getBoundingClientRect());
    const walk = frame.contentDocument.createTreeWalker(frame.contentDocument.getElementById("frame"), NodeFilter.SHOW_TEXT);
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      if (!node.textContent.trim()) continue;
      const range = frame.contentDocument.createRange();
      range.selectNodeContents(node);
      for (const line of range.getClientRects()) {
        if (!line.width) continue;
        const left = at.left + line.left, top = at.top + line.top;
        // A line is a little taller than its letters: a mark may touch that room, and nothing more.
        if (boxes.some(box => Math.min(box.right, left + line.width) - Math.max(box.left, left) > 1 && Math.min(box.bottom, top + line.height) - Math.max(box.top, top) > 3)) covered.push(node.textContent.trim().slice(0, 30));
      }
    }
    return { marks: boxes.length, covered };
  }, marks);
  await page.locator("#sb-tab-objects").click();
  for (const object of await page.locator("[data-object-button]").all()) {
    await object.click();
    await page.mouse.move(0, 0);
    same(await under(".sb-handle"), { marks: 8, covered: [] }, `the handles leave the words of "${(await object.innerText()).replace(/\s+/g, " ")}" to be read`);
  }
  await shot(page, "marks-selected");
  await page.locator("#sb-tab-reading").click();
  await page.locator(".sb-number-badge").first().waitFor();
  const numbered = await under(".sb-number-badge");
  same([numbered.marks >= 2, numbered.covered], [true, []], "the numbers of the reading order leave the words beside them to be read");
  same(await page.evaluate(() => { const stage = document.querySelector(".sb-canvas-stage").getBoundingClientRect(); return [...document.querySelectorAll(".sb-number-badge")].every(badge => badge.getBoundingClientRect().left >= stage.left); }), true, "and stay inside the slide");
  await shot(page, "marks-numbers");

  // The preview is there to show the course: at this size its controls leave more than half of the window to it.
  await page.locator("[data-preview-link]").click();
  await page.frameLocator(".sb-preview-area iframe").locator("main h1, main h2").first().waitFor({ timeout: 30000 });
  const top = await page.evaluate(() => Math.round(document.querySelector("[data-preview-frame]").getBoundingClientRect().top + window.scrollY));
  ok(top <= 440, `the course in the preview starts in the upper half of the window (${top} pixels down)`);
  // The keyboard stays where the person is: the slide the frame shows has loaded, and has not taken it. So the arrow keys
  // go on along the list of slides, and between the two views, one press after another, however slowly they come.
  const framed = () => page.evaluate(() => document.querySelector("[data-preview-frame]").contentDocument?.querySelector("#slide-title, main h1")?.textContent?.trim());
  const keyboard = () => page.evaluate(() => { const at = document.activeElement; return at.tagName === "SELECT" ? at.selectedIndex : at.value ?? at.tagName; });
  ok(await keyboard() !== "IFRAME", "opening the preview leaves the keyboard on the builder's own page");
  const firstSlide = await framed(), list = page.locator("[data-start]");
  await list.selectOption({ index: 0 });
  await list.focus();
  const went = [];
  for (const n of [1, 2]) {
    await page.keyboard.press("ArrowDown");
    const wanted = (await list.locator("option").nth(n).innerText()).replace(/^\d+\. /, "");
    await page.waitForFunction(title => document.querySelector("[data-preview-frame]").contentDocument?.querySelector("#slide-title, main h1")?.textContent?.trim() === title, wanted, { timeout: 15000 });
    await page.waitForTimeout(250);
    went.push(await keyboard());
  }
  same(went, [1, 2], "each press of the down arrow goes one slide on, and the list keeps the keyboard");
  await page.locator('[data-view="slide"]').focus();
  await page.keyboard.press("ArrowDown");
  await page.frameLocator(".sb-preview-area iframe").locator(".is-reading").first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(250);
  same(await keyboard(), "reading", "and the choice of a view keeps it when the course has changed to it");
  await page.locator('[data-view="slide"]').check();
  await list.selectOption({ label: await list.locator("option").evaluateAll((all, title) => all.map(one => one.label).find(label => label.replace(/^\d+\. /, "") === title), firstSlide) });
  // Going back does not lose the place: the editor opens at the slide the preview was at.
  const slide = await page.locator("[data-start] option").nth(2).evaluate(option => ({ id: option.value, title: option.textContent.replace(/^\d+\. /, "") }));
  await page.locator("[data-start]").selectOption(slide.id);
  await page.locator(".sb-back .sb-place").click();
  await page.locator(".sb-editor").waitFor();
  same([await page.locator(".sb-slide-heading").innerText(), await page.locator('[data-slide-button][aria-current="true"]').getAttribute("data-slide-button")], [`Slide: ${slide.title}`, slide.id], "back from the preview, the editor is at the slide the preview was at");
  await context.close();

  // Where no file can be added, a course with no picture yet says where one comes from, and the way there is a button.
  const none = await open("?courses=none&adding=none");
  await none.page.getByRole("button", { name: "Create course" }).click();
  await none.page.locator(".sb-editor").waitFor();
  await none.page.locator("#sb-tab-objects").click();
  await none.page.locator('[data-field="add-object"]').selectOption("picture");
  same(await none.page.locator(".sb-add .sb-help").innerText(), "This course has no picture yet. Add one in Course media, then come back here to put it on the slide.", "a course with no picture says where one is added");
  await none.page.locator("[data-to-media]").click();
  same(await none.page.evaluate(() => [document.querySelector('[role="tab"][aria-selected="true"]').id, document.activeElement.id]), ["sb-tab-media", "sb-tab-media"], "and its button goes there, with the keyboard");
  await none.context.close();
  log("titles in the course map, handles, numbers, rows, the preview, and where a picture is added");
}

console.log("The windows people have: wide and low, small, and with everything on the screen enlarged");
// Windows enlarges what is on a sharp screen, and more where a person has asked for larger text, so a large screen can
// hold a window that is small to a page. The first two are a 3440 by 1440 screen at 150 percent with text half as
// large again: the window filling it, and the window as it first opens. Then a 1366 by 768 laptop as it is and at 125
// percent, a 1024 by 768 screen, and a 1920 by 1080 screen at 200 percent.
for (const [width, height] of [[1512, 560], [1264, 552], [1366, 656], [1093, 514], [1024, 640], [960, 480]]) {
  // The day and time that take the most room, so this says the same at any hour.
  const at = `in a window of ${width} by ${height}`, { context, page, problems } = await open("", { width, height, now: "2028-05-20T10:00:00" });
  // A course with a long title stands in the list with the others.
  await page.locator('input[name="title"]').fill("Working with Minnesotans who use disability services: a longer title");
  await page.locator(".sb-starts .sb-button.is-primary").click();
  await page.locator(".sb-editor").waitFor();
  await page.locator(".sb-back").first().locator("a, button").click();
  await page.locator("[data-course-table]").waitFor();
  const list = await page.evaluate(() => {
    const broken = [], rows = [...document.querySelectorAll("[data-course-table] tbody tr")].map(row => Math.round(row.getBoundingClientRect().height));
    const walk = document.createTreeWalker(document.querySelector("[data-course-table]"), NodeFilter.SHOW_TEXT);
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      if (node.parentElement.closest(".sr-only")) continue;
      for (const word of node.textContent.matchAll(/\S+/g)) {
        const range = document.createRange();
        range.setStart(node, word.index);
        range.setEnd(node, word.index + word[0].length);
        if (new Set([...range.getClientRects()].map(box => Math.round(box.top))).size > 1) broken.push(word[0]);
      }
    }
    const room = document.querySelector(".sb-home-courses").getBoundingClientRect(), table = document.querySelector("[data-course-table]").getBoundingClientRect();
    return { broken, tallest: Math.max(...rows), over: Math.max(0, Math.round(table.right - room.right)) };
  });
  same([list.broken, list.over], [[], 0], `${at}, no word in the list of courses is broken, and the list keeps to its place`);
  ok(list.tallest <= 160, `${at}, a course takes no more than a few lines of the list (${list.tallest} pixels)`);
  await fits(page, `the list ${at}`);
  await shot(page, `window-${width}-list`);

  await page.locator("[data-course-link]").last().click();
  await page.locator(".sb-canvas-stage iframe").waitFor();
  await page.waitForFunction(() => document.querySelector(".sb-canvas-stage iframe")?.contentDocument?.querySelector("#frame *") !== null, undefined, { timeout: 30000 });
  /** Where a part of the page is, and whether all of it is in the window. */
  const place = selector => page.evaluate(what => { const box = document.querySelector(what).getBoundingClientRect(); return { width: Math.round(box.width), height: Math.round(box.height), whole: box.top >= 0 && box.left >= 0 && Math.floor(box.bottom) <= innerHeight && Math.floor(box.right) <= innerWidth }; }, selector);
  const steady = () => page.evaluate(() => [document.documentElement.scrollHeight - innerHeight, Math.round(scrollY)]);
  same(await steady(), [0, 0], `${at}, the editor takes exactly the window`);
  const editor = { slide: await place(".sb-canvas-stage"), map: await place(".sb-map"), side: await place(".sb-side"), bar: await place(".sb-topbar") };
  same(Object.values(editor).map(part => part.whole), [true, true, true, true], `${at}, the slide, the course map, the details and the bar are all in sight: ${JSON.stringify(editor)}`);
  ok(editor.slide.width >= Math.min(width * .34, 560), `${at}, the slide is large enough to work on (${editor.slide.width} pixels wide)`);
  for (const tab of ["properties", "course", "media"]) { await page.locator(`#sb-tab-${tab}`).click(); await fits(page, `the editor's ${tab} ${at}`); }
  await page.locator("#sb-tab-properties").click();
  await shot(page, `window-${width}-editor`);
  /** Whether a person can press each of these: all of it is in the window, and nothing is drawn over its middle. */
  const pressed = selector => page.evaluate(what => [...document.querySelectorAll(what)].map(node => {
    const box = node.getBoundingClientRect(), there = document.elementFromPoint((box.left + box.right) / 2, (box.top + box.bottom) / 2);
    return [node.textContent.trim().slice(0, 40), box.top >= 0 && box.left >= 0 && box.bottom <= innerHeight && box.right <= innerWidth && (there === node || node.contains(there))];
  }).filter(([, can]) => !can).map(([name]) => name), selector);
  // The menu of a slide low in the map: every line of it can be reached, wherever its button is.
  const menus = page.locator(".sb-slide-row .sb-menu-button");
  for (const which of [0, 2, await menus.count() - 1]) {
    await menus.nth(which).click();
    same([await page.locator('.sb-menu-list [role="menuitem"]').count(), await pressed('.sb-menu-list [role="menuitem"]')], [8, []], `${at}, every line of the menu of slide ${which + 1} can be pressed`);
    if (which) await shot(page, `window-${width}-menu-${which + 1}`);
    await page.keyboard.press("Escape");
    same(await page.evaluate(() => [document.querySelector(".sb-menu-list"), document.activeElement.closest(".sb-menu-button") !== null]), [null, true], `${at}, Esc closes the menu and goes back to its button`);
  }
  // Choosing several slides: the next check box is still there to press once the first is ticked, in the same place.
  await page.evaluate(() => { document.querySelector(".sb-map-list").scrollTop = 0; });
  const boxOf = n => page.locator(".sb-slide-row > input").nth(n).evaluate(node => { const b = node.getBoundingClientRect(); return Math.round(b.top); });
  const beforeTick = await boxOf(1);
  await page.locator(".sb-slide-row > input").nth(0).check();
  same([await boxOf(1), await pressed(".sb-section:first-child .sb-slide-row:nth-of-type(2) > input")], [beforeTick, []], `${at}, ticking one slide leaves the next one's check box where it was, in sight`);
  await page.locator(".sb-slide-row > input").nth(1).check();
  same([await page.locator(".sb-bulk > p").innerText(), await pressed(".sb-bulk button")], ["2 selected", []], `${at}, what can be done with two slides is in sight`);
  await fits(page, `the editor with two slides chosen ${at}`);
  await shot(page, `window-${width}-chosen`);
  await page.locator(".sb-bulk > .sb-button").click();
  same([await page.locator(".sb-bulk").count(), await page.locator(".sb-slide-row > input:checked").count()], [0, 0], `${at}, Clear lets both go`);

  await page.locator("[data-preview-link]").click();
  await page.frameLocator(".sb-preview-area iframe").locator("main h1, main h2").first().waitFor({ timeout: 30000 });
  await page.waitForTimeout(300);
  same(await steady(), [0, 0], `${at}, the preview takes exactly the window, and opening it scrolls nothing`);
  const preview = { screen: await place("[data-preview-frame]"), back: await place(".sb-back"), controls: await place(".sb-preview-controls") };
  same(Object.values(preview).map(part => part.whole), [true, true, true], `${at}, the learner's whole screen, the way back and the controls are all in sight: ${JSON.stringify(preview)}`);
  await fits(page, `the preview ${at}`);
  await shot(page, `window-${width}-preview`);
  // A screen higher than the window scrolls in its own place: the page around it stays where it is.
  await page.locator('[data-size="phone"]').check();
  await page.waitForFunction(() => document.querySelector("[data-preview-frame]")?.clientWidth === 390);
  await page.frameLocator(".sb-preview-area iframe").locator("main h1, main h2").first().waitFor({ timeout: 30000 });
  await page.waitForTimeout(300);
  same([await steady(), (await place(".sb-back")).whole], [[0, 0], true], `${at}, with a phone's screen shown the page around it does not move`);
  same(problems, [], `${at}, the page reports nothing wrong`);
  await context.close();
}

console.log("Writing a slide by hand: its words, its pictures, its title");
{
  // In the window a 3440 by 1440 screen has when Windows enlarges what is on it: what a person needs first is in sight.
  const { context, page, problems } = await open("?courses=none", { width: 1512, height: 560 });
  await page.getByLabel("Title of the new course").fill("Written by hand");
  await page.getByRole("button", { name: "Create course" }).click();
  await page.locator(".sb-editor").waitFor();
  const slide = page.frameLocator(".sb-canvas-stage iframe").locator("#frame"), panel = page.locator("#sb-panel-properties"), canvas = page.locator("[role=application]");
  const undo = page.getByRole("button", { name: "Undo", exact: true }), redo = page.getByRole("button", { name: "Redo", exact: true });
  const add = async design => {
    await page.getByLabel("Design of the new slide").selectOption({ label: design });
    await page.getByRole("button", { name: "Add slide", exact: true }).click();
    await page.waitForTimeout(150);
  };
  /** Presses twice on the middle of an object, as a person does to write in it. */
  const press = async name => {
    const at = await slide.locator(`[data-object]`).filter({ hasText: name }).first().boundingBox();
    await page.mouse.dblclick(at.x + at.width / 2, at.y + at.height / 2);
    await toField();
  };
  /** The keyboard goes from the slide to a field a moment after it is asked to. */
  const toField = () => page.waitForFunction(() => document.activeElement.matches("#sb-panel-properties :is(input, select, textarea)"), undefined, { timeout: 5000 });
  /** The field that has the keyboard: its label, what is picked out in it, and whether all of it is in sight. */
  const field = () => page.evaluate(() => {
    const at = document.activeElement, box = at.getBoundingClientRect(), room = document.querySelector(".sb-tabpanel").getBoundingClientRect();
    return { label: at.labels?.[0]?.textContent ?? at.textContent, picked: at.value?.slice(at.selectionStart, at.selectionEnd) ?? null, inSight: box.top >= room.top && box.bottom <= Math.min(room.bottom, innerHeight) };
  });
  const fields = () => panel.locator(".sb-group").first().evaluate(group => [...group.querySelectorAll("label, summary, legend")].filter(node => node.getClientRects().length && !node.closest(".sb-swatch")).map(node => node.textContent));
  const said = async (words, why) => { await page.waitForFunction(text => document.querySelector("[data-live]").textContent.includes(text), words, { timeout: 5000 }).catch(() => {}); same((await page.locator("[data-live]").textContent()).includes(words), true, `${why}: "${await page.locator("[data-live]").textContent()}"`); };
  const place = page.locator("[data-picture-place]");

  // Every design's words can be written: each is one box, a line for each paragraph.
  await add("Words on navy beside a photograph");
  await press("The words for this slide.");
  same(await field(), { label: "Words", picked: "The words for this slide.", inSight: true }, "pressing twice on the words of a slide goes to their box, in sight, with the words a new slide starts with picked out");
  await page.keyboard.type("Say hello\nAsk what would help\nIntroduce the team");
  same(await slide.locator("[data-object] p").allInnerTexts(), ["Say hello", "Ask what would help", "Introduce the team"], "what is typed takes their place, and each line is a paragraph on the slide");
  same((await fields()).slice(0, 4), ["Words (Shape)", "Words", "Style", "Style of each line"], "the words come first, then how they are drawn");
  same((await fields()).slice(-6), ["Name", "Position and size", "X", "Y", "Width", "Height"], "and the object's name and place come last");
  await shot(page, "hand-words");
  await undo.click();
  same(await slide.locator("[data-object] p").allInnerTexts(), ["The words for this slide."], "one Undo takes back all of the typing");
  await redo.click();
  await panel.getByLabel("Style", { exact: true }).selectOption({ label: "Bulleted list" });
  same(await slide.locator("[data-object] li").allInnerTexts(), ["Say hello", "Ask what would help", "Introduce the team"], "the style is for every line");
  await panel.getByText("Style of each line").click();
  await panel.getByLabel(/^Line 1: Say hello/).selectOption({ label: "Heading" });
  same([await slide.locator("[data-object] li").count(), await panel.getByLabel("Style", { exact: true }).evaluate(node => node.selectedOptions[0].textContent)], [2, "More than one"], "or for one line, and then the field for every line says there is more than one");
  await panel.getByLabel("Words", { exact: true }).fill("Say hello\nAsk what would help\nIntroduce the team\nShow them round");
  same([await slide.locator("[data-object] li").count(), await slide.locator("[data-object] li").last().innerText()], [3, "Show them round"], "a line added to a list is one more row of it");
  await shot(page, "hand-styles");
  await runAxe(page, "the fields of a slide's words");
  await fits(page, "the fields of a slide's words");

  // Bold, italic and a link: for the words selected in the box, with a button or its key, each one step of Undo.
  const words = panel.getByLabel("Words", { exact: true }), four = "Say hello\nAsk what would help\nIntroduce the team\nShow them round";
  const pickOut = part => words.evaluate((box, part) => { box.scrollIntoView({ block: "center" }); box.focus(); const at = box.value.indexOf(part); box.setSelectionRange(at, at + part.length); }, part);
  const drawn = css => slide.locator(`[data-object] ${css}`).allInnerTexts(), tool = name => panel.getByRole("button", { name, exact: true });
  await pickOut("what would");
  await tool("Bold").click();
  same([await drawn("strong"), await words.inputValue()], [["what would"], four.replace("what would", "**what would**")], "Bold makes the words selected in the box bold on the slide");
  await shot(page, "hand-bold");
  same(await field(), { label: "Words", picked: "what would", inSight: true }, "and the box keeps the keyboard, with the words still selected");
  await said("Bold added", "and it is said");
  same(await page.locator(".sb-word-tools > button").evaluateAll(nodes => nodes.map(node => [Math.round(node.getBoundingClientRect().height), getComputedStyle(node).borderTopWidth])), [[34, "1px"], [34, "1px"], [34, "1px"]], "the three buttons look alike");
  await page.keyboard.press("Control+i");
  same([await drawn("strong em, em strong"), await drawn("strong")], [["what would"], ["what would"]], "Ctrl+I makes them italic as well");
  await tool("Bold").click();
  same([await drawn("strong"), await drawn("em")], [[], ["what would"]], "Bold again takes the bold off, and only the bold");
  await said("Bold taken off", "and it is said");
  await page.keyboard.press("Control+z");
  same([await drawn("strong"), await drawn("em")], [["what would"], ["what would"]], "Ctrl+Z in the box takes back the last press");
  await undo.click();
  await undo.click(); await undo.click(); await undo.click();
  same([await words.inputValue(), await drawn("strong, em")], [four, []], "each press is one step of the course's Undo");
  await words.evaluate(box => { box.focus(); box.setSelectionRange(5, 5); });
  await page.keyboard.press("Control+b");
  same(await drawn("strong"), ["hello"], "with nothing selected it is for the word the caret is in");
  await said("Bold added", "and it is said");
  await page.keyboard.press("Control+b");
  await said("Bold taken off", "and pressed again it is taken off");
  await words.evaluate(box => { box.setRangeText("  ", 9, 9, "start"); box.setSelectionRange(10, 10); });
  await page.keyboard.press("Control+b");
  await said("Select some words in the box first.", "and where there is no word, it says what to do");
  await pickOut("Introduce the team");
  await page.keyboard.press("Shift+Tab");
  same([(await field()).label, (await field()).inSight], ["Link", true], "the buttons are the stops before the box, in sight");
  await page.keyboard.press("Enter");
  const link = page.getByRole("dialog", { name: "Link" });
  await link.waitFor();
  same([await link.locator("p").first().innerText(), await page.evaluate(() => document.activeElement.labels[0].textContent)], ["Learners select “Introduce the team” to open this address.", "Address"], "Link asks for the address, and says for which words");
  await page.keyboard.type("the team page");
  await page.keyboard.press("Enter");
  same(await link.getByRole("alert").innerText(), "That is not an address a course can use. A web address starts with https://", "an address that cannot be one is refused, with the reason beside it");
  await runAxe(page, "the window that asks for a link's address");
  await shot(page, "hand-link");
  await link.getByLabel("Address").fill("mn.gov/dhs");
  await page.keyboard.press("Enter");
  await link.waitFor({ state: "hidden" });
  await slide.locator("[data-object] a").waitFor();
  // The player adds, for screen readers, that a link opens in a new tab.
  same([(await drawn("a")).map(text => text.split("\n")[0]), await slide.locator("[data-object] a").getAttribute("href")], [["Introduce the team"], "https://mn.gov/dhs"], "the words are a link, and an address without https: gets it");
  await said("Link added", "and it is said");
  await toField();
  same(await field(), { label: "Words", picked: "Introduce the team", inSight: true }, "the keyboard goes back to the box, with the words still selected");
  await page.keyboard.press("Control+k");
  await link.waitFor();
  same(await link.getByLabel("Address").inputValue(), "https://mn.gov/dhs", "Ctrl+K on a link shows its address");
  await link.getByRole("button", { name: "Take the link off", exact: true }).click();
  await link.waitFor({ state: "hidden" });
  await said("Link taken off", "and it can be taken off");
  same([await drawn("a"), await words.inputValue()], [[], four], "which leaves the words as they were");
  await runAxe(page, "the buttons under a slide's words");
  await fits(page, "the buttons under a slide's words");

  // The photograph: its place is on the slide, with the button that fills it.
  const design = await place.evaluate(node => { const stage = document.querySelector(".sb-canvas-stage").getBoundingClientRect(), box = node.getBoundingClientRect(), n = value => Math.round(value / stage.width * 1280 / 4) * 4; return [n(box.left - stage.left), n(box.top - stage.top), n(box.width), n(box.height)]; });
  same(design, [560, 112, 720, 608], "the place the design keeps for a photograph is marked where the photograph will be");
  const choose = place.getByRole("button", { name: "Choose a picture", exact: true });
  await canvas.focus();
  await page.keyboard.press("Tab");
  same(await choose.evaluate(node => [node === document.activeElement, node.getBoundingClientRect().height >= 44]), [true, true], "the next stop after the slide is the button that chooses the photograph");
  await shot(page, "hand-place");
  // Playwright takes over the browser's window for files only while something listens for it, and a key press is quicker
  // than its next start: so something listens for all of this.
  page.on("filechooser", () => {});
  const give = async (press, files) => { const [chooser] = await Promise.all([page.waitForEvent("filechooser"), press()]); await chooser.setFiles(files); };
  await give(() => page.keyboard.press("Enter"), { name: "notes.jpg", mimeType: "image/jpeg", buffer: Buffer.from("These are words, not a picture.") });
  await said("This is not a picture the Slide builder can use.", "a file that is not a picture is refused, and it is said");
  same([await place.locator(".sb-problem").count(), await choose.evaluate(node => node === document.activeElement)], [1, true], "the reason stands at the photograph's place, and the keyboard stays on the button");
  await shot(page, "hand-refused");
  await runAxe(page, "a photograph's place with a reason in it");
  await give(() => page.keyboard.press("Enter"), "public/equity-toolkit-player/photos/lesson-01-b.webp");
  await slide.locator("img[data-object]").waitFor();
  await toField();
  same([await place.count(), (await field()).label, (await field()).inSight], [0, "Description", true], "the photograph takes its place, and the keyboard goes on to its description, in sight");
  await said("Added Photograph", "and it is said");
  await page.keyboard.type("Two people talk at a table.");
  same(await slide.locator("img[data-object]").getAttribute("alt"), "Two people talk at a table.", "what is typed describes the photograph");
  await page.waitForTimeout(300);
  await shot(page, "hand-photograph");
  await give(() => panel.getByRole("button", { name: "Change picture", exact: true }).click(), "public/equity-toolkit-player/photos/lesson-02-b.webp");
  await said("Photograph: picture changed", "another picture can take its place");
  same([await slide.locator("img[data-object]").count(), await slide.locator("img[data-object]").getAttribute("alt"), await panel.getByLabel("Description", { exact: true }).inputValue()], [1, "", ""], "and it is not described with the words of the one before");
  same((await panel.getByLabel("Picture", { exact: true }).locator("option").allInnerTexts()).length, 2, "both are in the course's media");
  await undo.click(); await undo.click(); await undo.click();
  same([await place.count(), await slide.locator("img[data-object]").count()], [1, 0], "three Undos take back the other picture, the description and the photograph, and its place is there again");
  await page.locator("#sb-tab-media").click();
  same(await page.locator("[data-media]").count(), 0, "with nothing left behind in the course's media");
  await redo.click();
  same([await place.count(), await page.locator("[data-media]").count()], [0, 1], "one Redo puts the photograph back");

  // Where a person has put something else in its place, the slide is theirs: no button stands on it.
  await add("Photograph across the slide");
  same(await place.count(), 1, "a slide with the photograph across it marks its place");
  await page.locator("#sb-tab-objects").click();
  await page.locator('[data-field="add-object"]').selectOption("shape");
  await page.getByRole("button", { name: "Add object" }).click();
  await page.locator("#sb-tab-properties").click();
  for (const [name, value] of [["X", "0"], ["Y", "112"], ["Width", "1280"], ["Height", "368"]]) { await panel.getByLabel(name, { exact: true }).fill(value); await panel.getByLabel(name, { exact: true }).press("Enter"); }
  same(await place.count(), 0, "something drawn over the middle of the place takes the button away");
  // A plain shape is given words the same way, and loses them the same way.
  await canvas.press("Enter");
  await toField();
  same((await field()).label, "Words", "Enter on the slide goes to the words of a shape that has none");
  await page.keyboard.type("Start here");
  ok(await slide.locator("[data-object]").filter({ hasText: "Start here" }).count(), "a shape is given words by writing them");
  await panel.getByLabel("Words", { exact: true }).fill("");
  same(await slide.locator("[data-object]").filter({ hasText: "Start here" }).count(), 0, "and has none again when they are taken out");

  // The title: one field, wherever it is looked for.
  await press("New slide");
  same([await field(), await page.getByLabel("Slide title", { exact: true }).count()], [{ label: "Slide title", picked: "New slide", inSight: true }, 1], "pressing twice on the title goes to the slide's title, and it is there once");
  await page.keyboard.type("A first day");
  same(await page.locator('[data-slide-button][aria-current="true"] .sb-slide-title').innerText(), "3. A first day", "the title is the slide's name in the course map too");
  await runAxe(page, "the fields of a slide's title");
  await runAxe(page, "a slide with nothing left to choose");

  // The Objects tab adds a picture from a file in one step too.
  await add("Title and text");
  await page.locator("#sb-tab-objects").click();
  await page.locator('[data-field="add-object"]').selectOption("picture");
  await give(() => page.locator(".sb-add").getByRole("button", { name: "Choose a picture", exact: true }).click(), "public/equity-toolkit-player/photos/lesson-02-b.webp");
  await slide.locator("img[data-object]").waitFor();
  same([await page.locator("[data-object-button][aria-pressed=true]").count(), await page.locator('[role="tab"][aria-selected="true"]').innerText()], [1, "Objects"], "a picture chosen in the Objects tab is on the slide and in the list, chosen");
  same(problems, [], "the page reports nothing wrong");
  await context.close();

  // The host's own window: closing it changes nothing, and choosing in it fills the place.
  const windowed = await open("?courses=none&adding=window", { width: 1264, height: 552 });
  await windowed.page.getByRole("button", { name: "Create course" }).click();
  await windowed.page.locator(".sb-editor").waitFor();
  await windowed.page.getByLabel("Design of the new slide").selectOption({ label: "Opening photograph" });
  await windowed.page.getByRole("button", { name: "Add slide", exact: true }).click();
  const there = windowed.page.locator("[data-picture-place]"), button = there.getByRole("button", { name: "Choose a picture", exact: true });
  await runAxe(windowed.page, "a photograph's place on navy");
  await shot(windowed.page, "hand-opening");
  await button.click();
  await windowed.page.waitForTimeout(300);
  same([await there.count(), await there.locator(".sb-problem").count(), await button.evaluate(node => node === document.activeElement)], [1, 0, true], "closing the window changes nothing, says nothing is wrong, and leaves the keyboard on the button");
  same(await windowed.page.locator(".sb-canvas input[type=file]").count(), 0, "a host with its own window gets no file field");
  await button.click();
  await windowed.page.frameLocator(".sb-canvas-stage iframe").locator("img[data-object]").waitFor();
  same(await there.count(), 0, "the picture the window gave takes its place");
  await windowed.context.close();

  const no = await open("?courses=none&adding=none");
  await no.page.getByRole("button", { name: "Create course" }).click();
  await no.page.locator(".sb-editor").waitFor();
  await no.page.getByLabel("Design of the new slide").selectOption({ label: "Text and picture" });
  await no.page.getByRole("button", { name: "Add slide", exact: true }).click();
  same([await no.page.locator("[data-picture-place]").innerText(), await no.page.locator("[data-picture-place] button").count()], ["A picture goes here", 0], "where no file can be added the place says what goes there, with no button");
  await runAxe(no.page, "a picture's place with no way to add a file");
  await no.context.close();
  log("words by the line, styles, a photograph's place, another picture, a shape's words, the title");
}

console.log("Several slides at once");
{
  const { context, page, problems } = await open();
  await openEditor(page);
  /** The slides' titles, in order, section by section. */
  const order = () => page.evaluate(() => [...document.querySelectorAll(".sb-section")].map(section => [...section.querySelectorAll(".sb-slide-title")].map(title => title.textContent.replace(/^\d+\. /, ""))));
  /** The number each slide has in the map, from the first section to the last. */
  const places = () => page.locator(".sb-slide-title").evaluateAll(titles => titles.map(title => parseInt(title.textContent, 10)));
  const tick = n => page.locator(".sb-slide-row > input").nth(n).check();
  const act = name => page.locator(".sb-bulk .sb-row").getByRole("button", { name, exact: true }).click();
  const choose = async name => { await page.locator(".sb-bulk .sb-menu-button").click(); await page.getByRole("menuitem", { name, exact: true }).click(); };
  const start = await order(), [a, b, c] = start[0];
  same(start[0].length, 3, "the example's first section has three slides");
  await tick(0); await tick(1);
  same(await page.locator(".sb-bulk .sb-menu-button").evaluate(node => node.innerText.replace(/\s+/g, " ").trim()), "More More for the selected slides", "the menu says it is for the chosen slides");
  await act("Move down");
  same((await order())[0], [c, a, b], "Move down moves both slides one place, side by side");
  same(await places(), start.flat().map((_, n) => n + 1), "and the map counts the slides in the order they are now in");
  await act("Move up");
  same((await order())[0], [a, b, c], "Move up takes them back, and they stay chosen for it");
  await choose("Duplicate");
  same([(await order())[0].length, (await order()).flat().length], [5, start.flat().length + 2], "Duplicate copies both");
  same(await places(), [...start.flat(), a, b].map((_, n) => n + 1), "and the slides after them count on from there");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  same(await order(), start, "and one Undo takes both copies away");
  await choose("Move to section…");
  await page.locator("dialog[open] select").selectOption({ index: 1 });
  await page.locator("dialog[open]").getByRole("button", { name: "Apply", exact: true }).click();
  const moved = await order();
  same([moved[0], [a, b].every(title => moved.flat().includes(title)), moved.flat().length], [[c], true, start.flat().length], "Move to section takes both to another section, and none is lost");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await choose("Delete");
  same([(await order())[0], await page.locator(".sb-bulk").count()], [[c], 0], "Delete takes both away, and nothing is chosen any more");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  same(await order(), start, "and one Undo brings both back");
  same(problems, [], "the page reports nothing wrong");
  await context.close();
  log("move up and down, duplicate, move to a section, delete, each undone in one step");
}

console.log("Every screen, at the usual size");
{
  const { context, page, problems } = await open();
  const titles = [];
  let screens = 0;
  await everyScreen(page, async name => {
    screens++;
    await page.mouse.move(0, 0);
    await page.waitForTimeout(300);
    await shot(page, name);
    await runAxe(page, name);
    await fits(page, name);
    if (["list", "editor", "preview"].includes(name)) titles.push(await page.title());
    if (name === "editor") same(await page.evaluate(() => [document.activeElement?.tagName, document.activeElement?.textContent]), ["H1", "Course: An example slide course"], "on a new screen, focus is on its heading");
  });
  same(titles, ["Slide builder", `${TITLE} - Slide builder`, `Preview: ${TITLE} - Slide builder`], "the page's title names the screen");
  ok(await page.frameLocator(".sb-preview-area iframe").locator("main").getByText("Welcome to the example course").count(), "the preview plays the course from its first slide");
  same(problems, [], "the page reports nothing wrong on any screen");
  await context.close();
  log(`${screens} screens: axe finds nothing, nothing scrolls sideways, no words cut off`);
}

console.log("Every screen at 200% zoom, and with text alone twice as large");
{
  const zoomed = await open("", { width: 720, height: 450, scale: 2 });
  await everyScreen(zoomed.page, async name => {
    await zoomed.page.mouse.move(0, 0);
    await zoomed.page.waitForTimeout(300);
    if (["list", "editor", "editor-narration", "publish", "preview"].includes(name)) await shot(zoomed.page, `zoom200-${name}`);
    await runAxe(zoomed.page, `${name} at 200% zoom`);
    await fits(zoomed.page, `${name} at 200% zoom`);
  });
  same(zoomed.problems, [], "the page reports nothing wrong at 200% zoom");
  await zoomed.context.close();

  const large = await open("", { text: 32 });
  same(await large.page.evaluate(() => getComputedStyle(document.querySelector("#slide-builder p")).fontSize), "33.6px", "text follows the size the person set in the browser");
  await everyScreen(large.page, async name => {
    await large.page.mouse.move(0, 0);
    await large.page.waitForTimeout(300);
    if (["list", "editor", "editor-narration", "publish", "preview"].includes(name)) await shot(large.page, `text200-${name}`);
    await runAxe(large.page, `${name} with text at 200%`);
    await fits(large.page, `${name} with text at 200%`);
  });
  same(large.problems, [], "the page reports nothing wrong with text at 200%");
  await large.context.close();
  log("axe finds nothing, nothing scrolls sideways, no words cut off");
}

console.log("Saving: kept, not kept, refused");
{
  const { context, page } = await open();
  await openEditor(page);
  const id = await courseId(page);
  const field = page.locator('.sb-side [data-field="title"], .sb-side input[type="text"]').first();
  await field.fill("Welcome, changed");
  await field.press("Tab");
  await page.waitForFunction(() => document.querySelector("[data-save]")?.getAttribute("data-save") === "saved");
  ok((await kept(page, id)).includes("Welcome, changed"), "a change is kept by the host, and only then shown as Saved");
  same(await page.locator("[data-save]").innerText(), "Saved", "the words say Saved");
  await shot(page, "saved");
  await context.close();

  const failing = await open("?put=failed");
  await openEditor(failing.page);
  const failingId = await courseId(failing.page);
  const before = await kept(failing.page, failingId);
  const states = [];
  await failing.page.exposeFunction("sawSaveState", state => { states.push(state); });
  await failing.page.evaluate(() => { const node = document.querySelector("[data-save]"); new MutationObserver(() => window.sawSaveState(node.getAttribute("data-save"))).observe(node, { attributes: true }); });
  const failingField = failing.page.locator('.sb-side input[type="text"]').first();
  await failingField.fill("Never kept");
  await failingField.press("Tab");
  await failing.page.waitForFunction(() => document.querySelector("[data-save]")?.getAttribute("data-save") === "error", undefined, { timeout: 15000 });
  same(await failing.page.locator("[data-save]").innerText(), "Not saved yet. Trying again.", "a course that was not kept is shown as not saved");
  await failing.page.waitForTimeout(6000);
  same(states.includes("saved"), false, "and is never shown as Saved, however often it is tried again");
  same(await kept(failing.page, failingId), before, "the host kept nothing");
  same(await failing.page.evaluate(() => window.plainHost.work.unkept()), true, "the host is told there is work that is not kept");
  await shot(failing.page, "not-saved");
  await runAxe(failing.page, "the editor with a course that is not saved");
  await failing.context.close();

  const refusing = await open("?put=refused");
  await openEditor(refusing.page);
  const refusingField = refusing.page.locator('.sb-side input[type="text"]').first();
  await refusingField.fill("Refused");
  await refusingField.press("Tab");
  await refusing.page.waitForFunction(() => /^Not saved: /.test(document.querySelector("[data-save]")?.textContent ?? ""), undefined, { timeout: 15000 });
  same(await refusing.page.locator("[data-save]").innerText(), "Not saved: This page keeps nothing.", "a refused save says why");
  same([await saveState(refusing.page), await refusing.page.evaluate(() => getComputedStyle(document.querySelector("[data-save]")).color)], ["refused", "rgb(139, 28, 28)"], "and is shown as a problem, not as Saved");
  await shot(refusing.page, "save-refused");
  await refusing.context.close();

  // Leaving with changes that could not be kept: the host asks, and the course stays open until the person says to go.
  const leaving = await open("?put=refused&leaving=asked");
  await openEditor(leaving.page);
  const leavingField = leaving.page.locator('.sb-side input[type="text"]').first();
  await leavingField.fill("Not to be lost");
  await leavingField.press("Tab");
  await leaving.page.waitForFunction(() => document.querySelector("[data-save]")?.getAttribute("data-save") === "refused");
  const questions = [], answers = [false, true];
  leaving.page.on("dialog", dialog => { questions.push(dialog.message()); void (answers.shift() ? dialog.accept() : dialog.dismiss()); });
  await leaving.page.getByRole("button", { name: "Your slide courses" }).click();
  await leaving.page.waitForTimeout(400);
  same([questions, await leaving.page.locator(".sb-editor").count(), await leavingField.inputValue()], [["Leave without the changes?"], 1, "Not to be lost"], "the person is asked before changes that were not kept are left, and staying keeps them on the screen");
  await leaving.page.locator("[data-preview-link]").click();
  await leaving.page.locator("[data-editor-notice]").waitFor();
  same([await leaving.page.locator("[data-editor-notice]").innerText(), await leaving.page.locator(".sb-editor").count()], ["Not saved: This page keeps nothing.", 1], "a preview of changes that were not kept is not opened, and why is shown");
  await shot(leaving.page, "preview-not-kept");
  await leaving.page.getByRole("button", { name: "Your slide courses" }).click();
  await leaving.page.locator("[data-course-link]").first().waitFor();
  same(questions.length, 2, "and leaves them when the person says so");
  await leaving.context.close();
  log("kept, failed and refused, and leaving with changes that were not kept");
}

console.log("What a host can do differently");
{
  const empty = await open("?courses=none");
  same(await empty.page.locator("[data-course-link]").count(), 0, "with no course kept, the list has no course");
  ok(await empty.page.getByText("There are no slide courses yet.").count(), "and says so");
  await shot(empty.page, "list-empty");
  await runAxe(empty.page, "the empty list");
  await empty.page.getByLabel("Title of the new course").fill("A course made here");
  await empty.page.getByRole("button", { name: "Create course" }).click();
  await empty.page.locator(".sb-editor").waitFor();
  same(await empty.page.locator("h1").evaluate(node => node.textContent), "Course: A course made here", "a new course opens in the editor");
  await empty.context.close();

  const windowed = await open("?adding=window");
  await openEditor(windowed.page);
  await windowed.page.locator("#sb-tab-media").click();
  same(await windowed.page.locator('.sb-side input[type="file"]').count(), 0, "a host with its own window for files gets no file field");
  const had = await windowed.page.locator("[data-media]").count();
  await windowed.page.locator("[data-choose-file]").click();
  await windowed.page.waitForFunction(count => document.querySelectorAll("[data-media]").length === count + 1, had);
  ok(await windowed.page.locator("[data-media]").filter({ hasText: "chosen.vtt" }).count(), "the file the host's window gave is in the course's media");
  await shot(windowed.page, "media-host-window");
  await runAxe(windowed.page, "the media list with the host's own window");
  await windowed.context.close();

  const none = await open("?adding=none");
  await openEditor(none.page);
  await none.page.locator("#sb-tab-media").click();
  same(await none.page.locator('.sb-side input[type="file"], [data-choose-file]').count(), 0, "a host that adds no files gets neither a field nor a button");
  await runAxe(none.page, "the media list with no way to add a file");
  await none.context.close();

  const asking = await open("?deleting=asked");
  same(await asking.page.locator("[data-deleted-list], [data-restore]").count(), 0, "a host that deletes for good shows no list of deleted courses");
  const questions = [];
  asking.page.on("dialog", dialog => { questions.push(dialog.message()); void dialog.accept(); });
  await asking.page.getByRole("button", { name: new RegExp(`^Delete\\s*: ${TITLE}$`) }).click();
  await asking.page.waitForFunction(() => document.querySelectorAll("[data-course-link]").length === 0);
  same(questions, [`Delete "${TITLE}" for good?`], "the host asks before it deletes for good");
  await shot(asking.page, "list-deleted-for-good");
  await runAxe(asking.page, "the list after a course is deleted for good");
  await asking.context.close();

  const lost = await open();
  await lost.page.evaluate(() => window.plainHost.nav.go({ screen: "editor", course: "no-such-course" }));
  await lost.page.locator("[data-not-opened]").waitFor();
  same(await lost.page.locator("[data-not-opened] .sb-problems :is(p, li)").allInnerTexts(), ["This course could not be opened.", "That course is no longer in your list."], "a course that cannot be opened says why");
  same(await lost.page.evaluate(() => getComputedStyle(document.querySelector("[data-not-opened] .sb-back button")).textDecorationThickness), "2px", "its way back to the list reads as a link");
  same(await lost.page.locator("[data-not-opened] button").allInnerTexts(), ["Your slide courses", "Try again"], "with the way back to the list and a way to try again");
  await shot(lost.page, "not-opened");
  await runAxe(lost.page, "the screen for a course that cannot be opened");
  await fits(lost.page, "the screen for a course that cannot be opened");
  await lost.page.getByRole("button", { name: "Your slide courses" }).click();
  await lost.page.locator("[data-course-link]").first().waitFor();
  await lost.context.close();

  const unread = await open("?list=failed");
  await unread.page.locator('[data-list-status="failed"]').waitFor();
  same(await unread.page.locator('[data-list-status="failed"] p').innerText(), "Your slide courses could not be listed. The folder <b>Courses</b> & its files could not be read.", "a list that cannot be read says so, with what the host said as text");
  same(await unread.page.getByText("There are no slide courses yet.").count(), 0, "and never says that there are no courses");
  await shot(unread.page, "list-unread");
  await runAxe(unread.page, "the list that could not be read");
  await unread.page.getByRole("button", { name: "Try again" }).click();
  await unread.page.locator("[data-course-link]").first().waitFor();
  await unread.context.close();
  log("no courses, the host's own window for files, no files, deleting for good, a course that cannot be opened, a list that cannot be read");
}

console.log("What was done is said in sight");
{
  const { context, page, problems } = await open();
  const notice = page.locator(".sb-list .sb-notice");
  const inSight = async () => page.evaluate(() => {
    const line = document.querySelector(".sb-list .sb-notice")?.getBoundingClientRect(), now = document.activeElement?.getBoundingClientRect();
    return { line: Boolean(line && line.top >= 0 && line.bottom <= window.innerHeight), clear: Boolean(line && now && (now.bottom <= line.top || now.top >= line.bottom)) };
  });
  same(await notice.count(), 0, "before anything is done, no line is shown");
  await page.getByRole("button", { name: new RegExp(`^Duplicate\\s*: ${TITLE}$`) }).dblclick();
  await notice.waitFor();
  await page.waitForFunction(() => document.querySelectorAll("[data-course-link]").length > 1);
  await page.waitForTimeout(400);
  same(await page.locator("[data-course-link]").allInnerTexts(), [`${TITLE} (copy)`, TITLE], "a double click on Duplicate makes one copy");
  same([await notice.innerText(), await inSight()], [`Made a copy: “${TITLE} (copy)”.`, { line: true, clear: true }], "and says so where it is seen, clear of the button");
  await runAxe(page, "the list with what was just done");
  await shot(page, "list-duplicated");
  // The second click of a double click lands where the next course's button has moved to.
  await page.getByRole("button", { name: new RegExp(`^Delete\\s*: ${TITLE.replace(/[()]/g, "\\$&")} \\(copy\\)$`) }).dblclick();
  await page.locator("[data-restore]").waitFor();
  await page.waitForTimeout(400);
  same(await page.locator("[data-course-link]").allInnerTexts(), [TITLE], "a double click on Delete deletes one course");
  same([await notice.innerText(), await inSight()], [`Deleted “${TITLE} (copy)”. You can restore it from Deleted courses.`, { line: true, clear: true }], "and says so where it is seen, clear of the Restore button the keyboard is on");
  same(await page.evaluate(() => document.activeElement?.hasAttribute("data-restore")), true, "the keyboard is on Restore");
  await shot(page, "list-deleted");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.querySelectorAll("[data-course-link]").length === 2);
  await page.waitForTimeout(200);
  same([await notice.innerText(), await inSight()], [`Restored “${TITLE} (copy)”.`, { line: true, clear: true }], "a restored course is said the same way");
  await shot(page, "list-restored");
  const live = await page.locator(".sb-list [data-live]").evaluateAll(nodes => nodes.map(node => [node.getAttribute("aria-live"), node.textContent]));
  same(live, [["polite", `Restored “${TITLE} (copy)”.`]], "the line that is seen is the one that is announced: there is no second copy of the words");
  await page.getByLabel("Title of the new course").fill("Made once");
  await page.getByRole("button", { name: "Create course" }).dblclick();
  await page.locator(".sb-editor").waitFor();
  await page.getByRole("button", { name: "Your slide courses" }).click();
  await page.locator("[data-course-link]").first().waitFor();
  same((await page.locator("[data-course-link]").allInnerTexts()).filter(title => title === "Made once").length, 1, "a double click on Create course makes one course");
  same(problems, [], "the page reports nothing wrong");
  await context.close();

  const windowed = await open("?opening=window");
  const button = windowed.page.locator("[data-open-file]");
  await button.click();
  await windowed.page.waitForFunction(() => document.querySelector("[data-open-file]")?.getAttribute("aria-disabled") === null);
  await windowed.page.waitForTimeout(100);
  same([await windowed.page.locator(".sb-notice").count(), await windowed.page.locator(".sb-problems").count()], [0, 0], "a window for choosing a course file that is closed again leaves nothing said");
  await button.click();
  await windowed.page.locator(".sb-problems li").waitFor();
  same(await windowed.page.locator(".sb-problems li").allInnerTexts(), ["This course file cannot be opened. It names the file <img src=x onerror=alert(1)> & holds no such file."], "a course file that is refused says why, as text");
  same(await windowed.page.locator(".sb-problems img").count(), 0, "and nothing in the words becomes a part of the page");
  await shot(windowed.page, "course-file-refused");
  await runAxe(windowed.page, "the list with a course file that was refused");
  await button.click();
  await windowed.page.locator("[data-added-notes]").waitFor();
  same(await windowed.page.locator("[data-added-notes] :is(p, li)").allInnerTexts(), [`“${TITLE} (copy)” was added. About its files:`, "The picture <b>harbor.png</b> did not come with this file."], "a course file with something to know about it says so, as text, before the course is opened");
  same(await windowed.page.locator("[data-course-link]").count(), 2, "with the course in the list");
  await runAxe(windowed.page, "the list with notes about a course file");
  await button.click();
  await windowed.page.locator(".sb-editor").waitFor();
  same(await windowed.page.locator(".sb-topbar").getByRole("button", { name: "Open a course file" }).count(), 0, "a course file that opens is shown in the editor, which offers no way to put another in its place");
  same(windowed.problems, [], "the page reports nothing wrong");
  await windowed.context.close();

  const folder = await open("?publish=folder&courses=none");
  await folder.page.getByLabel("Title of the new course").fill("A course to publish");
  await folder.page.getByRole("button", { name: "Create course" }).click();
  await folder.page.locator(".sb-editor").waitFor();
  await folder.page.locator("[data-publish-open]").click();
  await folder.page.locator("[data-publish]:not([aria-disabled])").waitFor();
  await folder.page.locator("[data-publish]").click();
  await folder.page.locator("[data-published-folder]").waitFor();
  same(await folder.page.locator("[data-published-folder] :is(p, li)").allInnerTexts(), [
    "The files of version 1 are in this folder:", "C:\\Users\\Someone\\Documents\\Slide Builder\\Published\\An example slide course",
    "a-course-to-publish-web.zip The web copy <b>opens</b> in a browser.", "No course file was made: a file named <i>film.mp4</i> cannot go in one.",
  ], "publishing says where the files are, what each is for and what to know about them, as text");
  await shot(folder.page, "published-folder");
  await runAxe(folder.page, "the Publish dialog with the folder of files");
  await folder.page.locator("[data-open-folder]").click();
  await folder.page.waitForFunction(() => document.querySelector("[data-publish-status]")?.textContent === "The folder <b>is gone</b>.");
  await folder.page.locator("[data-publish]").click();
  await folder.page.locator(".sb-publish ul.sb-problem li").waitFor();
  same([await folder.page.locator("[data-publish-status]").innerText(), await folder.page.locator(".sb-publish ul.sb-problem li").allInnerTexts(), await folder.page.locator("[data-version]").count(), await folder.page.locator("[data-published-folder]").count()],
    ["Version 2 is kept, but its files could not all be written.", ["The disk is full. <b>Free some room</b> & publish again."], 2, 0], "a version whose files could not all be written is listed, and says what to do");
  await runAxe(folder.page, "the Publish dialog when the files could not all be written");
  await folder.page.locator("[data-publish]").click();
  await folder.page.waitForFunction(() => document.querySelector("[data-publish-status]")?.textContent === "The course was not published.");
  same((await folder.page.locator('.sb-publish [role="status"]').innerText()).replace(/\n+/g, "\n"), "The course was not published.\nSlide 3 names the picture <b>harbor.png</b>, which is not there.", "a course that is not published says why where a screen reader hears it, and not to try the same again");
  same(await folder.page.locator("[data-version]").count(), 2, "and no version was added");
  await runAxe(folder.page, "the Publish dialog when the course was not published");
  same(folder.problems, [], "the page reports nothing wrong");
  await folder.context.close();

  const still = await open("", { motion: "reduce" });
  same(await still.page.evaluate(() => getComputedStyle(document.querySelector("#slide-builder .sb-button")).transitionProperty), "none", "for a person who asked for less motion, a button does not slide");
  await still.context.close();
  log("duplicate, delete, restore, one of each for a double click, a course file, the published folder, less motion");
}

console.log(`${checks} checks passed`);
} catch (error) {
  console.error(error.stack ?? error);
  process.exitCode = 1;
} finally {
  await cleanUp();
}
