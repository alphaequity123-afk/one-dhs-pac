// Loads the course file into the Slide builder itself (the application, started here on a throwaway database and a
// stand-in media bucket, as the repo's own checks do), opens Check and Preview, publishes version 1, downloads the
// builder's own web copy and SCORM 1.2 zip, shows the course on the local One DSD and opens it as a learner.
// Usage: node builder-check.mjs <course.slides.json> <out folder>
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const R = "/home/user/ch-slides";
const { database, standInBucket, startApp } = await import(`${R}/scripts/slides/check-app.mjs`);
const { chromium } = createRequire(import.meta.url)("/opt/node-tools/node_modules/playwright");
const [source, out] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const file = JSON.parse(readFileSync(source, "utf8"));
const PASSWORD = "builder-check-password";
const log = t => console.log(`${new Date().toTimeString().slice(0, 8)} ${t}`);
const stops = [];
let browser;
try {
  const pg = await database(); stops.push(() => pg.stop()); log("database ready");
  const bucket = await standInBucket(); stops.push(() => bucket.stop());
  const app = await startApp({ unit: "dsd", password: PASSWORD, databaseUrl: pg.url, bucketUrl: bucket.url }); stops.push(() => app.stop());
  const base = app.base; log(`application ready at ${base}`);
  browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true, reducedMotion: "reduce" });
  const page = await context.newPage();
  const errors = []; page.on("pageerror", e => errors.push(e.message));
  await page.goto(`${base}/manage/login`, { timeout: 180000 });
  await page.getByLabel("Name").fill("Course owner"); await page.getByLabel("Password").fill(PASSWORD); await page.getByLabel("Password").press("Enter");
  await page.waitForURL(url => !url.pathname.startsWith("/manage/login"), { timeout: 180000 });
  await page.goto(`${base}/manage/slide-builder`, { timeout: 180000 });
  // 1. Load the file.
  const made = await page.evaluate(async body => {
    const response = await fetch("/manage/slide-builder/api/courses", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ start: "file", file: body }) });
    return { status: response.status, body: await response.json() };
  }, file);
  log(`load the file: status ${made.status}${made.body.problems ? "; problems: " + JSON.stringify(made.body.problems).slice(0, 600) : ""}`);
  if (!made.body.course) throw new Error("The builder did not take the file.");
  const id = made.body.course.id, slug = made.body.course.slug ?? file.course.slug;
  log(`course ${id}, short name ${slug}`);
  // 2. The editor and its Check panel.
  await page.goto(`${base}/manage/slide-builder/${id}`, { timeout: 180000 });
  await page.waitForFunction(() => document.querySelector("iframe")?.contentDocument?.querySelector(".stage"), undefined, { timeout: 180000 });
  log("editor: the first slide shows on the canvas");
  await page.screenshot({ path: join(out, "builder-editor.png") });
  await page.locator("[data-check-open]").click();
  await page.locator("#sb-check-panel h2").waitFor();
  await page.waitForFunction(() => !/^Measuring/.test(document.querySelector("[data-check-summary]")?.textContent ?? "Measuring"), undefined, { timeout: 900000 });
  const summary = (await page.locator("[data-check-summary]").innerText()).replace(/\s+/g, " ");
  const stopCount = await page.locator("#sb-check-panel .sb-checks-stops").count();
  const stopText = stopCount ? (await page.locator("#sb-check-panel .sb-checks-stops").allInnerTexts()).join(" | ").slice(0, 1500) : "";
  log(`Check panel: “${summary}”; items that stop publishing: ${stopCount}${stopText ? " — " + stopText : ""}`);
  const panelText = (await page.locator("#sb-check-panel").innerText()).replace(/\s+/g, " ");
  writeFileSync(join(out, "builder-check-panel.txt"), panelText);
  await page.screenshot({ path: join(out, "builder-check-panel.png") });
  await page.locator("[data-check-open]").click();
  // 3. Preview, wide and phone.
  await page.locator("[data-preview-link]").click();
  await page.waitForURL(url => url.pathname.endsWith("/preview"), { timeout: 180000 });
  await page.frameLocator("[data-preview-frame]").locator("[data-slide]").first().waitFor({ timeout: 180000 });
  await page.screenshot({ path: join(out, "builder-preview.png") });
  await page.locator('[data-size="phone"]').check();
  await page.waitForFunction(() => document.querySelector("[data-preview-frame]")?.offsetWidth === 390);
  log("Preview: opens wide and at phone size");
  // 4. Publish version 1; download the builder's own packages.
  await page.goto(`${base}/manage/slide-builder/${id}`, { timeout: 180000 });
  await page.locator("[data-publish-open]").click();
  await page.locator("dialog[open] [data-publish]").waitFor();
  await page.waitForFunction(() => !document.querySelector("dialog[open] [data-publish]")?.hasAttribute("aria-disabled"), undefined, { timeout: 900000 });
  await page.locator("dialog[open] [data-publish]").click();
  await page.locator('dialog[open] [data-version="1"]').waitFor({ timeout: 900000 });
  log(`Publish: ${(await page.locator("dialog[open] [data-publish-status]").innerText()).replace(/\s+/g, " ")}`);
  await page.screenshot({ path: join(out, "builder-publish.png") });
  for (const kind of ["web.zip", "scorm12.zip"]) {
    const got = await context.request.get(`${base}/manage/slide-builder/api/courses/${id}/versions/1/${kind}`, { timeout: 600000 });
    const data = await got.body(); writeFileSync(join(out, `builder-${kind}`), data);
    log(`download ${kind}: status ${got.status()}, ${data.length} bytes, named ${got.headers()["content-disposition"] ?? ""}`);
  }
  // 5. Show it on this local One DSD and open it as a learner.
  await page.locator('dialog[open] [data-show="1"]').click();
  await page.waitForFunction(() => document.activeElement?.hasAttribute("data-stop-showing"), undefined, { timeout: 60000 });
  const learner = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  const got = await learner.goto(`${base}/learn/course/${slug}`, { timeout: 180000 });
  await learner.locator("[data-start=quiet]").click();
  await learner.locator(".stage").waitFor();
  log(`shown at /learn/course/${slug}: status ${got.status()}, title “${await learner.locator("#slide-title").innerText()}”, ${await learner.locator("#slide-count").innerText()}`);
  await learner.screenshot({ path: join(out, "builder-shown-on-one-dsd.png") });
  log(`page errors in the editor: ${errors.length}${errors.length ? " " + errors.slice(0, 3).join(" | ") : ""}`);
  log("DONE");
} catch (error) {
  log(`FAILED: ${error.message.split("\n")[0]}`);
} finally {
  try { await browser?.close(); } catch {}
  for (const stop of stops.reverse()) { try { await stop(); } catch {} }
}
