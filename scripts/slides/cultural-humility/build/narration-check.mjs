// Opens the web copy from disk and checks narration: it plays on the slides that have a recording, the caption under the
// slide follows the recording and is one of that clip's own caption lines, the transcript shows the slide's words, and a
// panel's recording plays from its own button.
// Usage: node narration-check.mjs <web folder> <course.slides.json> [how many slides to sample, default all with sound]
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
const { chromium } = createRequire(import.meta.url)("/opt/node-tools/node_modules/playwright");
const [folder, coursePath, sampleArg] = process.argv.slice(2);
const course = JSON.parse(readFileSync(coursePath, "utf8")).course;
const media = new Map(course.media.map(m => [m.id, m]));
const slides = course.sections.flatMap(s => s.slides);
const norm = t => t.replace(/\s+/g, " ").trim();
const problems = []; const problem = t => { problems.push(t); console.log("PROBLEM " + t); };
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errors = []; page.on("pageerror", e => errors.push(e.message));
await page.goto(pathToFileURL(`${folder}/index.html`).href);
await page.locator("#slide-title").waitFor();
const withSound = slides.filter(s => s.narration?.media);
const panelsWithSound = slides.flatMap(s => s.panels.filter(p => p.narration?.media).map(p => ({ slide: s, panel: p })));
const every = Math.max(1, Math.ceil(withSound.length / Number(sampleArg || withSound.length)));
// 1. Begin with narration: the first slide speaks at once and its caption shows.
await page.getByRole("button", { name: "Begin with narration" }).click();
await page.locator(".stage").waitFor();
let played = 0, captions = 0, panelsPlayed = 0;
async function listen(slide, clip, label) {
  const cues = media.get(clip.captions)?.cues ?? [];
  const after = (cues[0]?.start ?? 0) + 0.4;
  try { await page.waitForFunction(t => { const a = document.querySelector("audio"); return a && !a.paused && a.currentTime > t; }, after, { timeout: 15000 }); }
  catch { problem(`${label}: the recording did not start`); return; }
  played++;
  const band = page.locator("#caption-band");
  if (await band.isHidden()) { problem(`${label}: no caption shows while the recording plays`); return; }
  const text = norm(await band.innerText());
  if (!cues.some(c => norm(c.text) === text)) problem(`${label}: the caption “${text.slice(0, 60)}” is not one of the clip's caption lines`);
  else captions++;
  const src = await page.evaluate(() => document.querySelector("audio").currentSrc.split("/").pop());
  if (src !== `${clip.media}.mp3`) problem(`${label}: the player is on ${src}, not ${clip.media}.mp3`);
  const dur = await page.evaluate(() => document.querySelector("audio").duration);
  if (Math.abs(dur - media.get(clip.media).duration) > 0.6) problem(`${label}: the recording is ${dur.toFixed(1)}s long, the course file says ${media.get(clip.media).duration}`);
}
for (let i = 0; i < withSound.length; i += every) {
  const slide = withSound[i], n = slides.indexOf(slide) + 1;
  if (i > 0) {
    await page.locator("#open-contents").click();
    await page.locator(`#contents [data-contents="${slide.id}"]`).click();
    await page.locator(`.stage[data-slide="${slide.id}"]`).waitFor();
  }
  await listen(slide, slide.narration, `slide ${n} (${slide.title})`);
}
// 2. The words of a narrated slide are in More > Slide text (the transcript beside the slide).
const first = withSound[0];
if (first) {
  await page.locator("#open-contents").click(); await page.locator(`#contents [data-contents="${first.id}"]`).click();
  await page.locator(`.stage[data-slide="${first.id}"]`).waitFor();
  await page.locator("#open-slide-text").click();
  const words = norm(await page.locator("dialog[open], [role=dialog]:not([hidden])").last().innerText());
  if (!words.includes(norm(first.narration.script).slice(0, 80))) problem("Slide text does not show the narration's words");
  await page.keyboard.press("Escape");
}
// 3. Panels: the recording of a panel plays from its own button, with its caption.
for (const { slide, panel } of panelsWithSound.filter((_, i) => i % Math.max(1, Math.ceil(panelsWithSound.length / 12)) === 0)) {
  await page.locator("#open-contents").click(); await page.locator(`#contents [data-contents="${slide.id}"]`).click();
  await page.locator(`.stage[data-slide="${slide.id}"]`).waitFor();
  const opener = slide.objects.find(o => o.kind === "button" && o.when?.some(r => r.then.some(a => a.do === "show-panel" && a.panel === panel.id)));
  if (!opener) continue;                                  // a panel opened from another panel: reached through the walk instead
  await page.locator("audio").evaluate(a => a.pause());
  await page.locator(`[data-object="${opener.id}"]`).click();
  await page.locator(`[data-panel="${panel.id}"] .panel-play`).click();
  await listen(slide, panel.narration, `panel “${panel.heading}” on slide ${slides.indexOf(slide) + 1}`); panelsPlayed++;
}
console.log(`narration: ${withSound.length} slides and ${panelsWithSound.length} panels have a recording; listened to ${played} (${panelsPlayed} of them panels); caption shown and matching on ${captions}; page errors ${errors.length}; problems ${problems.length}`);
await browser.close();
