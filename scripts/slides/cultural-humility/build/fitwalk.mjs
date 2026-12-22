// Walks every slide and opens every panel in slide view, and reports anything whose words do not fit their box
// (the player's own test: scrollHeight > clientHeight + 2, which sends the slide to reading view).
// Usage: node fitwalk.mjs <web folder> <course.slides.json> [width]
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
const { chromium } = createRequire(import.meta.url)("/opt/node-tools/node_modules/playwright");
const [folder, file, width = "1440"] = process.argv.slice(2);
const course = JSON.parse(readFileSync(file, "utf8")).course;
const slides = course.sections.flatMap(s => s.slides);
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: Number(width), height: 900 } })).newPage();
const errors = [];
page.on("pageerror", e => errors.push(e.message));
await page.goto(pathToFileURL(`${folder}/index.html`).href);
await page.locator("#slide-title").waitFor();
await page.locator("[data-start]").last().click();
await page.locator(".stage").waitFor();
const measure = () => page.evaluate(() => {
  const stage = document.querySelector(".stage");
  const nodes = [...stage.querySelectorAll(".o:not(.decor):not([hidden]):not(.o-title)")].filter(n => n.getClientRects().length);
  const over = nodes.filter(n => n.scrollHeight > n.clientHeight + 2 || n.scrollWidth > n.clientWidth + 2).map(n => `${n.dataset.object} ${n.scrollHeight}/${n.clientHeight}`);
  const tight = nodes.filter(n => n.classList.contains("o-text")).map(n => {
    const last = n.lastElementChild; if (!last) return 0;
    const used = last.getBoundingClientRect().bottom - n.getBoundingClientRect().top; return used / n.getBoundingClientRect().height;
  });
  return { reading: stage.classList.contains("is-reading"), over, fill: Math.max(0, ...tight) };
});
let bad = 0, panelsOpened = 0, maxFill = 0;
const fills = [];
for (let n = 0; n < slides.length; n++) {
  const slide = slides[n];
  await page.locator(`.stage[data-slide="${slide.id}"]`).waitFor({ timeout: 10000 });
  await page.waitForTimeout(60);
  const count = await page.locator("#slide-count").innerText();
  if (count !== `Slide ${n + 1} of ${slides.length}`) { console.log("COUNTER", n + 1, count); bad++; }
  let m = await measure();
  fills.push([m.fill, `${n + 1} ${slide.title}`]);
  if (m.reading || m.over.length) { console.log("OVERFLOW slide", n + 1, slide.title, JSON.stringify(m)); bad++; if (m.reading) { await page.locator("#view").click().catch(() => {}); } }
  const openers = slide.objects.filter(o => o.kind === "button" && o.when.some(w => w.then.some(a => a.do === "show-panel")));
  for (const opener of openers) {
    let button = opener;
    const seen = new Set();
    while (button) {
      const target = button.when.flatMap(w => w.then).find(a => a.do === "show-panel").panel;
      if (seen.has(target)) break; seen.add(target);
      await page.locator(`[data-object="${button.id}"]`).click();
      await page.locator(`[data-panel="${target}"]`).waitFor({ state: "visible" });
      await page.waitForTimeout(40);
      panelsOpened++;
      m = await measure();
      const panel = slide.panels.find(p => p.id === target);
      fills.push([m.fill, `${n + 1} ${slide.title} / ${panel.name}`]);
      if (m.reading || m.over.length) { console.log("OVERFLOW panel", n + 1, slide.title, panel.name, JSON.stringify(m)); bad++; }
      button = panel.objects.find(o => o.kind === "button" && o.when.some(w => w.then.some(a => a.do === "show-panel")));
    }
    // close whatever is open
    for (let k = 0; k < 3; k++) { const open = page.locator(".panel:not([hidden]) .panel-close, .panel:not([hidden]) button:has-text('Close')"); if (await open.count()) await open.last().click(); else break; }
    if (await page.locator(".stage").evaluate(s => s.classList.contains("is-reading"))) { console.log("READING VIEW after panel on slide", n + 1); break; }
  }
  if (n < slides.length - 1) await page.locator("#next").click();
}
fills.sort((a, b) => b[0] - a[0]);
console.log(`walked ${slides.length} slides, opened ${panelsOpened} panels at ${width}px; problems: ${bad}; page errors: ${errors.length}`);
console.log("fullest text boxes:", fills.slice(0, 8).map(f => `${(f[0] * 100).toFixed(0)}% ${f[1]}`).join(" | "));
if (errors.length) console.log(errors.slice(0, 5));
await browser.close();
