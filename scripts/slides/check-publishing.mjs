/**
 * Uses Preview, Check and Publish in a browser as the Slide builder's owner does, by keyboard alone, then looks at
 * what publishing gives learners. Every check names what it looks for; the first one that fails stops the run.
 *
 *   - Check: the course in tests/fixtures/slides/check-courses.ts with one of each problem lists each one exactly
 *     once (words that run past their box are measured in the browser), and every item moves the focus to its field;
 *   - Publish: blocked while an item stops publishing, by the button and by the server; the stops are then fixed by
 *     keyboard through their items, and version 1 is published;
 *   - the web copy and TrainLink downloads: the same bytes twice, and only for the signed-in owner;
 *   - Show in One DSD: /learn/course/<short name> opens without sign-in, its media are served, axe finds nothing,
 *     and it answers 404 once the owner stops showing it;
 *   - Preview: opens at the chosen slide at each size, reading view has no sideways scroll at 320, 390 and 640, and
 *     a preview never changes the learner's saved place or settings;
 *   - axe on the editor with the Check panel open, the Publish dialog and the preview page;
 *   - One DHS (a second server on the same database): the preview, downloads and the shown page all answer 404.
 *
 * Usage: node scripts/slides/check-publishing.mjs        (SKIP_DHS=1 leaves out the One DHS server)
 * It starts everything it needs and removes it afterwards (scripts/slides/check-app.mjs).
 *
 * Playwright and axe-core are not part of the application. Give their places when they are not found:
 *   PLAYWRIGHT=/path/to/node_modules/playwright AXE=/path/to/axe.min.js SHOTS=/folder/for/pictures
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { database, root, standInBucket, startApp } from "./check-app.mjs";
import { WORDS } from "../../lib/slides/builder-words.ts";
import { CHECK_KINDS, runChecks } from "../../lib/slides/checks.ts";
import { PROBLEM_OVERFLOW, problemCourse } from "../../tests/fixtures/slides/check-courses.ts";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT || "playwright");
const axe = readFileSync(process.env.AXE || require.resolve("axe-core/axe.min.js"), "utf8");
const shots = process.env.SHOTS;
if (shots) mkdirSync(shots, { recursive: true });

let checks = 0;
const ok = (value, message) => { checks++; assert.ok(value, message); };
const same = (value, expected, message) => { checks++; assert.deepEqual(value, expected, message); };
const log = text => console.log(`  ${text}`);
const hash = data => createHash("sha256").update(data).digest("hex");

const course = problemCourse();
const expected = runChecks(course, { overflow: [PROBLEM_OVERFLOW] });
const PASSWORD = "check-publishing-password";

const cleanups = [];
async function cleanUp() { for (const step of cleanups.reverse()) { try { await step(); } catch { /* keep going */ } } }
process.on("SIGINT", () => { void cleanUp().then(() => process.exit(130)); });

// ---------------------------------------------------------------------------------------------------------------
// Helpers

let browser;

async function signedIn(base, viewport = { width: 1440, height: 1000 }) {
  const context = await browser.newContext({ viewport, acceptDownloads: true, reducedMotion: "reduce" });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  await page.goto(`${base}/manage/login`);
  await page.getByLabel("Name").fill("Course owner");
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByLabel("Password").press("Enter");
  await page.waitForURL(url => !url.pathname.startsWith("/manage/login"), { timeout: 60000 });
  return { context, page };
}

/** Watches a page for errors and for any pointer event (keyboard use must have none). */
async function watch(page) {
  const problems = [];
  page.on("pageerror", error => problems.push(`page error: ${error.message}`));
  page.on("console", message => { if (message.type() === "error" && !/Download the React DevTools|favicon|status of 4(01|04|09|22) /.test(message.text())) problems.push(`console: ${message.text()}`); });
  await page.addInitScript(() => {
    window.__pointer = 0;
    for (const type of ["pointerdown", "mousedown", "click"]) document.addEventListener(type, event => { if (event.isTrusted && (type !== "click" || event.detail > 0)) window.__pointer++; }, true);
  });
  return problems;
}

async function tabTo(page, selector, { back = false, most = 400 } = {}) {
  for (let i = 0; i < most; i++) {
    if (await page.evaluate(want => document.activeElement?.matches(want) ?? false, selector)) return;
    await page.keyboard.press(back ? "Shift+Tab" : "Tab");
  }
  throw new Error(`Tab never reached ${selector}`);
}

async function heard(page, words, message) {
  await page.waitForFunction(want => (document.querySelector("[data-live]")?.textContent ?? "").includes(want), words, { timeout: 15000 }).catch(() => undefined);
  const text = (await page.locator("[data-live]").first().textContent()) ?? "";
  ok(text.includes(words), `${message}: heard "${text}"`);
}

async function noViolations(page, what, frame) {
  const target = frame ?? page.mainFrame();
  await target.evaluate(code => { if (!window.axe) (0, eval)(code); }, axe);
  const result = await target.evaluate(() => window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] } }));
  same(result.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(" ")).slice(0, 4).join(", ")}`), [], `${what}: axe finds nothing`);
}

const saved = page => page.waitForFunction(() => document.querySelector("[data-save]")?.getAttribute("data-save") === "saved", undefined, { timeout: 30000 });
const listed = page => page.locator("#sb-check-panel [data-check]").evaluateAll(items => items.map(item => item.getAttribute("data-check")));

/** The field the focus is in: its data-field, and whether it sits in the editor's side panel. */
const focusedField = page => page.evaluate(() => {
  const node = document.activeElement;
  const field = node?.closest("[data-field]");
  return { field: field?.getAttribute("data-field") ?? null, inSide: Boolean(node?.closest(".sb-side")) };
});

/** Activates a Check item by keyboard: the focus is put on its button and Enter pressed. */
async function goToItem(page, kind) {
  await page.locator(`#sb-check-panel [data-check="${kind}"] button`).focus();
  await page.keyboard.press("Enter");
  const want = expected.find(item => item.kind === kind).target.field;
  await page.waitForFunction(field => document.activeElement?.closest("[data-field]")?.getAttribute("data-field") === field, want, { timeout: 10000 }).catch(() => undefined);
  same(await focusedField(page), { field: want, inSide: true }, `Check: "${kind}" moves the focus to its field (${want})`);
}

async function chooseByKeys(page, value) {
  for (const key of ["ArrowDown", "ArrowUp"]) {
    for (let i = 0; i < 20; i++) {
      if (await page.evaluate(() => document.activeElement?.value) === value) return;
      await page.keyboard.press(key);
      await page.waitForTimeout(60);
    }
  }
  throw new Error(`The option ${value} was not found`);
}

const sideways = frame => frame.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const kept = page => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter(key => key.startsWith("slides")).map(key => [key, localStorage.getItem(key)])));

// ---------------------------------------------------------------------------------------------------------------

try {
  const db = await database();
  cleanups.push(() => db.stop());
  log(`throwaway PostgreSQL ${db.version}`);
  const bucket = await standInBucket();
  cleanups.push(() => bucket.stop());
  const app = await startApp({ unit: "dsd", password: PASSWORD, databaseUrl: db.url, bucketUrl: bucket.url });
  let appStopped = false;
  cleanups.push(() => appStopped ? undefined : app.stop());
  const base = app.base;
  log(`next dev for One DSD at ${base}`);
  browser = await chromium.launch();
  cleanups.push(() => browser.close());

  const { context, page } = await signedIn(base);
  const problems = await watch(page);
  const made = await page.evaluate(async file => {
    const response = await fetch("/manage/slide-builder/api/courses", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ start: "file", file }) });
    return { status: response.status, body: await response.json() };
  }, { format: "slide-course", version: 1, course });
  same(made.status, 201, "the course with one of each problem is kept");
  const id = made.body.course.id;
  const api = `/manage/slide-builder/api/courses/${id}`;

  // --- Check --------------------------------------------------------------------------------------------------
  await page.goto(`${base}/manage/slide-builder/${id}`);
  await page.locator("[data-check-open]").waitFor();
  await page.waitForTimeout(500);
  await tabTo(page, "[data-check-open]");
  await page.keyboard.press("Enter");
  await page.locator("#sb-check-panel ul [data-check]").first().waitFor({ timeout: 60000 });
  same(await page.evaluate(() => document.activeElement?.tagName), "H2", "Check: opening the panel moves the focus to its heading");
  const kinds = await listed(page);
  same([...kinds].sort(), expected.map(item => item.kind).sort(), "Check: the course with one of each problem lists each one exactly once, words past their box measured in the browser");
  same(new Set(kinds).size, CHECK_KINDS.length, "Check: every kind of item is listed");
  same(kinds.slice(0, 3).sort(), ["captions", "picture-description", "transcript"], "Check: the items that stop publishing come first");
  ok((await page.locator("[data-check-summary]").innerText()).length > 0, "Check: the summary says how many items there are");
  await noViolations(page, "editor with the Check panel open");
  if (shots) await page.screenshot({ path: join(shots, "check-panel.png") });

  // The first item is reached with Tab from the panel's heading.
  await tabTo(page, "#sb-check-panel [data-check] button");
  same(await page.evaluate(() => document.activeElement?.closest("[data-check]")?.getAttribute("data-check")), kinds[0], "Check: Tab reaches the first item");
  for (const kind of kinds) await goToItem(page, kind);
  await heard(page, WORDS.check.went(expected.find(item => item.kind === kinds.at(-1)).where), "Check: going to an item is announced");

  // --- Publish is blocked while stops remain -----------------------------------------------------------------
  await page.locator("[data-publish-open]").focus();
  await page.keyboard.press("Enter");
  await page.locator("dialog[open] [data-publish]").waitFor();
  await page.waitForFunction(() => document.querySelector("dialog[open] [data-publish]")?.getAttribute("aria-disabled") === "true");
  same(await page.locator("dialog[open] [data-publish]").getAttribute("aria-disabled"), "true", "Publish: the button does not work while items stop publishing");
  same(await page.locator("dialog[open] [data-check]").evaluateAll(items => items.slice(0, 3).map(item => item.getAttribute("data-check")).sort()), ["captions", "picture-description", "transcript"], "Publish: the dialog lists the items that stop publishing first");
  ok(await page.locator("dialog[open] [data-size-warning]").isVisible(), "Publish: a package over 100 MB is pointed out");
  await noViolations(page, "Publish dialog");
  if (shots) await page.screenshot({ path: join(shots, "publish-blocked.png") });
  await page.locator("dialog[open] [data-publish]").focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(500);
  same(await page.locator("dialog[open] [data-version]").count(), 0, "Publish: pressing the button while items stop publishing publishes nothing");
  const refused = await page.evaluate(async address => {
    const draft = await (await fetch(address)).json();
    const response = await fetch(`${address}/versions`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ revision: draft.revision }) });
    return { status: response.status, body: await response.json() };
  }, api);
  same(refused.status, 422, "Publish: the server refuses a course with items that stop publishing");
  same([...refused.body.stops].sort(), expected.filter(item => item.stops).map(item => item.key).sort(), "Publish: the server names the items that stop publishing");
  await page.keyboard.press("Escape");
  await page.locator("dialog[open]").waitFor({ state: "detached" }).catch(() => undefined);

  // --- Fix the stops by keyboard, through their items --------------------------------------------------------
  await goToItem(page, "picture-description");
  await page.keyboard.type("Chairs set in a circle in a bright meeting room.");
  await goToItem(page, "transcript");
  await page.keyboard.type("A short video about the parts of a meeting. Each part of a meeting has a purpose.");
  await page.keyboard.press("Tab");
  await goToItem(page, "captions");
  await chooseByKeys(page, "mcaption03");
  await page.keyboard.press("Tab");
  await saved(page);
  await page.waitForFunction(() => !document.querySelector('#sb-check-panel [data-check="captions"], #sb-check-panel [data-check="transcript"], #sb-check-panel [data-check="picture-description"]'));
  same((await listed(page)).filter(kind => ["captions", "transcript", "picture-description"].includes(kind)), [], "Check: the fixed items leave the list");

  // --- Publish version 1 ---------------------------------------------------------------------------------------
  await page.locator("[data-publish-open]").focus();
  await page.keyboard.press("Enter");
  await page.locator("dialog[open] [data-publish]").waitFor();
  await page.waitForFunction(() => !document.querySelector("dialog[open] [data-publish]")?.hasAttribute("aria-disabled"), undefined, { timeout: 60000 });
  await tabTo(page, "dialog[open] [data-publish]");
  await page.keyboard.press("Enter");
  await page.locator('dialog[open] [data-version="1"]').waitFor({ timeout: 60000 });
  ok((await page.locator("dialog[open] [data-publish-status]").innerText()).includes("1"), "Publish: the status says version 1 is published");
  await heard(page, (await page.locator("dialog[open] [data-publish-status]").innerText()).trim(), "Publish: publishing is announced");
  await noViolations(page, "Publish dialog after publishing");
  if (shots) await page.screenshot({ path: join(shots, "publish-done.png") });

  // --- Downloads ----------------------------------------------------------------------------------------------
  await tabTo(page, 'dialog[open] [data-version="1"] [data-download="web"]');
  const [download] = await Promise.all([page.waitForEvent("download"), page.keyboard.press("Enter")]);
  same(download.suggestedFilename(), `${course.slug}-web.zip`, "Download: the web copy keeps the course's short name");
  const first = readFileSync(await download.path());
  const again = await context.request.get(`${base}${api}/versions/1/web.zip`);
  same(again.status(), 200, "Download: the web copy downloads again");
  same(hash(await again.body()), hash(first), "Download: the same version gives the same web copy, byte for byte");
  const scorm = [await context.request.get(`${base}${api}/versions/1/scorm12.zip`), await context.request.get(`${base}${api}/versions/1/scorm12.zip`)];
  same(scorm.map(response => response.status()), [200, 200], "Download: the TrainLink file downloads");
  same(hash(await scorm[1].body()), hash(await scorm[0].body()), "Download: the same version gives the same TrainLink file, byte for byte");
  same(scorm[0].headers()["content-disposition"], `attachment; filename="${course.slug}-scorm12.zip"`, "Download: the TrainLink file is offered as a file");
  ok((await scorm[0].body()).includes(Buffer.from("imsmanifest.xml")), "Download: the TrainLink file holds imsmanifest.xml");
  const stranger = await browser.newContext();
  for (const path of [`${api}/versions/1/web.zip`, `${api}/versions/1/scorm12.zip`, `${api}/versions`, `${api}/preview`]) {
    same((await stranger.request.get(`${base}${path}`, { maxRedirects: 0 })).status(), 401, `Signed out: ${path} answers 401`);
  }

  // --- Show in One DSD ------------------------------------------------------------------------------------------
  const learn = `${base}/learn/course/${course.slug}`;
  same((await stranger.request.get(learn)).status(), 404, "One DSD: nothing is shown before the owner shows a version");
  await tabTo(page, 'dialog[open] [data-show="1"]');
  await page.keyboard.press("Enter");
  await page.locator("dialog[open] [data-shown-link]").waitFor();
  same(await page.locator("dialog[open] [data-shown-link]").getAttribute("href"), `/learn/course/${course.slug}`, "One DSD: the dialog gives the page's address");
  await page.waitForFunction(() => document.activeElement?.hasAttribute("data-stop-showing"));
  ok(true, "One DSD: after Show, focus is on Stop showing (the Show button went away)");

  // --- A shown course's short name is its own ----------------------------------------------------------------------
  const names = await page.evaluate(async ({ slug, address }) => {
    const send = async (url, method, body) => { const response = await fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); return { status: response.status, body: await response.json().catch(() => ({})) }; };
    const other = await send("/manage/slide-builder/api/courses", "POST", { start: "new", title: "Another course" });
    const otherAddress = `/manage/slide-builder/api/courses/${other.body.course.id}`;
    const draft = await (await fetch(otherAddress)).json();
    const file = JSON.parse(draft.file);
    const taking = await send(otherAddress, "PUT", { file: { ...file, course: { ...file.course, slug } }, revision: draft.revision });
    // The shown course gets a new short name in its draft; the address of its shown version stays its own.
    const own = await (await fetch(address)).json();
    const ownFile = JSON.parse(own.file);
    const renamed = await send(address, "PUT", { file: { ...ownFile, course: { ...ownFile.course, slug: `${slug}-renamed` } }, revision: own.revision });
    const again = await send(otherAddress, "PUT", { file: { ...file, course: { ...file.course, slug } }, revision: draft.revision });
    const copy = await send("/manage/slide-builder/api/courses", "POST", { start: "file", file: { ...JSON.parse(own.file) } });
    const back = await send(address, "PUT", { file: ownFile, revision: renamed.body.revision });
    await fetch(otherAddress, { method: "DELETE" });
    await fetch(`/manage/slide-builder/api/courses/${copy.body.course?.id}`, { method: "DELETE" });
    return { taking, renamed: renamed.status, again, copy: copy.body.course?.slug, back: back.status };
  }, { slug: course.slug, address: api });
  same([names.taking.status, names.taking.body.problems?.[0]], [422, WORDS.editor.slugTaken], "Short name: another course cannot take the short name of a shown course");
  same(names.renamed, 200, "Short name: the shown course itself can change the short name in its draft");
  same(names.again.status, 422, "Short name: while its shown version keeps the old address, no other course takes it");
  ok(names.copy && names.copy !== course.slug, "Short name: a course started from a copy gets a short name of its own");
  same(names.back, 200, "Short name: the shown course takes its short name back");
  const crossSite = await context.request.put(`${base}${api}`, { headers: { origin: "https://elsewhere.example", "content-type": "application/json" }, data: { file: "{}", revision: 1 } });
  same([crossSite.status(), await crossSite.text()], [403, ""], "Owner requests: a change sent from another site is refused with no body");
  const shown = await stranger.request.get(learn);
  same(shown.status(), 200, "One DSD: the shown version opens without sign-in");
  ok(/script-src 'self' 'sha256-/.test(shown.headers()["content-security-policy"] ?? ""), "One DSD: the page has its own content security policy");
  ok(/noindex/.test(shown.headers()["x-robots-tag"] ?? "") && /nofollow/.test(shown.headers()["x-robots-tag"] ?? ""), "One DSD: the page is kept out of search engines");
  const learner = await stranger.newPage();
  const learnerProblems = [];
  learner.on("pageerror", error => learnerProblems.push(error.message));
  learner.on("console", message => { if (message.type() === "error") learnerProblems.push(message.text()); });
  await learner.goto(learn);
  await noViolations(learner, "One DSD course: start page");
  await learner.getByRole("button", { name: "Begin without sound", exact: true }).click();
  await learner.locator('.stage[data-slide="slideone01"]').waitFor();
  await noViolations(learner, "One DSD course: slide 1");
  for (const step of ["slidetwo01", "slidepics01"]) {
    if (step === "slidepics01") await noViolations(learner, "One DSD course: slide 2");
    await learner.locator("#next").click();
    await learner.locator(`.stage[data-slide="${step}"]`).waitFor();
  }
  await learner.waitForFunction(() => [...document.querySelectorAll(".stage img")].every(img => img.complete && img.naturalWidth > 0), undefined, { timeout: 15000 });
  ok(await learner.locator(".stage img").count() > 0, "One DSD: the course's pictures load through its media address");
  const media = await stranger.request.get(`${learn}/media/mnoalt0001.webp`, { maxRedirects: 0 });
  same([media.status(), media.headers().location], [302, "/images/welcome/opening-dsd.webp"], "One DSD: a site file is served by a redirect to the site's copy");
  // Slide 3 keeps the example's words that are too faint on navy, an item the Check gives as advice: axe agrees.
  await learner.evaluate(code => { if (!window.axe) (0, eval)(code); }, axe);
  const found = await learner.evaluate(() => window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] } }));
  same(found.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(" ")).join(", ")}`), ['color-contrast: div[data-object="wordsnavy1"] > p'], "One DSD course: on slide 3 axe finds only the contrast the Check pointed out");
  same(learnerProblems, [], "One DSD: no errors and nothing the content security policy refused");

  // A learner's saved place, kept by the shown page, for the preview to leave alone.
  const owned = await context.newPage();
  await owned.goto(learn);
  await owned.getByRole("button", { name: "Begin without sound", exact: true }).click();
  await owned.locator("#next").click();
  await owned.locator('.stage[data-slide="slidetwo01"]').waitFor();
  await owned.waitForTimeout(300);
  const before = await kept(owned);
  ok(Object.keys(before).includes(`slides:${course.id}`), "One DSD: the page keeps the learner's place");
  await owned.close();

  // --- Preview ----------------------------------------------------------------------------------------------------
  await page.keyboard.press("Escape");
  await page.locator("dialog[open]").waitFor({ state: "detached" }).catch(() => undefined);
  await page.locator('#sb-check-panel [data-check="slide-title"] button').focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);
  await tabTo(page, "[data-preview-link]", { back: true });
  await page.keyboard.press("Enter");
  await page.waitForURL(url => url.pathname.endsWith("/preview"));
  same(new URL(page.url()).searchParams.get("slide"), "slidetitle1", "Preview: opens from the editor at the slide being edited");
  const frame = () => page.frameLocator("[data-preview-frame]");
  const frameHandle = async () => (await page.locator("[data-preview-frame]").elementHandle()).contentFrame();
  await frame().locator('.stage[data-slide="slidetitle1"], [data-slide="slidetitle1"]').first().waitFor();
  ok(true, "Preview: the player opens at the chosen slide");
  await noViolations(page, "preview page");
  for (const [size, width, height] of [["wide", 1280, 800], ["tablet", 820, 1180], ["phone", 390, 844], ["zoomed", 640, 400], ["narrow", 320, 256]]) {
    await page.locator(`[data-size="${size}"]`).focus();
    await page.keyboard.press("Space");
    await page.waitForFunction(([w, h]) => { const f = document.querySelector("[data-preview-frame]"); return f && f.offsetWidth === w && f.offsetHeight === h; }, [width, height]);
    same(await page.locator("[data-preview-frame]").evaluate(node => [node.offsetWidth, node.offsetHeight]), [width, height], `Preview: the ${size} size is ${width} by ${height}`);
    await frame().locator('[data-slide="slidetitle1"]').first().waitFor();
    ok(true, `Preview at ${width}: the player opens at the chosen slide`);
  }
  await page.locator('[data-view="reading"]').focus();
  await page.keyboard.press("Space");
  for (const [size, width] of [["narrow", 320], ["phone", 390], ["zoomed", 640]]) {
    await page.locator(`[data-size="${size}"]`).focus();
    await page.keyboard.press("Space");
    await page.waitForFunction(w => document.querySelector("[data-preview-frame]")?.offsetWidth === w, width);
    await frame().locator('[data-slide="slidetitle1"]').first().waitFor();
    await page.waitForTimeout(300);
    const inner = await frameHandle();
    ok(await inner.evaluate(() => Boolean(document.querySelector(".stage.is-reading"))), `Preview at ${width}: reading view is on`);
    same(await sideways(inner), 0, `Preview at ${width}: reading view does not scroll sideways`);
    await noViolations(page, `preview, reading view at ${width}`, inner);
  }
  // Walk on in the preview, then look at what the browser keeps.
  await page.locator('[data-size="wide"]').focus();
  await page.keyboard.press("Space");
  await page.locator("[data-start]").focus();
  await chooseByKeys(page, "slidestart1");
  await frame().locator('[data-slide="slidestart1"]').first().waitFor();
  ok(true, "Preview: choosing a slide opens the player there");
  await frame().locator("#next").focus();
  await page.keyboard.press("Enter");
  await frame().locator('[data-slide="slidetoadd1"]').first().waitFor();
  await page.waitForTimeout(300);
  same(await kept(page), before, "Preview: the learner's saved place and settings are unchanged");
  if (shots) await page.screenshot({ path: join(shots, "preview.png") });

  // --- Stop showing -------------------------------------------------------------------------------------------
  await page.goto(`${base}/manage/slide-builder/${id}`);
  await page.locator("[data-publish-open]").waitFor();
  await page.waitForTimeout(500);
  await page.locator("[data-publish-open]").focus();
  await page.keyboard.press("Enter");
  await page.locator("dialog[open] [data-stop-showing]").waitFor();
  await tabTo(page, "dialog[open] [data-stop-showing]");
  await page.keyboard.press("Enter");
  await page.locator('dialog[open] [data-show="1"]').waitFor();
  await page.waitForFunction(() => document.activeElement?.getAttribute("data-show") === "1");
  ok(true, "One DSD: after Stop showing, focus is on Show version 1");
  same((await stranger.request.get(learn)).status(), 404, "One DSD: the page answers 404 once the owner stops showing it");
  same((await stranger.request.get(`${learn}/media/mnoalt0001.webp`, { maxRedirects: 0 })).status(), 404, "One DSD: its media answer 404 too");
  // Show it again for the One DHS checks.
  await page.keyboard.press("Enter");
  await page.locator("dialog[open] [data-shown-link]").waitFor();

  same(await page.evaluate(() => window.__pointer), 0, "Keyboard: the editor, Check and Publish were used without a pointer");
  same(problems, [], "Editor: no errors");
  await stranger.close();
  await context.close();

  // --- One DHS ------------------------------------------------------------------------------------------------
  if (!process.env.SKIP_DHS) {
    await app.stop();
    appStopped = true;
    const dhs = await startApp({ unit: "dhs", password: PASSWORD, databaseUrl: db.url, bucketUrl: bucket.url });
    cleanups.push(() => dhs.stop());
    log(`next dev for One DHS at ${dhs.base}`);
    const visitor = await browser.newContext();
    for (const path of [`/learn/course/${course.slug}`, `/learn/course/${course.slug}/media/mnoalt0001.webp`, `/manage/slide-builder/${id}/preview`, `${api}/versions/1/web.zip`, `${api}/versions/1/scorm12.zip`, `${api}/preview`]) {
      same((await visitor.request.get(`${dhs.base}${path}`, { maxRedirects: 0 })).status(), 404, `One DHS: ${path} answers 404`);
    }
    await visitor.close();
  }

  console.log(`Preview, Check and Publish: ${checks} checks passed.`);
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await cleanUp();
}
