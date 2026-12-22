// The pictures for the owner: chosen slides at 1440 wide (2 device pixels per pixel) and at 390 wide.
// Usage: node shots.mjs <web folder> <out folder> <width>
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
const { chromium } = createRequire(import.meta.url)("/opt/node-tools/node_modules/playwright");
const [folder, out, widthArg] = process.argv.slice(2); const width = Number(widthArg), wide = width >= 1000;
const S = "/tmp/claude-0/s/497655249612/scratchpad/ch-slides/build";
const board = JSON.parse(readFileSync(`${S}/storyboard.json`, "utf8")); const idOf = Object.fromEntries(board.map(r => [r.key, r.id]));
const ids = JSON.parse(readFileSync(`${S}/shot-ids.json`, "utf8"));
const q = ids["check:1"], d = ids["sim:all-staff:d1-email:decision"];
const list = [
  ["01-title", "title"], ["02-menu", "menu"], ["03-content-part-1", "scene:welcome-open"], ["04-content-part-4", "scene:practice-disclosure"],
  ["05-question-before", "check:1"], ["06-question-after-answer", "check:1", q.choose],
  ["07-role-chooser", "chooser"], ["08-practice-decision", "sim:all-staff:d1-email:decision"],
  ["09-practice-what-happens", "sim:all-staff:d1-email:decision", d.choose], ["10-practice-coaching", "sim:all-staff:d1-email:decision", d.choose, d.next],
  ["11-action-plan", "action-plan"], ["12-closing", "closing"],
];
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width, height: wide ? 900 : 844 }, deviceScaleFactor: 2 });
const page = await context.newPage();
await page.goto(pathToFileURL(`${folder}/index.html`).href);
await page.locator("#slide-title").waitFor();
await page.screenshot({ path: `${out}/00-start-page.png`, fullPage: !wide });
await page.getByRole("button", { name: /without sound/i }).click();
await page.locator(".stage").waitFor();
for (const [name, key, ...clicks] of list) {
  const id = idOf[key]; if (!id) { console.log("no slide", key); continue; }
  await page.locator("#open-contents").click();
  await page.locator(`#contents [data-contents="${id}"]`).click();
  await page.locator(`.stage[data-slide="${id}"]`).waitFor();
  for (const c of clicks) { await page.locator(`[data-object="${c}"]`).click(); await page.waitForTimeout(350); }
  await page.evaluate(async () => { await Promise.all([...document.images].map(i => i.decode().catch(() => {}))); await document.fonts.ready; });
  await page.waitForTimeout(400);
  if (!clicks.length) await page.evaluate(() => window.scrollTo(0, 0));
  const info = await page.evaluate(() => ({ reading: document.querySelector(".stage").classList.contains("is-reading"), count: document.querySelector("#slide-count")?.innerText, sideways: document.documentElement.scrollWidth > window.innerWidth }));
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: !wide });
  console.log(name, JSON.stringify(info));
}
await browser.close();
