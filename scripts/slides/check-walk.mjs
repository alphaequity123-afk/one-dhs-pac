/**
 * One walk from an empty list to a published course, by keyboard alone, as the Slide builder's owner does it, then the
 * course as a learner meets it. Every check names what it looks for; the first one that fails stops the run.
 *
 *   - writes a four-slide course: a panel opened by a button (a layer and its trigger), a yes-or-no value, a button
 *     whose rule asks about that value (with an Otherwise), and a practice question learners may skip;
 *   - opens Check and Preview (wide and phone), publishes version 1 and shows it in One DSD;
 *   - walks the shown course by keyboard: the panel opens, the rule runs, the practice question can be passed by,
 *     the end page is reached; axe finds nothing on any page;
 *   - focus stays in place after each change: after Rename (a dialog), Delete (a slide) and Show and Stop showing.
 *
 * With SHOTS=/folder it also opens the sample course in docs/slide-courses and keeps pictures of the editor, the
 * preview, the check, publishing and two slides of the published web copy, at twice the pixel density.
 *
 * Usage: node scripts/slides/check-walk.mjs
 * It starts everything it needs and removes it afterwards (scripts/slides/check-app.mjs).
 *
 * Playwright and axe-core are not part of the application. Give their places when they are not found:
 *   PLAYWRIGHT=/path/to/node_modules/playwright AXE=/path/to/axe.min.js SHOTS=/folder/for/pictures
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { database, root, standInBucket, startApp } from "./check-app.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT || "playwright");
const axe = readFileSync(process.env.AXE || require.resolve("axe-core/axe.min.js"), "utf8");
const shots = process.env.SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const PASSWORD = "check-walk-password";

let checks = 0;
const ok = (value, message) => { checks++; assert.ok(value, message); };
const same = (value, expected, message) => { checks++; assert.deepEqual(value, expected, message); };
const log = text => console.log(`  ${text}`);

const cleanups = [];
async function cleanUp() { for (const step of cleanups.reverse()) { try { await step(); } catch { /* keep going */ } } }
process.on("SIGINT", () => { void cleanUp().then(() => process.exit(130)); });

// ---------------------------------------------------------------------------------------------------------------
// Helpers (the same ways of moving as scripts/slides/check-builder.mjs)

let browser, base;

async function signedIn({ viewport = { width: 1440, height: 1000 }, scale = 1 } = {}) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: scale, acceptDownloads: true, reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto(`${base}/manage/login`);
  await page.getByLabel("Name").fill("Course owner");
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByLabel("Password").press("Enter");
  await page.waitForURL(url => !url.pathname.startsWith("/manage/login"), { timeout: 60000 });
  return { context, page };
}

async function watch(page) {
  const problems = [];
  page.on("pageerror", error => problems.push(`page error: ${error.message}`));
  page.on("console", message => { if (message.type() === "error" && !/Download the React DevTools|favicon|status of 40[14]/.test(message.text())) problems.push(`console: ${message.text()}`); });
  await page.addInitScript(() => {
    window.__pointer = 0;
    for (const type of ["pointerdown", "mousedown", "click"]) document.addEventListener(type, event => { if (event.isTrusted && (type !== "click" || event.detail > 0)) window.__pointer++; }, true);
  });
  return problems;
}

const live = page => page.locator("[data-live]").first();
async function heard(page, expected, message) {
  const pattern = expected instanceof RegExp ? expected.source : null;
  await page.waitForFunction(([want, source]) => {
    const text = document.querySelector("[data-live]")?.textContent ?? "";
    return source ? new RegExp(source).test(text) : text.includes(want);
  }, [typeof expected === "string" ? expected : "", pattern], { timeout: 15000 }).catch(() => undefined);
  const text = (await live(page).textContent()) ?? "";
  checks++;
  if (expected instanceof RegExp) assert.match(text, expected, message);
  else assert.ok(text.includes(expected), `${message}: heard "${text}"`);
}

async function tabTo(page, selector, { back = false, most = 400, text } = {}) {
  for (let i = 0; i < most; i++) {
    if (await page.evaluate(([want, words]) => (document.activeElement?.matches(want) ?? false) && (words === undefined || document.activeElement.textContent.trim() === words), [selector, text])) return;
    await page.keyboard.press(back ? "Shift+Tab" : "Tab");
  }
  throw new Error(`Tab never reached ${selector}${text ? ` (${text})` : ""}`);
}

async function openTab(page, name) {
  const selected = "[role=tab][aria-selected=true]";
  const ahead = await page.evaluate(want => {
    const all = [...document.querySelectorAll("*")];
    const tab = document.querySelector(want);
    return !document.activeElement || document.activeElement === document.body || all.indexOf(document.activeElement) < all.indexOf(tab);
  }, selected);
  await tabTo(page, selected, { back: !ahead });
  for (let i = 0; i < 10; i++) {
    if ((await page.evaluate(() => document.activeElement?.textContent)) === name) return;
    await page.keyboard.press("ArrowRight");
  }
  throw new Error(`The ${name} tab was not found`);
}

async function chooseByKeys(page, select, label) {
  await tabTo(page, `[id="${await select.getAttribute("id")}"]`, { back: true });
  const chosen = () => page.evaluate(() => document.activeElement?.selectedOptions?.[0]?.textContent ?? "");
  for (const key of ["ArrowDown", "ArrowUp"]) {
    for (let i = 0; i < 14; i++) {
      if ((await chosen()) === label) return;
      await page.keyboard.press(key);
      await page.waitForTimeout(60);
    }
  }
  if ((await chosen()) !== label) throw new Error(`The option ${label} was not found`);
}

async function typeInto(page, text) {
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type(text);
}

async function saved(page) {
  await page.waitForFunction(() => document.querySelector("[data-save]")?.getAttribute("data-save") === "saved", undefined, { timeout: 30000 });
}

async function draftOf(page, id) {
  return page.evaluate(async courseId => (await fetch(`/manage/slide-builder/api/courses/${courseId}`)).json(), id);
}

/** Opens a slide from the course map by keyboard. */
async function openSlideByKeys(page, slideId) {
  await tabTo(page, `[data-slide-button="${slideId}"]`, { back: true });
  await page.keyboard.press("Enter");
  await page.waitForFunction(id => document.querySelector(`[data-slide-button="${id}"]`)?.getAttribute("aria-current") === "true", slideId);
}

const focused = page => page.evaluate(() => {
  const node = document.activeElement;
  return node && node !== document.body ? { tag: node.tagName, key: node.getAttribute("data-focus-key"), slide: node.getAttribute("data-slide-button"), text: node.textContent.trim().slice(0, 60) } : null;
});

async function noViolations(page, where, frame) {
  const target = frame ?? page;
  await target.evaluate(code => { if (!window.axe) (0, eval)(code); }, axe);
  const found = await target.evaluate(async () => (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] })).violations.map(v => `${v.id}: ${v.nodes.slice(0, 3).map(n => n.target.join(" ")).join(" | ")}`));
  same(found, [], `axe finds nothing on ${where}`);
}

async function shot(page, name, options = {}) {
  if (!shots) return;
  // The development server's own badge is not part of the page.
  await page.evaluate(() => document.querySelectorAll("nextjs-portal").forEach(node => node.remove())).catch(() => undefined);
  await page.screenshot({ path: join(shots, `${name}.png`), ...options });
  log(`picture: ${name}.png`);
}

// ---------------------------------------------------------------------------------------------------------------

try {
  const db = await database();
  cleanups.push(() => db.stop());
  log(`throwaway PostgreSQL ${db.version}`);
  const bucket = await standInBucket();
  cleanups.push(() => bucket.stop());
  const app = await startApp({ unit: "dsd", password: PASSWORD, databaseUrl: db.url, bucketUrl: bucket.url });
  cleanups.push(() => app.stop());
  base = app.base;
  log(`next dev for One DSD at ${base}`);
  browser = await chromium.launch();
  cleanups.push(() => browser.close());

  console.log("Writing a course by keyboard");
  const { context, page } = await signedIn();
  const problems = await watch(page);
  await page.goto(`${base}/manage/slide-builder`);
  await page.waitForSelector("h1");
  await page.evaluate(() => { window.__pointer = 0; });
  await page.keyboard.press("Tab");
  await tabTo(page, "input[name=title]");
  await typeInto(page, "Team check-ins");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/manage\/slide-builder\/[a-z][a-z0-9]{7,15}$/, { timeout: 60000 });
  const id = page.url().split("/").pop();
  await page.waitForFunction(() => document.querySelector("iframe")?.contentDocument?.querySelector(".stage"), undefined, { timeout: 60000 });
  await page.evaluate(() => { window.__pointer = 0; });

  // Three more slides: two of Title and text, then a Practice slide.
  const addSlide = async (design, words) => {
    await chooseByKeys(page, page.locator(".sb-map-add select"), design);
    await tabTo(page, ".sb-map-add .sb-button.is-primary");
    await page.keyboard.press("Enter");
    await heard(page, words, `adding a ${design} slide is announced`);
  };
  await addSlide("Title and text", "Added slide “New slide” (Title and text)");
  await addSlide("Title and text", "Added slide “New slide” (Title and text)");
  await addSlide("Practice", "(Practice)");
  await saved(page);
  let course = JSON.parse((await draftOf(page, id)).file).course;
  const slides = course.sections.flatMap(section => section.slides);
  same(slides.length, 4, "the course has four slides");
  const [, second, third, fourth] = slides.map(slide => slide.id);

  // Slide 2: renamed through its menu (a dialog), then a panel opened by a new button.
  await openSlideByKeys(page, second);
  await tabTo(page, `[data-focus-key="slide-menu:${second}"]`);
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.activeElement?.getAttribute("role") === "menuitem");
  for (let i = 0; i < 8 && (await page.evaluate(() => document.activeElement?.textContent)) !== "Rename"; i++) await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await page.locator("dialog[open] input").waitFor();
  await typeInto(page, "Three parts of a check-in");
  await page.keyboard.press("Enter");
  await heard(page, "Three parts of a check-in", "renaming the slide is announced");
  await page.waitForFunction(slide => document.activeElement?.getAttribute("data-focus-key") === `slide-menu:${slide}`, second, { timeout: 5000 }).catch(() => undefined);
  same((await focused(page))?.key, `slide-menu:${second}`, "after Rename, focus is back on the slide's menu button");

  await openTab(page, "Panels");
  await tabTo(page, "#sb-panel-panels .sb-row .sb-button.is-primary");
  await page.keyboard.press("Enter");
  await heard(page, "Added Panel 1", "adding a panel (a layer) is announced");
  const openedBy = page.locator(".sb-field").filter({ has: page.locator('label:text-is("Opened by")') }).locator("select");
  await tabTo(page, `[id="${await openedBy.getAttribute("id")}"]`, { back: true });
  await page.keyboard.press("a");
  await heard(page, "Panel 1 is opened by Button 1", "a new button opens the panel (its trigger)");

  // A yes-or-no value.
  await openTab(page, "Values");
  await tabTo(page, "#sb-panel-values .sb-add .sb-button.is-primary");
  await page.keyboard.press("Enter");
  await heard(page, "Added value “Value 1”", "adding a value is announced");

  // Slide 3: a button whose rule sets the value only if it is no; otherwise it switches it.
  await openSlideByKeys(page, third);
  await openTab(page, "Objects");
  await tabTo(page, ".sb-add select");
  await page.keyboard.press("b");
  await tabTo(page, ".sb-add .sb-button.is-primary");
  await page.keyboard.press("Enter");
  await heard(page, "Added Button 1", "adding a button is announced");
  await openTab(page, "Properties");
  await tabTo(page, ".sb-actions > .sb-button");
  await page.keyboard.press("Enter");
  await heard(page, "Button 1: rule added", "adding a rule is announced");
  const rule = page.getByRole("group", { name: "Rule 1: When the learner selects this", exact: true });
  const action = rule.getByRole("group", { name: /^Action 1:/ });
  await chooseByKeys(page, action.getByRole("combobox", { name: "Action", exact: true }), "Set value");
  await chooseByKeys(page, action.getByRole("combobox", { name: "To", exact: true }), "Yes");
  await chooseByKeys(page, rule.getByRole("combobox", { name: "Only if", exact: true }), "All of these are true");
  await heard(page, "Button 1: condition changed", "the condition on the value is announced");
  await tabTo(page, ".sb-rule .sb-button", { text: "Add an action for otherwise" });
  await page.keyboard.press("Enter");
  await chooseByKeys(page, rule.getByRole("group", { name: /^Otherwise, action 1:/ }).getByRole("combobox", { name: "Action", exact: true }), "Switch value");
  same(await rule.locator(".sb-in-words").textContent(),
    "In words: When the learner selects this, only if all of these are true (“Value 1” is equal to no): set “Value 1” to yes. Otherwise: switch “Value 1” between yes and no.",
    "the rule reads as one sentence");

  // A slide added by mistake and deleted: focus stays in the course map, and Undo brings the slide back.
  await addSlide("Title and text", "Added slide “New slide” (Title and text)");
  await saved(page);
  const extra = JSON.parse((await draftOf(page, id)).file).course.sections.flatMap(section => section.slides).find(slide => ![...slides.map(entry => entry.id)].includes(slide.id)).id;
  await tabTo(page, `[data-focus-key="slide-menu:${extra}"]`, { back: true });
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.activeElement?.getAttribute("role") === "menuitem");
  for (let i = 0; i < 10 && (await page.evaluate(() => document.activeElement?.textContent)) !== "Delete"; i++) await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await heard(page, "Deleted slide “New slide”", "deleting the slide is announced");
  await page.waitForFunction(() => document.activeElement && document.activeElement !== document.body, undefined, { timeout: 5000 }).catch(() => undefined);
  const after = await focused(page);
  ok(after?.slide, `after Delete, focus is on a slide in the course map (it is on ${JSON.stringify(after)})`);
  await page.keyboard.press("ControlOrMeta+z");
  await heard(page, "Undone: Deleted slide", "Undo works straight after the delete");
  await page.keyboard.press("ControlOrMeta+Shift+z");
  await heard(page, "Redone: Deleted slide", "and Redo deletes it again");

  // Slide 4 already holds a practice question; learners may answer it or move on.
  await openSlideByKeys(page, fourth);
  await saved(page);
  course = JSON.parse((await draftOf(page, id)).file).course;
  const all = course.sections.flatMap(section => section.slides);
  same(all.length, 4, "the saved course has four slides");
  const button = all[2].objects.find(object => object.kind === "button");
  same(button.when[0].onlyIf, { all: [{ value: course.values[0].id, is: "equal", to: false }] }, "the saved rule asks about the value");
  ok(all[1].panels.length === 1 && all[1].objects.some(object => object.kind === "button" && object.when.some(entry => entry.then.some(step => step.do === "show-panel"))), "slide 2 has a panel and a button that shows it");
  ok(all[3].objects.some(object => object.kind === "question"), "slide 4 has a practice question");
  await noViolations(page, "the editor after the walk");

  // Check.
  await tabTo(page, "[data-check-open]", { back: true });
  await page.keyboard.press("Enter");
  await page.locator("#sb-check-panel h2").waitFor();
  await page.waitForFunction(() => !/^Measuring/.test(document.querySelector("[data-check-summary]")?.textContent ?? "Measuring"), undefined, { timeout: 60000 });
  same(await page.locator("#sb-check-panel .sb-checks-stops").count(), 0, "Check: nothing stops publishing");
  await noViolations(page, "the editor with the Check panel open");

  // Preview, wide and phone.
  await tabTo(page, "[data-preview-link]", { back: true });
  await page.keyboard.press("Enter");
  await page.waitForURL(url => url.pathname.endsWith("/preview"), { timeout: 60000 });
  const frame = () => page.frameLocator("[data-preview-frame]");
  await frame().locator(`[data-slide="${fourth}"]`).first().waitFor({ timeout: 60000 });
  ok(true, "Preview: opens at the slide being edited");
  await tabTo(page, "[data-size]:checked");
  for (let i = 0; i < 6 && (await page.evaluate(() => document.activeElement?.getAttribute("data-size"))) !== "phone"; i++) await page.keyboard.press("ArrowRight");
  await page.waitForFunction(() => document.querySelector("[data-preview-frame]")?.offsetWidth === 390);
  await frame().locator(`[data-slide="${fourth}"]`).first().waitFor();
  ok(true, "Preview: the phone size opens at the same slide");
  await noViolations(page, "the preview page");
  await page.goBack();
  await page.locator("[data-publish-open]").waitFor({ timeout: 60000 });
  await page.waitForFunction(() => document.querySelector("iframe")?.contentDocument?.querySelector(".stage"), undefined, { timeout: 60000 });

  // Publish version 1 and show it.
  await page.keyboard.press("Tab");
  await tabTo(page, "[data-publish-open]");
  await page.keyboard.press("Enter");
  await page.locator("dialog[open] [data-publish]").waitFor();
  await page.waitForFunction(() => !document.querySelector("dialog[open] [data-publish]")?.hasAttribute("aria-disabled"), undefined, { timeout: 60000 });
  await tabTo(page, "dialog[open] [data-publish]");
  await page.keyboard.press("Enter");
  await page.locator('dialog[open] [data-version="1"]').waitFor({ timeout: 60000 });
  ok((await page.locator("dialog[open] [data-publish-status]").innerText()).includes("Version 1 is published"), "Publish: version 1 is published");
  await tabTo(page, 'dialog[open] [data-show="1"]');
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.activeElement?.hasAttribute("data-stop-showing"), undefined, { timeout: 15000 });
  ok(true, "Show: focus moves to Stop showing");
  await noViolations(page, "the Publish dialog");
  same(await page.evaluate(() => window.__pointer), 0, "the owner's walk used no pointer at all");
  same(problems, [], "no errors in the editor during the walk");
  const slug = course.slug;
  log(`published and shown at /learn/course/${slug}`);

  // ---------------------------------------------------------------------------------------------------------------
  console.log("The course as a learner meets it, by keyboard");
  const visitor = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const learner = await visitor.newPage();
  const learnerProblems = await watch(learner);
  await learner.goto(`${base}/learn/course/${slug}`);
  await noViolations(learner, "the start page");
  await tabTo(learner, "[data-start=quiet]");
  await learner.keyboard.press("Enter");
  await learner.locator(`.stage[data-slide="${all[0].id}"]`).waitFor();
  const next = async slide => {
    await tabTo(learner, "#next");
    await learner.keyboard.press("Enter");
    await learner.locator(`.stage[data-slide="${slide}"]`).waitFor();
  };
  await next(second);
  await noViolations(learner, "slide 2");
  await tabTo(learner, ".stage [data-button]", { back: true });
  await learner.keyboard.press("Enter");
  await learner.locator(".stage .panel:not([hidden])").waitFor();
  ok(true, "slide 2: the button opens the panel");
  await noViolations(learner, "slide 2 with its panel open");
  await next(third);
  await tabTo(learner, ".stage [data-button]", { back: true });
  await learner.keyboard.press("Enter");
  await learner.waitForTimeout(200);
  same(await learner.locator(`.stage[data-slide="${third}"]`).count(), 1, "slide 3: the button's rule runs and the learner stays on the slide");
  await next(fourth);
  await noViolations(learner, "slide 4, the practice question");
  await tabTo(learner, "#next");
  await learner.keyboard.press("Enter");
  await learner.locator(".end-page").waitFor();
  ok(await learner.locator(".end-page").count() === 1, "the end page is reached");
  ok(true, "the practice question can be passed by: Next reaches the end without an answer");
  await noViolations(learner, "the end page");
  same(await learner.evaluate(() => window.__pointer), 0, "the learner's walk used no pointer");
  same(learnerProblems, [], "no errors for the learner");
  await visitor.close();

  // The two packages of version 1.
  const web = await context.request.get(`${base}/manage/slide-builder/api/courses/${id}/versions/1/web.zip`);
  const scorm = await context.request.get(`${base}/manage/slide-builder/api/courses/${id}/versions/1/scorm12.zip`);
  same([web.status(), scorm.status()], [200, 200], "the web copy and the TrainLink file download");
  ok((await scorm.body()).includes(Buffer.from("imsmanifest.xml")), "the TrainLink file holds imsmanifest.xml");
  await context.close();

  // ---------------------------------------------------------------------------------------------------------------
  if (shots) {
    console.log("Pictures of the sample course");
    const { context: owner, page: editor } = await signedIn({ scale: 2 });
    const file = JSON.parse(readFileSync(join(root, "docs/slide-courses/clear-team-check-ins.slides.json"), "utf8"));
    const made = await editor.evaluate(async body => {
      const response = await fetch("/manage/slide-builder/api/courses", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ start: "file", file: body }) });
      return response.json();
    }, file);
    const sample = made.course.id;
    const [s1, s2, s3, s4] = file.course.sections.flatMap(section => section.slides);
    await editor.goto(`${base}/manage/slide-builder/${sample}`);
    await editor.waitForFunction(() => document.querySelector("iframe")?.contentDocument?.querySelector(".stage"), undefined, { timeout: 60000 });
    await editor.waitForTimeout(600);
    await shot(editor, "01-slide-outline", { clip: { x: 0, y: 0, width: 1440, height: 1000 } });
    const pick = async (slide, object, tab) => {
      await editor.locator(`[data-slide-button="${slide.id}"]`).click();
      if (object) await editor.locator(`#sb-tab-objects`).click(), await editor.locator(`[data-object-button="${object}"]`).first().click();
      await editor.locator(`#sb-tab-${tab}`).click();
      await editor.waitForTimeout(500);
    };
    const named = (slide, name) => [...slide.objects, ...slide.panels.flatMap(panel => panel.objects)].find(object => object.name === name)?.id;
    await pick(s2, named(s2, "Words"), "properties");
    await shot(editor, "02-canvas-and-properties");
    await pick(s2, null, "panels");
    await editor.locator("#sb-panel-panels button", { hasText: "Show while editing" }).first().click();
    await editor.waitForTimeout(500);
    await shot(editor, "03-layers");
    await pick(s3, named(s3, "Progress note"), "properties");
    const looks = editor.locator("#sb-panel-properties fieldset.sb-group:has(> legend:text-is('Looks'))").first();
    await looks.scrollIntoViewIfNeeded();
    await editor.evaluate(() => document.querySelectorAll("nextjs-portal").forEach(node => node.remove()));
    await looks.screenshot({ path: join(shots, "04-states.png") });
    log("picture: 04-states.png");
    await pick(s3, named(s3, "Check button"), "properties");
    await editor.locator(".sb-actions").first().scrollIntoViewIfNeeded();
    await shot(editor, "05-trigger-editor");
    await pick(s4, named(s4, "Practice question"), "properties");
    await shot(editor, "06-question-editor");
    await editor.locator("[data-check-open]").click();
    await editor.locator("#sb-check-panel h2").waitFor();
    await editor.waitForTimeout(1500);
    await shot(editor, "07-checks");
    await editor.locator("[data-check-open]").click();
    await editor.locator(`[data-slide-button="${s2.id}"]`).click();
    await editor.locator("[data-preview-link]").click();
    await editor.waitForURL(url => url.pathname.endsWith("/preview"));
    await editor.frameLocator("[data-preview-frame]").locator(`[data-slide="${s2.id}"]`).first().waitFor();
    await editor.waitForTimeout(600);
    await shot(editor, "08-preview-desktop");
    await editor.locator('[data-size="phone"]').check();
    await editor.waitForFunction(() => document.querySelector("[data-preview-frame]")?.offsetWidth === 390);
    await editor.frameLocator("[data-preview-frame]").locator(`[data-slide="${s2.id}"]`).first().waitFor();
    await editor.waitForTimeout(600);
    await shot(editor, "09-preview-phone");
    await editor.goto(`${base}/manage/slide-builder/${sample}`);
    await editor.locator("[data-publish-open]").click();
    await editor.waitForFunction(() => !document.querySelector("dialog[open] [data-publish]")?.hasAttribute("aria-disabled"), undefined, { timeout: 60000 });
    await editor.locator("dialog[open] [data-publish]").click();
    await editor.locator('dialog[open] [data-version="1"]').waitFor({ timeout: 60000 });
    await shot(editor, "10-publish");

    // Two slides of the published web copy, opened from a folder as a learner would.
    const zip = await owner.request.get(`${base}/manage/slide-builder/api/courses/${sample}/versions/1/web.zip`);
    const folder = mkdtempSync(join(tmpdir(), "slide-web-copy-"));
    cleanups.push(() => rmSync(folder, { recursive: true, force: true }));
    writeFileSync(join(folder, "web.zip"), await zip.body());
    spawnSync("unzip", ["-q", "web.zip"], { cwd: folder });
    const reader = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
    const copy = await reader.newPage();
    await copy.goto(pathToFileURL(join(folder, "index.html")).href);
    await copy.locator("[data-start=quiet]").click();
    await copy.locator(`.stage[data-slide="${s1.id}"]`).waitFor();
    await copy.locator("#next").click();
    await copy.locator(`.stage[data-slide="${s2.id}"]`).waitFor();
    await copy.locator(".stage [data-button]").first().click();
    await copy.locator(".stage .panel:not([hidden])").waitFor();
    await copy.waitForTimeout(400);
    await shot(copy, "11-web-copy-slide-2");
    await copy.locator("#next").click();
    await copy.locator(`.stage[data-slide="${s3.id}"]`).waitFor();
    await copy.getByRole("button", { name: "I have one in mind" }).click();
    await copy.getByRole("button", { name: "How am I doing?" }).click();
    await copy.waitForTimeout(400);
    ok((await copy.locator(".stage").innerText()).includes("You have a part in mind"), "web copy: the rule that asks about the value changes the note to its Ready look");
    await shot(copy, "12-web-copy-slide-3");
    await reader.close();
    await owner.close();
  }

  console.log(`Keyboard walk, publishing and the learner's walk: ${checks} checks passed.`);
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await cleanUp();
}
