/**
 * Uses the Slide builder in a browser as its owner does: once by keyboard alone and once by mouse, then the saving,
 * file, upload and import paths, the guards, and axe at two widths. Every check names what it looks for; the first one
 * that fails stops the run.
 *
 * Usage: node scripts/slides/check-builder.mjs
 *
 * By default it starts everything it needs and removes it afterwards: a throwaway PostgreSQL 16 database with the
 * migrations applied (scripts/slides/throwaway-postgres.mjs), a stand-in media bucket in memory, and `next dev` for One
 * DSD on a free port. To check a server that is already running instead, give BASE=http://host:port and PASSWORD (the
 * owner password); uploads are then checked only if that server has a bucket.
 *
 * The keyboard walk saves a course whose file must equal tests/fixtures/slides/builder-walk.expected.json once its
 * random ids are numbered in order. UPDATE=1 writes that file instead of comparing.
 *
 * Playwright and axe-core are not part of the application. Give their places when they are not found:
 *   PLAYWRIGHT=/path/to/node_modules/playwright AXE=/path/to/axe.min.js SHOTS=/folder/for/pictures
 */
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { throwawayPostgres } from "./throwaway-postgres.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT || "playwright");
const axe = readFileSync(process.env.AXE || require.resolve("axe-core/axe.min.js"), "utf8");
const shots = process.env.SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const expectedPath = join(root, "tests/fixtures/slides/builder-walk.expected.json");
const work = mkdtempSync(join(tmpdir(), "slide-builder-check-"));

let checks = 0;
const ok = (value, message) => { checks++; assert.ok(value, message); };
const same = (value, expected, message) => { checks++; assert.deepEqual(value, expected, message); };
const log = text => console.log(`  ${text}`);

// ---------------------------------------------------------------------------------------------------------------
// What the check needs: a database, a bucket and the application.

const cleanups = [];
async function cleanUp() { for (const step of cleanups.reverse()) { try { await step(); } catch { /* keep going */ } } }
process.on("SIGINT", () => { void cleanUp().then(() => process.exit(130)); });

/** A stand-in for the media bucket: PUT, HEAD and GET by path, kept in memory. Signatures are not checked. */
async function standInBucket() {
  const stored = new Map();
  const server = createServer((request, response) => {
    const key = decodeURIComponent(new URL(request.url, "http://x").pathname);
    if (request.method === "PUT") {
      const parts = [];
      request.on("data", part => parts.push(part));
      request.on("end", () => { stored.set(key, { body: Buffer.concat(parts), type: request.headers["content-type"] ?? "application/octet-stream" }); response.writeHead(200).end(); });
      return;
    }
    const entry = stored.get(key);
    if (!entry) return response.writeHead(404).end();
    response.writeHead(200, { "Content-Type": entry.type, "Content-Length": entry.body.length });
    response.end(request.method === "HEAD" ? undefined : entry.body);
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  cleanups.push(() => new Promise(resolve => server.close(resolve)));
  return { url: `http://127.0.0.1:${server.address().port}`, stored };
}

async function freePort() {
  const server = createServer();
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  await new Promise(resolve => server.close(resolve));
  return port;
}

async function waitFor(url, seconds = 180) {
  const until = Date.now() + seconds * 1000;
  while (Date.now() < until) {
    try { const response = await fetch(url, { redirect: "manual" }); if (response.status < 500) return; } catch { /* not yet */ }
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  throw new Error(`${url} did not answer within ${seconds} seconds.`);
}

try {
let base = process.env.BASE?.replace(/\/$/, "");
let password = process.env.PASSWORD;
let bucket = null;
if (!base) {
  const database = await throwawayPostgres();
  cleanups.push(() => database.stop());
  log(`throwaway PostgreSQL ${database.version}`);
  const migrated = spawnSync(process.execPath, ["scripts/db/migrate.ts"], { cwd: root, env: { ...process.env, DATABASE_URL: database.url }, encoding: "utf8" });
  if (migrated.status !== 0) throw new Error(`The migrations did not apply:\n${migrated.stderr}`);
  bucket = await standInBucket();
  spawnSync(process.execPath, ["scripts/browser/build.mjs"], { cwd: root, stdio: "ignore" });
  password = "check-builder-password";
  const port = await freePort();
  const distDir = existsSync(join(root, ".next")) ? null : join(root, ".next");
  // next dev rewrites next-env.d.ts to point at its own types; put the committed text back afterwards.
  const envTypes = join(root, "next-env.d.ts");
  const envText = readFileSync(envTypes, "utf8");
  cleanups.push(() => { if (readFileSync(envTypes, "utf8") !== envText) writeFileSync(envTypes, envText); });
  const app = spawn(process.execPath, [join(root, "node_modules/next/dist/bin/next"), "dev", "--port", String(port), "--hostname", "127.0.0.1"], {
    cwd: root, stdio: ["ignore", "pipe", "pipe"], detached: true,
    env: {
      ...process.env, PAC_UNIT: "dsd", NODE_ENV: "development", NEXT_TELEMETRY_DISABLED: "1",
      OWNER_PASSWORD: password, SESSION_SECRET: "check-builder-session-secret-0123456789",
      DATABASE_URL: database.url,
      MEDIA_BUCKET_ENDPOINT: bucket.url, MEDIA_BUCKET_NAME: "media", MEDIA_BUCKET_ACCESS_KEY_ID: "check", MEDIA_BUCKET_SECRET_ACCESS_KEY: "check-secret", MEDIA_BUCKET_URL_STYLE: "path",
    },
  });
  let output = "";
  app.stdout.on("data", part => { output += part; });
  app.stderr.on("data", part => { output += part; });
  cleanups.push(async () => {
    try { process.kill(-app.pid, "SIGTERM"); } catch { /* gone */ }
    await new Promise(resolve => setTimeout(resolve, 1500));
    try { process.kill(-app.pid, "SIGKILL"); } catch { /* gone */ }
    if (distDir) rmSync(distDir, { recursive: true, force: true });
  });
  base = `http://127.0.0.1:${port}`;
  try { await waitFor(`${base}/manage/login`); } catch (error) { console.error(output.slice(-4000)); throw error; }
  log(`next dev for One DSD at ${base}`);
}
assert.ok(password, "Give PASSWORD, the owner password of the server at BASE.");
cleanups.push(() => rmSync(work, { recursive: true, force: true }));

const browser = await chromium.launch();
cleanups.push(() => browser.close());

// ---------------------------------------------------------------------------------------------------------------
// Helpers

/** A signed-in browser context. Sign-in uses the owner sign-in form, by keyboard. */
async function signedIn(viewport = { width: 1440, height: 1000 }) {
  const context = await browser.newContext({ viewport, acceptDownloads: true, reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto(`${base}/manage/login`);
  await page.getByLabel("Name").fill("Course owner");
  await page.getByLabel("Password").fill(password);
  await page.getByLabel("Password").press("Enter");
  await page.waitForURL(url => !url.pathname.startsWith("/manage/login"), { timeout: 60000 });
  return { context, page };
}

/** Watches a page for errors and for any pointer event (the keyboard walk must have none). */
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

/** Presses Tab (or Shift+Tab) until the focused element matches `selector`. */
async function tabTo(page, selector, { back = false, most = 400, text } = {}) {
  for (let i = 0; i < most; i++) {
    if (await page.evaluate(([want, words]) => (document.activeElement?.matches(want) ?? false) && (words === undefined || document.activeElement.textContent.trim() === words), [selector, text])) return;
    await page.keyboard.press(back ? "Shift+Tab" : "Tab");
  }
  throw new Error(`Tab never reached ${selector}${text ? ` (${text})` : ""}`);
}

/** Opens a tab of the slide details by keyboard: Tab to the selected tab, then arrow keys to the one wanted. */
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

/** Chooses an option of a select by keyboard alone: Tab to it, then arrow keys until the option wanted is chosen. */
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
  return page.evaluate(async courseId => {
    const response = await fetch(`/manage/slide-builder/api/courses/${courseId}`);
    return response.json();
  }, id);
}

/** The course file with its random ids numbered in the order they first appear, so two walks can be compared. */
function numbered(text) {
  const names = new Map();
  const name = id => { if (!names.has(id)) names.set(id, `id${names.size + 1}`); return names.get(id); };
  const ID = /^[a-z][a-z0-9]{7,15}$/;
  const KEYS = new Set(["id", "panel", "object", "slide", "media", "look", "captions", "poster", "readingOrder"]);
  const walk = (value, key) => {
    if (Array.isArray(value)) return value.map(entry => walk(entry, key === "readingOrder" ? key : undefined));
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([field, entry]) => [field, walk(entry, field)]));
    return typeof value === "string" && KEYS.has(key) && ID.test(value) ? name(value) : value;
  };
  return walk(JSON.parse(text));
}

async function runAxe(page, where) {
  await page.addScriptTag({ content: axe });
  const result = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] })).violations.map(v => `${v.id}: ${v.nodes.slice(0, 3).map(n => n.target.join(" ")).join(" | ")}`));
  same(result, [], `axe finds nothing on ${where}`);
}

async function shot(page, name) { if (shots) await page.screenshot({ path: join(shots, `${name}.png`), fullPage: true }); }

// ---------------------------------------------------------------------------------------------------------------
// 1. The guards: signed out, pages go to the sign-in; handlers answer 401 with nothing.

console.log("Guards");
{
  for (const path of ["/manage/slide-builder", "/manage/slide-builder/abcdefgh1"]) {
    const response = await fetch(`${base}${path}`, { redirect: "manual" });
    ok([303, 307, 308].includes(response.status) && (response.headers.get("location") ?? "").includes("/manage/login"), `${path} sends a visitor who is not signed in to /manage/login (got ${response.status})`);
  }
  for (const [method, path] of [["GET", "/manage/slide-builder/api/courses"], ["POST", "/manage/slide-builder/api/courses"], ["GET", "/manage/slide-builder/api/courses/abcdefgh1"],
    ["PUT", "/manage/slide-builder/api/courses/abcdefgh1"], ["DELETE", "/manage/slide-builder/api/courses/abcdefgh1"], ["POST", "/manage/slide-builder/api/courses/abcdefgh1/restore"],
    ["GET", "/manage/slide-builder/api/media"], ["POST", "/manage/slide-builder/api/media"], ["GET", `/manage/slide-builder/api/media/${"a".repeat(64)}.png`], ["GET", "/manage/slide-builder/api/canvas"]]) {
    const response = await fetch(`${base}${path}`, { method, redirect: "manual", body: method === "GET" ? undefined : "{}", headers: method === "GET" ? {} : { "content-type": "application/json" } });
    const body = await response.text();
    ok(response.status === 401 && body === "", `${method} ${path} answers 401 with no data when not signed in (got ${response.status}, ${body.length} bytes)`);
  }
  // No menu, card, site map or search links to the Slide builder.
  const pages = ["/", "/site-map", "/learn", "/search?q=slide+builder", "/manage/login"];
  for (const path of pages) {
    const response = await fetch(`${base}${path}`);
    const html = await response.text();
    ok(!html.includes("/manage/slide-builder"), `${path} has no link to the Slide builder`);
  }
  log("signed out: redirects and 401s; no links found");
}

// ---------------------------------------------------------------------------------------------------------------
// 2. The keyboard walk.

console.log("Keyboard walk");
let walkCourseId;
{
  const { context, page } = await signedIn();
  const problems = await watch(page);
  await page.goto(`${base}/manage/slide-builder`);
  await page.waitForSelector("h1");
  await page.evaluate(() => { window.__pointer = 0; });
  await page.keyboard.press("Tab");
  await tabTo(page, "input[name=title]");
  await typeInto(page, "Keyboard walk");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/manage\/slide-builder\/[a-z][a-z0-9]{7,15}$/, { timeout: 60000 });
  walkCourseId = page.url().split("/").pop();
  await page.waitForSelector("[role=application]");
  await page.waitForFunction(() => document.querySelector("iframe")?.contentDocument?.querySelector(".stage"), undefined, { timeout: 60000 });
  log(`created course ${walkCourseId}`);
  await page.evaluate(() => { window.__pointer = 0; });
  const steps = [];

  // Add a Title and text slide.
  await tabTo(page, "#sb-map-heading ~ .sb-map-add select, .sb-map-add select");
  same(await page.evaluate(() => document.activeElement.value), "title-and-text", "the new slide's design starts at Title and text");
  await tabTo(page, ".sb-map-add .sb-button.is-primary");
  await page.keyboard.press("Enter");
  await heard(page, "Added slide “New slide” (Title and text)", "adding a slide is announced");
  steps.push("Added slide “New slide” (Title and text)");

  // A picture: chosen from the files the application serves, described, then placed on the slide.
  await openTab(page, "Course media");
  await tabTo(page, "input[type=search]");
  await page.keyboard.type("opening-dsd.webp");
  await page.waitForFunction(() => [...document.querySelectorAll(".sb-site-file")].some(node => node.textContent === "/images/welcome/opening-dsd.webp"), undefined, { timeout: 20000 });
  await tabTo(page, ".sb-site-files button");
  await page.keyboard.press("Enter");
  await heard(page, "Added opening-dsd.webp to the course media", "adding a picture to the course media is announced");
  steps.push("Added opening-dsd.webp to the course media");
  await tabTo(page, ".sb-media textarea", { back: true });
  await page.keyboard.type("The DHS logo above a navy band.");
  steps.push("opening-dsd.webp changed");
  await openTab(page, "Objects");
  await tabTo(page, ".sb-add select");
  await page.keyboard.press("p");
  same(await page.evaluate(() => document.activeElement.value), "picture", "typing P in the kind list chooses Picture");
  await tabTo(page, ".sb-add .sb-button.is-primary");
  await page.keyboard.press("Enter");
  await heard(page, "Added Picture 1", "adding the picture is announced");
  steps.push("Added Picture 1");

  // On the canvas: nudge, nudge by 10, resize.
  await tabTo(page, "[role=application]", { back: true });
  await page.keyboard.press("ArrowRight");
  await heard(page, /^Picture 1 moved to \d+, \d+$/, "a nudge is announced with the new position");
  const first = (await live(page).textContent()).match(/(\d+), (\d+)/).slice(1).map(Number);
  steps.push(await live(page).textContent());
  await page.keyboard.press("Shift+ArrowDown");
  await heard(page, `Picture 1 moved to ${first[0]}, ${first[1] + 10}`, "Shift+arrow moves by 10");
  steps.push(await live(page).textContent());
  await page.keyboard.press("Alt+ArrowRight");
  await heard(page, /^Picture 1 resized to \d+ by \d+$/, "Alt+arrow resizes and is announced");
  steps.push(await live(page).textContent());

  // Enter opens the first field; the numbers set the box.
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.activeElement?.closest("#sb-panel-properties"), undefined, { timeout: 10000 });
  ok(await page.evaluate(() => document.activeElement.closest("#sb-panel-properties") !== null), "Enter on the canvas opens the first field of Properties");
  for (const [label, value, announced] of [["X", "128", null], ["Y", "96", "Picture 1 moved to 128, 96"], ["Width", "400", null], ["Height", "240", "Picture 1 resized to 400 by 240"]]) {
    const field = page.locator(".sb-position .sb-number").filter({ has: page.locator(`label:text-is("${label}")`) }).locator("input");
    const id = await field.getAttribute("id");
    await tabTo(page, `[id="${id}"]`);
    await typeInto(page, value);
    await page.keyboard.press("Enter");
    if (announced) await heard(page, announced, `setting ${label} in its field is announced`);
    steps.push(await live(page).textContent());
  }
  // X = 1300 is refused, with the reason, and nothing changes.
  const xField = page.locator(".sb-position .sb-number").filter({ has: page.locator('label:text-is("X")') }).locator("input");
  await tabTo(page, `[id="${await xField.getAttribute("id")}"]`, { back: true });
  await typeInto(page, "1300");
  await page.keyboard.press("Enter");
  await page.waitForSelector(".sb-position .sb-problem");
  same(await page.locator(".sb-position .sb-problem").first().textContent(), "X can be from 0 to 880 so the object stays on the slide. Nothing was changed.", "X = 1300 is refused in plain words");
  same(await xField.inputValue(), "128", "after the refusal the field shows the position the picture still has");
  await heard(page, "X can be from 0 to 880", "the refusal is announced");

  // Send it back, from the Objects list.
  await openTab(page, "Objects");
  await tabTo(page, 'button[aria-label="Send back: Picture 1"]');
  await page.keyboard.press("Enter");
  await heard(page, "Picture 1 sent back", "sending back is announced");
  steps.push("Picture 1 sent back");

  // A panel, opened by a new button.
  await openTab(page, "Panels");
  await tabTo(page, "#sb-panel-panels .sb-row .sb-button.is-primary");
  await page.keyboard.press("Enter");
  await heard(page, "Added Panel 1", "adding a panel is announced");
  steps.push("Added Panel 1");
  const openedBy = page.locator(".sb-field").filter({ has: page.locator('label:text-is("Opened by")') }).locator("select");
  await tabTo(page, `[id="${await openedBy.getAttribute("id")}"]`, { back: true });
  await page.keyboard.press("a");
  await heard(page, "Panel 1 is opened by Button 1", "choosing A new button makes one and says so");
  steps.push("Panel 1 is opened by Button 1");

  // Reading order: move the button up one.
  await openTab(page, "Reading order");
  await tabTo(page, 'button[aria-label="Move up: Button 1"]');
  await page.keyboard.press("Enter");
  await heard(page, /Button 1 is now number \d+ in the reading order/, "moving in the reading order is announced");
  steps.push(await live(page).textContent());
  await shot(page, "keyboard-walk");

  // Undo every step, then redo every step.
  await saved(page);
  const finalDraft = await draftOf(page, walkCourseId);
  await tabTo(page, "[role=tab][aria-selected=true]", { back: true });
  const changes = steps.length;
  const undone = [];
  for (let i = 0; i < changes; i++) {
    await page.keyboard.press("ControlOrMeta+z");
    await page.waitForFunction(() => /^Undone: /.test(document.querySelector("[data-live]")?.textContent ?? ""), undefined, { timeout: 10000 });
    undone.push((await live(page).textContent()).replace(/^Undone: |\.$/g, ""));
    await page.waitForTimeout(80);
  }
  same(undone.length, changes, "every step can be undone");
  await page.keyboard.press("ControlOrMeta+z");
  await heard(page, "There is nothing to undo.", "after the last step, Undo says there is nothing more");
  for (let i = 0; i < changes; i++) {
    await page.keyboard.press("ControlOrMeta+Shift+z");
    await page.waitForFunction(() => /^Redone: /.test(document.querySelector("[data-live]")?.textContent ?? ""), undefined, { timeout: 10000 });
    await page.waitForTimeout(80);
  }
  await heard(page, "Redone: ", "redo is announced");
  await saved(page);
  const redone = await draftOf(page, walkCourseId);
  same(redone.file, finalDraft.file, "after undoing and redoing every step the course is the same as before");

  const file = numbered(redone.file);
  if (process.env.UPDATE) writeFileSync(expectedPath, `${JSON.stringify(file, null, 2)}\n`);
  else same(file, JSON.parse(readFileSync(expectedPath, "utf8")), "the saved course equals tests/fixtures/slides/builder-walk.expected.json");
  same(await page.evaluate(() => window.__pointer), 0, "the keyboard walk used no pointer at all");
  same(problems, [], "no errors on the page during the keyboard walk");
  log(`${changes} steps by keyboard, each undone and redone`);
  await context.close();
}

// ---------------------------------------------------------------------------------------------------------------
// 2b. By keyboard: a value, a button action with a condition and an otherwise, narration with captions, an object
// timed to a sentence and a practice question. axe on each part.

console.log("Actions, values, narration and practice by keyboard");
let actionsCourseId;
{
  const { context, page } = await signedIn();
  const problems = await watch(page);
  await page.goto(`${base}/manage/slide-builder`);
  await page.waitForSelector("h1");
  await page.evaluate(() => { window.__pointer = 0; });
  await page.keyboard.press("Tab");
  await tabTo(page, "input[name=title]");
  await typeInto(page, "Actions walk");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/manage\/slide-builder\/[a-z][a-z0-9]{7,15}$/, { timeout: 60000 });
  actionsCourseId = page.url().split("/").pop();
  await page.waitForFunction(() => document.querySelector("iframe")?.contentDocument?.querySelector(".stage"), undefined, { timeout: 60000 });
  await page.evaluate(() => { window.__pointer = 0; });

  // A yes-or-no value, from the Values tab.
  await openTab(page, "Values");
  await tabTo(page, "#sb-panel-values .sb-add .sb-button.is-primary");
  await page.keyboard.press("Enter");
  await heard(page, "Added value “Value 1”", "adding a value is announced");

  // A button.
  await openTab(page, "Objects");
  await tabTo(page, ".sb-add select");
  await page.keyboard.press("b");
  same(await page.evaluate(() => document.activeElement.value), "button", "typing B in the kind list chooses Button");
  await tabTo(page, ".sb-add .sb-button.is-primary");
  await page.keyboard.press("Enter");
  await heard(page, "Added Button 1", "adding the button is announced");

  // Its action: set the value to yes, only if the value is no; otherwise switch it.
  await openTab(page, "Properties");
  await tabTo(page, ".sb-actions > .sb-button");
  await page.keyboard.press("Enter");
  await heard(page, "Button 1: rule added", "adding a rule is announced");
  const rule = page.getByRole("group", { name: "Rule 1: When the learner selects this", exact: true });
  ok(await rule.count() === 1, "the rule is a group named “Rule 1: When the learner selects this”");
  const action = () => rule.getByRole("group", { name: /^Action 1:/ });
  await chooseByKeys(page, action().getByRole("combobox", { name: "Action", exact: true }), "Set value");
  await heard(page, "Button 1: action changed", "choosing the kind of action is announced");
  same(await action().getByRole("combobox", { name: "Value", exact: true }).inputValue() !== "", true, "the action names its value in a labelled select");
  await chooseByKeys(page, action().getByRole("combobox", { name: "To", exact: true }), "Yes");
  await chooseByKeys(page, rule.getByRole("combobox", { name: "Only if", exact: true }), "All of these are true");
  await heard(page, "Button 1: condition changed", "adding the condition is announced");
  const test = rule.getByRole("group", { name: "Test 1: “Value 1” is equal to no", exact: true });
  ok(await test.count() === 1, "the test is a group whose name says it in words");
  for (const name of ["Test", "Value", "Is", "To"]) ok(await test.getByRole("combobox", { name, exact: true }).count() === 1, `the test has a select labelled ${name}`);
  await tabTo(page, ".sb-rule .sb-button", { text: "Add an action for otherwise" });
  await page.keyboard.press("Enter");
  await heard(page, "Button 1: action added", "adding an otherwise action is announced");
  const otherwise = rule.getByRole("group", { name: /^Otherwise, action 1:/ });
  await chooseByKeys(page, otherwise.getByRole("combobox", { name: "Action", exact: true }), "Switch value");
  same(await rule.locator(".sb-in-words").textContent(),
    "In words: When the learner selects this, only if all of these are true (“Value 1” is equal to no): set “Value 1” to yes. Otherwise: switch “Value 1” between yes and no.",
    "the rule reads as one sentence");

  // A second action, moved up to run first.
  await tabTo(page, ".sb-rule .sb-button", { back: true, text: "Add an action" });
  await page.keyboard.press("Enter");
  await heard(page, "Button 1: action added", "adding a second action is announced");
  await tabTo(page, 'button[aria-label="Move up: Rule 1, action 2"]');
  await page.keyboard.press("Enter");
  await heard(page, "Button 1: action moved up", "moving an action up is announced");
  await saved(page);
  const draft = JSON.parse((await draftOf(page, actionsCourseId)).file).course;
  const button = draft.sections[0].slides[0].objects.find(object => object.kind === "button");
  const valueId = draft.values[0].id;
  same(button.when.length, 1, "the button has one rule");
  same(button.when[0].onlyIf, { all: [{ value: valueId, is: "equal", to: false }] }, "the saved condition tests the value");
  same(button.when[0].then.map(entry => entry.do)[1], "set-value", "the moved action is now second");
  same(button.when[0].otherwise, [{ do: "switch-value", value: valueId }], "the otherwise action is saved");
  await runAxe(page, "the actions editor");
  await shot(page, "actions-editor");

  // The Values tab lists where the value is used.
  await openTab(page, "Values");
  const used = await page.locator("#sb-panel-values .sb-value li").allInnerTexts();
  same([used.length, used.every(entry => entry.includes("Button 1"))], [2, true], `the Used in list names Button 1's actions and its test (${used.join(" | ")})`);
  await runAxe(page, "the Values tab with a value");
  await shot(page, "values-tab");

  // Narration: a script, captions made from it, a nudge on the first cue.
  await openTab(page, "Narration");
  await tabTo(page, "#sb-panel-narration .sb-button.is-primary");
  await page.keyboard.press("Enter");
  await heard(page, "Added narration for the slide", "adding narration is announced");
  await tabTo(page, "#sb-panel-narration textarea");
  await typeInto(page, "First we look closely. Then we listen with care. Last we act together.");
  await page.keyboard.press("Tab");
  await tabTo(page, "#sb-panel-narration .sb-button", { text: "Make captions from the script" });
  await page.keyboard.press("Enter");
  await heard(page, "Made 3 captions from the script", "making captions is announced");
  same(await page.locator("#sb-panel-narration .sb-cue").count(), 3, "a cue starts at every sentence");
  await tabTo(page, "#sb-panel-narration .sb-cue .sb-button", { text: "Start 0.1 seconds later" });
  await page.keyboard.press("Enter");
  await heard(page, "Caption 1 changed", "nudging a cue is announced");
  await runAxe(page, "the Narration tab with captions");
  await shot(page, "narration-tab");

  // The button appears at the second sentence.
  await openTab(page, "Properties");
  await chooseByKeys(page, page.getByRole("combobox", { name: "Appears at", exact: true }), "Sentence 2: Then we listen with care.");
  await heard(page, "Button 1: appears at changed", "timing an object is announced");

  // A practice question.
  await openTab(page, "Objects");
  await chooseByKeys(page, page.locator(".sb-add select"), "Practice: true or false");
  await tabTo(page, ".sb-add .sb-button.is-primary");
  await page.keyboard.press("Enter");
  await heard(page, "Added Practice question 1", "adding a practice question is announced");
  await openTab(page, "Properties");
  ok(await page.getByRole("group", { name: "Choice 1", exact: true }).count() === 1, "each choice is a group");
  await runAxe(page, "a practice question's fields");
  await shot(page, "practice-fields");
  await saved(page);
  const finished = JSON.parse((await draftOf(page, actionsCourseId)).file).course;
  const slide = finished.sections[0].slides[0];
  same(slide.narration.script, "First we look closely. Then we listen with care. Last we act together.", "the script is saved");
  same(slide.objects.find(object => object.kind === "button").cue, 2, "the button appears at sentence 2");
  const question = slide.objects.find(object => object.kind === "question").question;
  same([question.type, question.choices.map(choice => choice.text), question.shuffle ?? false], ["choose-one", ["True", "False"], false], "the true-or-false question has two choices, in order");

  same(await page.evaluate(() => window.__pointer), 0, "this walk used no pointer at all");
  same(problems, [], "no errors on the page during this walk");
  log("value, action with a condition, narration, timing and practice, by keyboard");
  await context.close();
}

// ---------------------------------------------------------------------------------------------------------------
// 3. The mouse walk: drags snap to 8 and to guides, handles resize, fields agree.

console.log("Mouse walk");
{
  const { context, page } = await signedIn();
  const problems = await watch(page);
  await page.goto(`${base}/manage/slide-builder/${walkCourseId}`);
  await page.waitForFunction(() => document.querySelector("iframe")?.contentDocument?.querySelector(".stage"), undefined, { timeout: 60000 });
  await page.locator(".sb-slide-button").nth(1).click();
  await page.getByRole("tab", { name: "Objects" }).click();
  await page.locator(".sb-add select").selectOption("shape");
  await page.locator(".sb-add .sb-button.is-primary").click();
  await heard(page, "Added Shape 1", "adding a shape by mouse is announced");
  const layer = page.locator("[role=application]");
  const rect = await layer.boundingBox();
  const unit = rect.width / 1280;
  const box = async () => {
    await page.getByRole("tab", { name: "Properties" }).click();
    const read = async label => Number(await page.locator(".sb-position .sb-number").filter({ has: page.locator(`label:text-is("${label}")`) }).locator("input").inputValue());
    return { x: await read("X"), y: await read("Y"), w: await read("Width"), h: await read("Height") };
  };
  const start = await box();
  const at = (x, y) => [rect.x + x * unit, rect.y + y * unit];
  // Drag by an amount that lands off the grid; it snaps to the grid.
  await page.mouse.move(...at(start.x + start.w / 2, start.y + start.h / 2));
  await page.mouse.down();
  await page.mouse.move(...at(start.x + start.w / 2 + 37, start.y + start.h / 2 + 21), { steps: 8 });
  await page.mouse.up();
  await heard(page, /^Shape 1 moved to \d+, \d+$/, "a drag is announced");
  const dragged = await box();
  ok(dragged.x % 8 === 0 && dragged.y % 8 === 0, `a drag snaps to the 8-unit grid (${dragged.x}, ${dragged.y})`);
  // Drag its centre near the slide's centre: a guide shows, and it lands centred.
  await page.mouse.move(...at(dragged.x + dragged.w / 2, dragged.y + dragged.h / 2));
  await page.mouse.down();
  await page.mouse.move(...at(643, 300), { steps: 10 });
  ok(await page.locator(".sb-guide-x").count() > 0, "a guide shows at the slide's centre while dragging near it");
  await page.mouse.up();
  const centred = await box();
  same(centred.x + centred.w / 2, 640, "the shape lands centred across the slide");
  // A corner handle resizes; the size snaps to the grid.
  await layer.click({ position: { x: (centred.x + 4) * unit, y: (centred.y + 4) * unit } });
  const handle = page.locator(".sb-handle-se");
  const handleBox = await handle.boundingBox();
  await page.mouse.move(handleBox.x + handleBox.width / 2, handleBox.y + handleBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(handleBox.x + handleBox.width / 2 + 45 * unit, handleBox.y + handleBox.height / 2 + 29 * unit, { steps: 8 });
  await page.mouse.up();
  await heard(page, /^Shape 1 resized to \d+ by \d+$/, "a handle drag is announced");
  const resized = await box();
  ok((resized.x + resized.w) % 8 === 0 && (resized.y + resized.h) % 8 === 0 && resized.w > centred.w, `the dragged corner snaps to the grid (${JSON.stringify(resized)})`);
  await saved(page);
  const stored = JSON.parse((await draftOf(page, walkCourseId)).file).course.sections[0].slides[1].objects.find(object => object.name === "Shape 1").box;
  same(stored, resized, "the fields show the box the course has");
  // Alt turns snapping off.
  await page.keyboard.down("Alt");
  await page.mouse.move(...at(resized.x + 10, resized.y + 10));
  await page.mouse.down();
  await page.mouse.move(...at(resized.x + 23, resized.y + 23), { steps: 4 });
  await page.mouse.up();
  await page.keyboard.up("Alt");
  const free = await box();
  ok(Math.abs(free.x - resized.x - 13) <= 1 && Math.abs(free.y - resized.y - 13) <= 1 && (free.x % 8 !== 0 || free.y % 8 !== 0), `with Alt held, a drag does not snap (${free.x - resized.x}, ${free.y - resized.y})`);
  await shot(page, "mouse-walk");
  same(problems, [], "no errors on the page during the mouse walk");
  log("drag, guide, handle and Alt checked");
  await context.close();
}

// ---------------------------------------------------------------------------------------------------------------
// 4. Saving: reload restores the server draft; an older second window is warned; download and open are exact.

console.log("Saving and files");
{
  const { context, page } = await signedIn();
  await page.goto(`${base}/manage/slide-builder/${walkCourseId}`);
  await page.waitForFunction(() => document.querySelector("iframe")?.contentDocument?.querySelector(".stage"), undefined, { timeout: 60000 });
  const before = (await draftOf(page, walkCourseId)).file;
  await page.reload();
  await page.waitForFunction(() => document.querySelector("iframe")?.contentDocument?.querySelector(".stage"), undefined, { timeout: 60000 });
  same(await page.locator(".sb-slide-button").count(), JSON.parse(before).course.sections.flatMap(section => section.slides).length, "after a reload the course map shows the saved slides");

  // Two windows; the second is older once the first saves.
  const other = await context.newPage();
  await other.goto(`${base}/manage/slide-builder/${walkCourseId}`);
  await other.waitForFunction(() => document.querySelector("iframe")?.contentDocument?.querySelector(".stage"), undefined, { timeout: 60000 });
  await page.getByRole("tab", { name: "Course", exact: true }).click();
  await page.getByLabel("Course title").fill("Keyboard walk, first window");
  await page.getByLabel("Course title").blur();
  await saved(page);
  await other.getByRole("tab", { name: "Course", exact: true }).click();
  await other.getByLabel("Course title").fill("Keyboard walk, second window");
  await other.getByLabel("Course title").blur();
  await other.waitForSelector("dialog[open] >> text=This course was saved from another window", { timeout: 20000 });
  ok(await other.getByRole("button", { name: "Open the newer copy" }).isVisible() && await other.getByRole("button", { name: "Keep this one" }).isVisible(), "the older window is warned and offered both choices");
  same(JSON.parse((await draftOf(page, walkCourseId)).file).course.title, "Keyboard walk, first window", "nothing is overwritten until the owner chooses");
  await other.getByRole("button", { name: "Open the newer copy" }).click();
  await other.waitForSelector("dialog[open]", { state: "detached", timeout: 10000 }).catch(() => undefined);
  same(await other.locator(".sb-course-title").textContent(), "Course: Keyboard walk, first window", "Open the newer copy shows the newer course");
  await other.close();

  // Download, open the same file, download again: the same bytes.
  const download = async () => {
    const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download the course file" }).click()]);
    const path = join(work, `download-${Date.now()}.slides.json`);
    await file.saveAs(path);
    return readFileSync(path);
  };
  const firstBytes = await download();
  await page.locator(".sb-tools input[type=file]").setInputFiles({ name: "course.slides.json", mimeType: "application/json", buffer: firstBytes });
  await heard(page, "Opened the course file", "opening a course file is announced");
  const secondBytes = await download();
  ok(firstBytes.equals(secondBytes), "Download, Open and Download again give the same bytes");
  same(`${JSON.stringify(JSON.parse(firstBytes.toString()), null, 2)}\n`, firstBytes.toString(), "the course file is written in one fixed form");
  log("reload, conflict and download checked");

  // Uploads.
  await page.getByRole("tab", { name: "Course media" }).click();
  const upload = page.getByLabel("Upload a file", { exact: true });
  if (bucket || (await upload.count())) {
    await upload.setInputFiles({ name: "photo.jpg", mimeType: "image/jpeg", buffer: Buffer.from("These are words, not a picture.\n") });
    await page.locator(".sb-upload .sb-button").click();
    await page.waitForSelector(".sb-upload .sb-problem");
    same(await page.locator(".sb-upload .sb-problem").textContent(), "This file's contents do not match a type the Slide builder takes. Choose a picture, a recording, captions or a document.", "a text file posing as a JPEG is refused");
    const big = Buffer.alloc(15 * 1024 * 1024 + 10);
    big.set([0xff, 0xd8, 0xff, 0xe0]);
    await upload.setInputFiles({ name: "large.jpg", mimeType: "image/jpeg", buffer: big });
    await page.locator(".sb-upload .sb-button").click();
    await page.waitForFunction(() => /larger than 15 MB/.test(document.querySelector(".sb-upload .sb-problem")?.textContent ?? ""), undefined, { timeout: 30000 });
    ok(true, "an oversized picture is refused");
    await upload.setInputFiles(join(root, "public/images/dhs-logo.png"));
    await page.locator(".sb-upload .sb-button").click();
    await heard(page, "Added dhs-logo.png to the course media", "an accepted picture is added to the course media");
    const item = page.locator(".sb-media li").last();
    ok(await item.locator("textarea").count() === 1, "the uploaded picture has a description field");
    ok(!bucket || [...bucket.stored.keys()].some(key => /^\/media\/platform\/[a-f0-9]{64}\.png$/.test(key)), "the picture is kept in the bucket by its SHA-256");
    log("uploads refused and accepted as they should be");
  } else log("no media bucket at BASE: uploads not checked");
  await context.close();
}

// ---------------------------------------------------------------------------------------------------------------
// 5. Start from a slide script, through the course list.

console.log("Start from a slide script");
let importedId;
{
  const { context, page } = await signedIn();
  const problems = await watch(page);
  await page.goto(`${base}/manage/slide-builder`);
  const folder = join(root, "tests/fixtures/slides/toolkit-script");
  await page.getByLabel("Lesson files from the slide script").setInputFiles([join(folder, "lesson-01.json"), join(folder, "lesson-02.json")]);
  await page.getByRole("button", { name: "Start from a slide script" }).click();
  await page.waitForURL(/\/manage\/slide-builder\/[a-z][a-z0-9]{7,15}$/, { timeout: 60000 });
  importedId = page.url().split("/").pop();
  await page.waitForFunction(() => document.querySelector("iframe")?.contentDocument?.querySelector(".stage .o"), undefined, { timeout: 60000 });
  ok(await page.locator(".sb-slide-button").count() > 4, "the imported course opens in the editor with its slides");
  same(await page.locator(".sb-section h3").count(), 2, "each lesson becomes a section");
  same(problems, [], "no errors while importing");
  log(`imported course ${importedId}`);
  await context.close();
}

// ---------------------------------------------------------------------------------------------------------------
// 6. axe at 1440 and 640 wide, and a visible focus ring on every control.

console.log("Accessibility");
for (const width of [1440, 640]) {
  const { context, page } = await signedIn({ width, height: 900 });
  await page.goto(`${base}/manage/slide-builder`);
  await page.waitForSelector("h1");
  await runAxe(page, `the course list at ${width} wide`);
  await page.goto(`${base}/manage/slide-builder/${walkCourseId}`);
  await page.waitForFunction(() => document.querySelector("iframe")?.contentDocument?.querySelector(".stage"), undefined, { timeout: 60000 });
  await page.locator(".sb-slide-button").nth(1).click();
  for (const tab of ["Properties", "Objects", "Panels", "Reading order", "Narration", "Values", "Course media", "Course"]) {
    await page.getByRole("tab", { name: tab, exact: true }).click();
    await page.waitForTimeout(150);
    await runAxe(page, `the editor's ${tab} tab at ${width} wide`);
  }
  same(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, `nothing scrolls sideways at ${width} wide`);
  if (width === 1440) {
    // Each control has a label and shows a focus ring when reached by keyboard.
    await page.getByRole("tab", { name: "Properties" }).click();
    await page.locator(".sb-back a").focus();
    const missing = [];
    for (let i = 0; i < 80; i++) {
      await page.keyboard.press("Tab");
      const found = await page.evaluate(() => {
        const node = document.activeElement;
        if (!node || node === document.body || !node.closest(".sb-root")) return null;
        const style = getComputedStyle(node);
        const ring = style.outlineStyle !== "none" && parseFloat(style.outlineWidth) >= 2;
        const label = node.getAttribute("aria-label") || node.labels?.[0]?.textContent || node.textContent?.trim() || node.getAttribute("title");
        return { what: node.outerHTML.slice(0, 80), ring, label: Boolean(label) };
      });
      if (found && (!found.ring || !found.label)) missing.push(found.what);
    }
    same(missing, [], "every control reached by Tab shows a focus ring and has a label");
  }
  await shot(page, `editor-${width}`);
  await context.close();
}

console.log(`${checks} checks passed`);
} finally {
  await cleanUp();
}
