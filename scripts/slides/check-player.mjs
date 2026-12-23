/**
 * Opens a slide course in a browser and uses it as learners do: by keyboard alone, in slide view and in reading view,
 * with narration, from a web server and from a file:// address, and inside a stand-in learning system. Every check
 * names what it looks for; the first one that fails stops the run.
 *
 * Usage: node scripts/slides/check-player.mjs [course.slides.json]     (default: the example course in tests/fixtures/slides/)
 *
 * The SCORM package is opened by the same small stand-in the lesson courses use (scripts/courses/package/stand-in.html),
 * never a real learning system. Playwright and axe-core are not part of the application. Give their places when they
 * are not found:   PLAYWRIGHT=/path/to/node_modules/playwright AXE=/path/to/axe.min.js SHOTS=/folder/for/pictures
 */
import assert from "node:assert/strict";
import { createReadStream, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, extname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { apply, newCourse } from "../../lib/slides/draft.ts";
import { packagedCourse, playerEntries, readSlideFile, writeEntries } from "./page.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const source = process.argv[2] ?? join(root, "tests/fixtures/slides/example.slides.json");
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || "playwright");
const axe = readFileSync(process.env.AXE || createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const shots = process.env.SHOTS;
if (shots) mkdirSync(shots, { recursive: true });

// The web copy and the SCORM package, each in its own new folder.
const file = readSlideFile(source);
const course = packagedCourse(file);
const work = mkdtempSync(join(tmpdir(), "slide-check-"));
writeEntries(playerEntries(file, { scorm: false }), join(work, "web"));
writeEntries(playerEntries(file, { scorm: true }), join(work, "lms/course"));
writeFileSync(join(work, "lms/index.html"), readFileSync(join(root, "scripts/courses/package/stand-in.html")));

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".xml": "text/xml", ".webp": "image/webp", ".mp3": "audio/mpeg", ".mp4": "video/mp4", ".vtt": "text/vtt", ".woff2": "font/woff2", ".pdf": "application/pdf" };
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
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });

const slides = course.sections.flatMap(section => section.slides);
// The player says where a slide is in its section: "Slide 3 of 16", with the section named under the slide.
const placeOf = slide => {
  const section = course.sections.find(entry => entry.slides.includes(slide));
  return { section, n: section.slides.indexOf(slide) + 1, of: section.slides.length };
};
const slideCount = slide => (course.sections.length > 1 ? `Slide ${placeOf(slide).n} of ${placeOf(slide).of}` : `Slide ${slides.indexOf(slide) + 1} of ${slides.length}`);
const welcomeBack = slide => (course.sections.length > 1
  ? `Welcome back. Continue in ${placeOf(slide).section.title}, at slide ${placeOf(slide).n}: ${slide.title}.`
  : `Welcome back. Continue at slide ${slides.indexOf(slide) + 1}, ${slide.title}.`);
const main = slides.filter(slide => !slide.extra);
const at = id => slides.findIndex(slide => slide.id === id);
let checks = 0;
const ok = (value, message) => { checks++; assert.ok(value, message); };
const same = (value, expected, message) => { checks++; assert.deepEqual(value, expected, message); };

/** A page that keeps every error and every request that leaves the course's folder. */
async function open(options = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce", ...options });
  const page = await context.newPage(), problems = [];
  page.setDefaultTimeout(15000);
  page.on("pageerror", error => problems.push(error.message));
  page.on("console", message => { if (message.type() === "error") problems.push(message.text()); });
  context.on("request", request => { if (!request.url().startsWith(http) && !request.url().startsWith(fileUrl) && !/^(data|blob):/.test(request.url())) problems.push(`outside: ${request.url()}`); });
  return { context, page, problems };
}

async function snap(page, name) {
  if (shots) await page.screenshot({ path: join(shots, `${name}.png`), fullPage: true });
}

/** Runs axe on what is on screen now. Only "Viewed" marks and focus rings are left to people to judge. */
async function noViolations(view, what) {
  await view.locator("body").evaluate((_, source) => { if (!window.axe) (0, eval)(source); }, axe);
  const result = await view.locator("body").evaluate(() => window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] } }));
  const violations = result.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(" ")).slice(0, 4).join(", ")}`);
  same(violations, [], `${what}: axe finds nothing`);
}

const focused = view => view.locator("body").evaluate(() => {
  const node = document.activeElement;
  return node ? { id: node.id, tag: node.tagName.toLowerCase(), text: node.textContent.trim().replace(/\s+/g, " "), object: node.dataset.object ?? node.closest("[data-object]")?.dataset.object ?? "", panel: node.closest(".panel")?.dataset.panel ?? "" } : null;
});

/** Presses Tab (or Shift+Tab) until the focus is on what `matches` looks for. */
async function tabTo(page, view, matches, what, most = 80, key = "Tab") {
  for (let n = 0; n < most; n++) {
    await page.keyboard.press(key);
    const now = await focused(view);
    if (now && matches(now)) return now;
  }
  throw new Error(`Tab never reached ${what}`);
}

/** Every slide by Tab and Enter alone, from the start slide to the end page. */
async function keyboardWalk(page, view, where) {
  await view.locator("#slide-title").waitFor();
  same((await focused(view))?.id, "slide-title", `${where}: the start slide's heading has the focus`);
  await tabTo(page, view, f => f.text === "Begin without sound" || f.text === "Begin", "Begin");
  await page.keyboard.press("Enter");
  for (const [n, slide] of slides.entries()) {
    await view.locator(`.stage[data-slide="${slide.id}"]`).waitFor();
    const now = await focused(view);
    same([now?.id, now?.tag, now?.text], ["slide-title", "h1", slide.title], `${where}: slide ${n + 1} opens with the focus on its heading`);
    same(await view.locator("#slide-count").innerText(), slideCount(slide), `${where}: slide ${n + 1} says where it is in its section`);
    if (course.sections.length > 1) same(await view.locator("#player-section").innerText(), placeOf(slide).section.title, `${where}: slide ${n + 1} names its section`);
    for (const id of ["previous", "next", "open-contents"]) {
      ok(await view.locator(`#${id}`).isVisible() && !(await view.locator(`#${id}`).isDisabled()), `${where}: slide ${n + 1}: ${id} can be used`);
    }
    // Practice is never needed: the walk goes straight past it.
    await tabTo(page, view, f => f.id === "next", "Next");
    await page.keyboard.press("Enter");
  }
  await view.locator("h1", { hasText: "You have reached the end" }).waitFor();
  same((await focused(view))?.text, "You have reached the end", `${where}: the end page's heading has the focus`);
}

/** Goes to a slide through Contents, as a learner can at any time. */
async function goTo(view, slideId) {
  await view.locator("#open-contents").click();
  await view.locator(`#contents [data-contents="${slideId}"]`).click();
  await view.locator(`.stage[data-slide="${slideId}"]`).waitFor();
}

async function begin(view, choice = "Begin without sound") {
  await view.getByRole("button", { name: choice, exact: true }).click();
  await view.locator(".stage").waitFor();
}

/**
 * A file the learner takes away, by keyboard: from a button on a slide, in slide view and in reading view, and from its
 * link under More. It is saved under a name a person knows, the player says so, and the course stays where it is.
 */
async function downloadChecks(name, address) {
  const [{ title }] = course.downloads, want = "Leadership-styles-guide.docx";
  for (const [view, viewport] of [["slide view", { width: 1440, height: 900 }], ["reading view", { width: 390, height: 844 }]]) {
    const { context, page, problems } = await open({ viewport }), where = `${name}, ${view}`;
    const taken = async key => { const [file] = await Promise.all([page.waitForEvent("download"), page.keyboard.press(key)]); return [file.suggestedFilename(), statSync(await file.path()).size]; };
    const size = course.media.find(item => item.id === course.downloads[0].media).bytes;
    await page.goto(address);
    await begin(page);
    await goTo(page, "slidesumm1");
    await page.locator("#slide-title").focus();
    const button = await tabTo(page, page, f => f.object === "s10getbtn1", "the Download button");
    same(await taken("Enter"), [want, size], `${where}: the button gives the whole file, under its title`);
    await page.waitForFunction(() => document.querySelector("#player-status")?.textContent).catch(() => undefined);
    same(await page.locator("#player-status").innerText(), `Here is your file: ${title} (Word).`, `${where}: the player says which file it gave`);
    same([(await focused(page))?.object, await page.locator(".stage").getAttribute("data-slide")], [button.object, "slidesumm1"], `${where}: the learner is still on the button, on the same slide`);
    await page.locator("#open-more").click();
    const link = await tabTo(page, page, f => f.tag === "a", "the file's link under More");
    ok(new RegExp(`^${title} \\(Word, \\d+ KB\\)$`).test(link.text), `${where}: the link says what the file is and how large ("${link.text}")`);
    same(await taken("Enter"), [want, size], `${where}: the link under More gives the same file`);
    same(await page.locator("#more").evaluate(node => node.open), true, `${where}: More stays open`);
    // From a folder the file goes by way of a tab of its own. Chrome closes that one itself, and the small Chromium leaves it, empty.
    same([context.pages().filter(other => other !== page).map(other => other.url()).filter(Boolean), problems], [[], []], `${where}: nothing is shown anywhere else, and nothing goes wrong`);
    await context.close();
  }
}

// ---------------------------------------------------------------------------------------------------------------

async function keyboardChecks(name, address) {
  const { context, page, problems } = await open();
  await page.goto(address);
  await keyboardWalk(page, page, name);

  // Panels: Enter opens, the focus goes to the heading, and Esc or Close returns it to the button that opened it.
  await page.goto(address);
  await begin(page);
  await goTo(page, "slidelook1");
  await page.locator("#slide-title").focus();
  await tabTo(page, page, f => f.object === "l3openpnl1", "Open the panel");
  await page.keyboard.press("Enter");
  same(await focused(page).then(f => [f.tag, f.text, f.panel]), ["h2", "A closer look", "l3panel001"], `${name}: the panel opens with the focus on its heading`);
  same(await page.locator("[data-object=l3openpnl1]").getAttribute("aria-expanded"), "true", `${name}: the button says the panel is open`);
  await page.keyboard.press("Escape");
  same((await focused(page)).object, "l3openpnl1", `${name}: Esc returns the focus to the button`);
  ok(await page.locator("[data-panel=l3panel001]").isHidden(), `${name}: Esc closes the panel`);
  await page.keyboard.press("Enter");
  await tabTo(page, page, f => f.text === "Close" && f.panel === "l3panel001", "Close");
  await page.keyboard.press("Enter");
  same((await focused(page)).object, "l3openpnl1", `${name}: Close returns the focus to the button`);
  ok((await page.locator("[data-object=l3openpnl1]").innerText()).includes("Viewed"), `${name}: the button shows "Viewed" in words`);

  // A dialog: the rest of the page cannot be reached while it is open.
  await tabTo(page, page, f => f.object === "l3opendlg1", "Open the dialog");
  await page.keyboard.press("Enter");
  same(await focused(page).then(f => [f.tag, f.text, f.panel]), ["h2", "A word on timing", "l3dialog01"], `${name}: the dialog opens with the focus on its heading`);
  ok(await page.locator("dialog[data-panel=l3dialog01]").evaluate(d => d.matches(":modal")), `${name}: the dialog is modal`);
  ok(await page.locator("#next").evaluate(b => { b.focus(); return document.activeElement !== b; }), `${name}: the rest of the page is inert`);
  // Tab moves through the dialog and out to the browser's own controls, never to the page behind it.
  for (let n = 0; n < 6; n++) { await page.keyboard.press("Tab"); const now = await focused(page); ok(now.panel === "l3dialog01" || now.tag === "body", `${name}: Tab never reaches the page behind the dialog`); }
  await page.keyboard.press("Escape");
  same((await focused(page)).object, "l3opendlg1", `${name}: Esc closes the dialog and returns the focus`);

  // What a button does: an object hidden at the start appears, and a value condition picks the right words.
  await goTo(page, "slidecard1");
  ok(await page.locator("[data-object=c4hidden01]").isHidden(), `${name}: the note starts hidden`);
  await page.locator("[data-object=c4pathbtn1]").click();
  ok((await page.locator("[data-object=c4pathtxt1]").innerText()).startsWith("Show the hidden note first"), `${name}: the condition fails before the note is shown`);
  await page.locator("[data-object=c4showbtn1]").focus();
  await page.keyboard.press("Enter");
  ok(await page.locator("[data-object=c4hidden01]").isVisible(), `${name}: the note appears after the button`);
  ok((await page.locator("[data-object=c4showbtn1]").innerText()).includes("Viewed"), `${name}: the button shows "Viewed" in words`);
  same(await page.locator("[data-object=c4words001] [data-value]").allInnerTexts(), ["Yes", "1"], `${name}: values show on the slide`);
  await page.locator("[data-object=c4pathbtn1]").click();
  ok((await page.locator("[data-object=c4pathtxt1]").innerText()).startsWith("You are ready to try it"), `${name}: the condition picks the right words`);
  await page.locator(".card-front").first().click();
  ok(await page.locator(".card-back").first().isVisible(), `${name}: a reveal card turns`);
  await page.locator(".card-front").first().focus();
  await page.keyboard.press("Enter");
  same([await page.locator(".card-back").first().isVisible(), await page.locator(".card-front").first().getAttribute("aria-expanded")], [false, "false"], `${name}: the same button turns it back`);
  await page.locator("[data-object=c4deepbtn1]").click();
  await page.locator('.stage[data-slide="slidedeep1"]').waitFor();
  same(await page.locator("#back-to").innerText(), "Back to Reveal and remember", `${name}: a jump offers the way back`);
  await page.locator("#back-to").focus();
  await page.keyboard.press("Enter");
  await page.locator('.stage[data-slide="slidecard1"]').waitFor();
  same((await focused(page)).object, "c4deepbtn1", `${name}: Back to returns the focus to the button that went there`);
  same(problems, [], `${name}: no errors and no outside requests`);
  await context.close();
}

/** Reading view at small widths: no sideways scrolling, reading order, panels after their buttons, readable text. */
async function readingChecks(width, address) {
  const { context, page, problems } = await open({ viewport: { width, height: 800 } });
  await page.goto(address);
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  same(await overflow(), 0, `${width}px: the start slide does not scroll sideways`);
  if (width <= 560 && course.cover) {
    const cover = await page.locator(".start-page .cover").evaluate(image => ({ ...image.getBoundingClientRect().toJSON(), shape: image.naturalWidth / image.naturalHeight }));
    same([Math.round(cover.x), Math.round(cover.width), Math.abs(cover.width / cover.height - cover.shape) < .02], [0, width, true], `${width}px: the start slide's picture runs across the screen, whole`);
  }
  await begin(page);
  for (const narrow of width === 390 ? [390, 360] : []) {
    await page.setViewportSize({ width: narrow, height: 800 });
    same(await page.locator(".player-tools > *").evaluateAll(nodes => new Set(nodes.filter(node => node.getClientRects().length).map(node => Math.round(node.getBoundingClientRect().y))).size), 1, `${narrow}px: what can be opened at any time stands in one row`);
  }
  await page.setViewportSize({ width, height: 800 });
  if (width <= 560) {
    const under = words => page.locator(".under").evaluate((node, words) => {
      const name = node.querySelector("#player-section"), kept = name.textContent, { paddingLeft, paddingRight } = getComputedStyle(node);
      name.textContent = words;
      const [box, count] = [name, node.querySelector("#slide-count")].map(one => one.getBoundingClientRect());
      name.textContent = kept;
      return [Math.abs(box.width - (node.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight))) < 1 ? "the whole line" : "part of it", count.top < box.bottom ? "number beside it" : "number under it"];
    }, words);
    same([await under("Lesson 12: Step 6: Accountability, Communication, and Evaluation"), await under("Data")], [["the whole line", "number under it"], ["part of it", "number beside it"]], `${width}px: under the slide a long section name has the whole line, and a short one shares it with the slide's number`);
  }
  await page.locator("#open-contents").click();
  const apart = await page.locator("#contents .contents-item").evaluateAll(items => items.filter(item => {
    const [number, name] = [...item.children].map(part => part.getClientRects()[0]);
    return Math.abs(number.top - name.top) > 2 || name.left < number.right;
  }).map(item => item.textContent));
  same(apart, [], `${width}px: in Contents every slide's name starts beside its number`);
  await page.keyboard.press("Escape");
  for (const [n, slide] of slides.entries()) {
    await page.locator(`.stage[data-slide="${slide.id}"]`).waitFor();
    ok(await page.locator(".stage").evaluate(s => s.classList.contains("is-reading")), `${width}px: slide ${n + 1} is in reading view`);
    same(await page.locator(".stage [data-object]:not(.decor)").evaluateAll(nodes => nodes.map(node => node.dataset.object)), slide.order, `${width}px: slide ${n + 1} is in reading order`);
    same(await page.locator(".stage .decor").evaluateAll(nodes => nodes.filter(node => getComputedStyle(node).display !== "none").length), 0, `${width}px: slide ${n + 1}: decorative objects are left out`);
    const small = await page.locator(".stage :is(p,li,label,button,legend,summary,select)").evaluateAll(nodes => nodes.filter(node => node.getClientRects().length && !node.closest(".sr-only,.viewed-mark") && parseFloat(getComputedStyle(node).fontSize) < (node.closest(".figure") ? 13.5 : 16)).map(node => node.textContent.slice(0, 30)));
    same(small, [], `${width}px: slide ${n + 1}: text is at least 16 pixels, and 13.5 in a drawing`);
    for (const panel of slide.panels) {
      const opener = slide.objects.find(object => object.kind === "button" && object.when.some(rule => rule.then.some(action => action.do === "show-panel" && action.panel === panel.id)));
      await page.locator(`[data-object="${opener.id}"]`).click();
      ok(await page.locator(`[data-object="${opener.id}"]`).evaluate((button, id) => button.nextElementSibling?.dataset.panel === id, panel.id), `${width}px: ${panel.name} comes straight after its button`);
      same(await overflow(), 0, `${width}px: ${panel.name} open does not scroll sideways`);
      await page.keyboard.press("Escape");
    }
    for (const question of await page.locator(".o-question").all()) {
      await question.locator(".q-show").evaluate(b => b.hidden = false);
      await question.locator(".q-show").click();
    }
    for (const card of await page.locator(".card-front").all()) await card.click();
    same(await overflow(), 0, `${width}px: slide ${n + 1} does not scroll sideways, with everything open`);
    const cut = await page.locator(".stage").evaluate(stage => {
      const { left, right } = stage.getBoundingClientRect();
      return [...stage.querySelectorAll("*")].filter(node => node.getClientRects().length && !node.closest(".sr-only,.is-heard,.q-label,.q-cell-name,.figure *,svg")).filter(node => { const box = node.getBoundingClientRect(); return box.left < left - 1 || box.right > right + 1; }).map(node => `${node.className}: ${node.textContent.slice(0, 30)}`);
    });
    same(cut, [], `${width}px: slide ${n + 1}: nothing runs past the column's edge`);
    await snap(page, `reading-${width}-${n + 1}`);
    await page.locator("#next").click();
  }
  same(await overflow(), 0, `${width}px: the end page does not scroll sideways`);
  same(problems, [], `${width}px: no errors`);
  await context.close();
}

/** Larger text in Settings opens reading view, at any width. */
async function textSizeCheck(address) {
  const { context, page } = await open();
  await page.goto(address);
  await begin(page);
  ok(!(await page.locator(".stage").evaluate(s => s.classList.contains("is-reading"))), "1440px: slide view at 100%");
  await page.locator("#open-settings").click();
  await page.getByLabel("200%").check();
  await page.locator("#settings .dialog-close").click();
  ok(await page.locator(".stage").evaluate(s => s.classList.contains("is-reading")), "200% text opens reading view");
  same(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0, "200% text does not scroll sideways");
  // Kept in this browser for the next visit.
  await page.reload();
  await begin(page);
  ok(await page.locator(".stage").evaluate(s => s.classList.contains("is-reading")), "the text size is kept");
  await context.close();
}

/** axe on each kind of screen, in slide view and in reading view. */
async function accessibilityChecks(address) {
  for (const [view, viewport] of [["slide view", { width: 1440, height: 900 }], ["reading view", { width: 390, height: 844 }]]) {
    const { context, page } = await open({ viewport });
    await page.goto(address);
    await noViolations(page, `${view}: start slide`);
    await begin(page);
    await goTo(page, "slidehow01");
    await noViolations(page, `${view}: content slide`);
    await goTo(page, "slidelook1");
    await page.locator("[data-object=l3openpnl1]").click();
    await noViolations(page, `${view}: open panel`);
    await page.keyboard.press("Escape");
    await page.locator("[data-object=l3opendlg1]").click();
    await noViolations(page, `${view}: open dialog`);
    await page.keyboard.press("Escape");
    for (const slideId of ["slidechoo1", "slidechal1", "slidesort1"]) {
      await goTo(page, slideId);
      const question = page.locator(".o-question");
      await question.locator("input").first().check();
      await question.locator(".q-check").click();
      ok(await question.locator(".q-feedback:not([hidden])").count() > 0, `${view}: ${slideId}: feedback shows in place`);
      await noViolations(page, `${view}: practice after "Check my answer" (${slideId})`);
      await snap(page, `practice-${viewport.width}-${slideId}`);
    }
    await goTo(page, "slideclip1");
    await noViolations(page, `${view}: video slide`);
    await page.locator("#open-contents").click();
    await noViolations(page, `${view}: Contents`);
    await page.keyboard.press("Escape");
    for (const id of ["open-settings", "open-more", "open-slide-text"]) {
      await page.locator(`#${id}`).click();
      await noViolations(page, `${view}: ${id.replace("open-", "")}`);
      await page.keyboard.press("Escape");
    }
    await page.locator("#next").click();
    await page.locator("#next").click();
    await noViolations(page, `${view}: end page`);
    await context.close();
  }
}

/**
 * Practice by keyboard alone, in slide view and in reading view: for each kind, answer, check, show the answer,
 * change the answer, check again and go on. Feedback is said politely while the focus stays on "Check my answer",
 * each answer says "Fits" or "Does not fit" in words, and nothing is scored or kept.
 */
async function practiceChecks(address) {
  for (const [view, viewport] of [["slide view", { width: 1440, height: 900 }], ["reading view", { width: 390, height: 844 }]]) {
    const { context, page, problems } = await open({ viewport });
    await page.goto(address);
    await begin(page);
    const status = () => page.locator("#player-status").innerText();
    const heard = async (words, what) => {
      await page.waitForFunction(want => document.querySelector("#player-status")?.textContent.includes(want), words, { timeout: 5000 }).catch(() => undefined);
      ok((await status()).includes(words), `${view}: ${what}: heard "${await status()}"`);
    };
    const onCheck = async what => same((await focused(page))?.text, "Check my answer", `${view}: ${what}: the focus stays on "Check my answer"`);
    const check = async what => { await tabTo(page, page, f => f.text === "Check my answer", "Check my answer"); await page.keyboard.press("Enter"); await onCheck(what); };
    const reveal = async () => { await tabTo(page, page, f => f.text === "Show the answer", "Show the answer"); await page.keyboard.press("Enter"); };
    same(await page.locator("#player-status").getAttribute("role"), "status", `${view}: feedback is said through a polite status`);
    ok(await page.locator("#player-status").getAttribute("aria-live") !== "assertive", `${view}: the status never interrupts`);

    // Choose one.
    await goTo(page, "slidechoo1");
    await page.locator("#slide-title").focus();
    const pointer = await page.evaluate(() => { window.__pointer = 0; for (const type of ["pointerdown", "mousedown"]) document.addEventListener(type, event => { if (event.isTrusted) window.__pointer++; }, true); return 0; });
    ok((await page.locator(".q-label").first().innerText()) === "Optional practice", `${view}: practice is labelled as optional`);
    await tabTo(page, page, f => f.id === "choice-q6choicea1", "the first choice");
    await page.keyboard.press("Space");
    await check("choose one");
    await heard("After the plan is final: Does not fit. By then, their ideas may take months to act on.", "choose one: the verdict and feedback are said");
    same(await page.locator("#feedback-q6choicea1").innerText(), "Does not fit. By then, their ideas may take months to act on.", `${view}: choose one: feedback shows in place, in words`);
    await reveal();
    await heard("While the plan can still change: Fits. Their ideas can still shape it.", "choose one: showing the answer is said");
    ok((await status()).startsWith("The answer. "), `${view}: choose one: what is said starts with "The answer."`);
    ok(await page.locator("#choice-q6choiceb1").isChecked(), `${view}: choose one: the answer is chosen`);
    same((await focused(page))?.id, "choice-q6choiceb1", `${view}: choose one: the focus is on the answer that was shown`);
    await page.keyboard.press("ArrowDown");
    ok(await page.locator("#choice-q6choicec1").isChecked(), `${view}: choose one: the answer can be changed with arrow keys`);
    await check("choose one, changed");
    await heard("Only if someone complains: Does not fit.", "choose one: the changed answer is checked");

    // Choose all that apply: skipping the first question, by Next.
    await tabTo(page, page, f => f.id === "next", "Next");
    await page.keyboard.press("Enter");
    await page.locator('.stage[data-slide="slidechal1"]').waitFor();
    await tabTo(page, page, f => f.id === "choice-q7choicea1", "the first choice");
    await page.keyboard.press("Space");
    await check("choose all");
    await heard("Breaking data out by group: Fits. Groups show what an average hides. Another choice fits too.", "choose all: the verdict, feedback and note are said");
    await tabTo(page, page, f => f.id === "choice-q7choicec1", "the third choice", 20, "Shift+Tab");
    await page.keyboard.press("Space");
    await check("choose all, changed");
    await heard("Using one statewide average: Does not fit. An average can hide a burden on one group.", "choose all: the changed answer is checked");
    await reveal();
    await heard("The answer.", "choose all: showing the answer is said");
    same(await page.locator(".o-question input:checked").evaluateAll(nodes => nodes.map(node => node.value).sort()), ["q7choicea1", "q7choiceb1", "q7choicec1"], `${view}: choose all: both answers are shown chosen, beside the learner's own`);

    // Sort into groups.
    await tabTo(page, page, f => f.id === "next", "Next");
    await page.keyboard.press("Enter");
    await page.locator('.stage[data-slide="slidesort1"]').waitFor();
    await tabTo(page, page, f => f.id === "group-q8itemone1-q8groupst1", "the first statement's groups");
    const names = await page.locator("#group-q8itemone1-q8groupst1").evaluate(node => [node.closest("[role=radiogroup]")?.getAttribute("aria-labelledby")?.split(" ").map(id => document.getElementById(id)?.textContent).join(" "), node.labels[0]?.textContent]);
    same(names, ["We wrote down who is missing. Put in group", "Strong preparation"], `${view}: sort: a statement names its set of groups, and each group names itself`);
    await page.keyboard.press("Space");
    same(await page.locator("input[name=item-q8itemone1]:checked").inputValue(), "q8groupst1", `${view}: sort: a group is chosen with the keyboard`);
    await check("sort");
    await heard("We wrote down who is missing: Fits. Naming a gap is part of good preparation.", "sort: the verdict and feedback are said");
    await tabTo(page, page, f => f.id === "group-q8itemone1-q8groupst1", "the first statement's groups", 20, "Shift+Tab");
    await page.keyboard.press("ArrowDown");
    same(await page.locator("input[name=item-q8itemone1]:checked").inputValue(), "q8groupgp1", `${view}: sort: the arrow keys move between the groups`);
    await check("sort, changed");
    await heard("We wrote down who is missing: Does not fit. It belongs in Strong preparation.", "sort: the changed answer is checked");
    await reveal();
    await heard("The answer.", "sort: showing the answer is said");
    same(await page.locator(".o-question input:checked").evaluateAll(nodes => nodes.map(node => node.value)), ["q8groupst1", "q8groupgp1", "q8groupst1"], `${view}: sort: every statement shows its group`);
    await tabTo(page, page, f => f.id === "next", "Next");
    await page.keyboard.press("Enter");
    await page.locator(`.stage[data-slide="${slides[at("slidesort1") + 1].id}"]`).waitFor();
    same(await page.evaluate(() => window.__pointer), pointer, `${view}: practice used no pointer`);

    // Nothing scored, shown or kept.
    const words = await page.evaluate(() => document.body.innerText);
    ok(!/\bscore|\bpoints?\b|\b(in)?correct\b|\d+\s*(of|out of)\s*\d+\s*(right|correct)|passed|failed/i.test(words), `${view}: no score anywhere on the page`);
    const kept = await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }));
    for (const id of ["q6choice", "q7choice", "q8item", "q8group", "score"]) ok(!kept.includes(id), `${view}: ${id} is not kept in the browser`);
    same(problems, [], `${view}: practice: no errors`);
    await context.close();
  }
}

const near = (a, b) => Math.abs(a - b) < 1.5;
const NAVY = "rgb(0, 56, 101)", BLUE = "rgb(0, 91, 144)", LIME = "rgb(120, 190, 32)", GREEN = "rgb(59, 104, 18)", LIGHT = "rgb(211, 229, 243)", WHITE = "rgb(255, 255, 255)";

/** What a page shows, measured: where things sit on the stage in slide units, their styles, and how close their lines are. */
function ruler(page) {
  return {
    places: selectors => page.locator(".stage").evaluate((stage, wanted) => {
      const at = stage.getBoundingClientRect(), unit = at.width / 1280;
      return wanted.map(selector => [...stage.querySelectorAll(selector)].map(node => {
        const box = node.getBoundingClientRect();
        return { x: (box.x - at.x) / unit, y: (box.y - at.y) / unit, w: box.width / unit, h: box.height / unit };
      }));
    }, selectors),
    /** How far apart a text's lines are, as a share of its size. */
    leading: selector => page.locator(selector).first().evaluate(node => { const { lineHeight, fontSize } = getComputedStyle(node); return parseFloat(lineHeight) / parseFloat(fontSize); }),
    style: (selector, name, part) => page.locator(selector).first().evaluate((node, [name, part]) => getComputedStyle(node, part).getPropertyValue(name), [name, part]),
    /** The size of a text's letters, in slide units. */
    size: selector => page.locator(selector).first().evaluate(node => parseFloat(getComputedStyle(node).fontSize) / (node.closest(".stage").getBoundingClientRect().width / 1280)),
  };
}

/**
 * What the designs and the shapes draw, measured on the stage: a photograph across the slide or down one side of it,
 * a ruled list whose rows share the height, and lines, marks and arrows. In reading view a drawing is its description.
 */
async function drawingChecks(address) {
  const { context, page, problems } = await open();
  await page.goto(address);
  await begin(page);
  const { places, style, leading } = ruler(page);

  await goTo(page, "slideopen1");
  let [[photo], [title]] = await places([".o-picture", ".o-title"]);
  ok(near(photo.x, 0) && near(photo.y, 0) && near(photo.w, 1280), "an opening photograph is as wide as the slide");
  ok(title.y >= photo.y + photo.h, "the title sits under the opening photograph, never over it");
  same([await style(".stage", "background-color"), await style(".o-title", "background-color", "::after")], [NAVY, LIME], "an opening slide is navy, with a lime rule under its title");
  await noViolations(page, "slide view: opening photograph");
  await snap(page, "drawing-opener");

  await goTo(page, "slidephot1");
  [[photo], [title]] = await places([".o-picture", ".o-title"]);
  ok(near(photo.y, 0) && near(photo.h, 720) && near(photo.x + photo.w, 1280), "a photograph beside words is as tall as the slide");
  ok(near(title.x + title.w, photo.x), "the title bar stops where the photograph starts");
  const [rows, [words]] = await places([".is-ruled li", ".o-text"]);
  ok(rows.length === 3 && near(rows[0].y, words.y) && near(rows[2].y + rows[2].h, words.y + words.h), "a ruled list fills the height of its box");
  same([await style(".is-ruled li", "border-top-width"), await style(".is-ruled li + li", "border-top-style"), await style(".is-ruled li", "background-color", "::before")], ["0px", "solid", GREEN], "a ruled list has a line between its rows, none above the first, and a green mark on each");
  await noViolations(page, "slide view: words beside a photograph");
  await snap(page, "drawing-photograph");

  await goTo(page, "slidedraw1");
  const [[mark], [between], [upright], [arrow], numbered, [list]] = await places(["[data-object=d13mark001]", "[data-object=d13line001]", "[data-object=d13upright]", "[data-object=d13arrow01]", "[data-object=d13rows001] li", "[data-object=d13rows001]"]);
  ok(near(mark.w, 48) && near(mark.h, 48) && near(between.h, 2) && near(upright.w, 2) && near(upright.h, 464), "marks and lines are drawn at the size they are given");
  same([await style("[data-object=d13mark001]", "border-top-style"), await style("[data-object=d13mark003]", "border-top-style")], ["solid", "dashed"], "a step still to come has a dashed outline");
  // A browser leaves the angle out when the dashes run downwards, its usual direction.
  const dashes = [await style("[data-object=d13line002]", "background-image"), await style("[data-object=d13upright]", "background-image")];
  ok(dashes[0].startsWith("repeating-linear-gradient(90deg") && /^repeating-linear-gradient\((180deg|rgb)/.test(dashes[1]), `a dashed line runs along its own length (${dashes.map(value => value.slice(0, 40)).join(" / ")})`);
  const middle = await page.locator("[data-object=d13mark002]").evaluate(node => { const box = node.getBoundingClientRect(), words = document.createRange(); words.selectNodeContents(node); const text = words.getBoundingClientRect(); return [text.x + text.width / 2 - box.x - box.width / 2, text.y + text.height / 2 - box.y - box.height / 2]; });
  ok(middle.every(off => Math.abs(off) < 3), `a mark's words sit in its middle (${middle.map(Math.round)})`);
  same([await style("[data-object=d13arrow01]", "clip-path"), await style("[data-object=d13arrow01]", "clip-path", "::after")], ["none", "polygon(0px 0px, 100% 0px, 50% 100%)"], "an arrow with a thickness is a thin shaft with a head, pointing the way it is told");
  ok(near(arrow.w, 48), "an arrow keeps its box");
  same(await page.locator("[data-object=d13rows001] ol").getAttribute("start"), "2", "a numbered list says the number it starts at");
  ok(numbered.length === 2 && near(numbered[0].y, list.y) && near(numbered[1].y + numbered[1].h, list.y + list.h), "numbered rows fill the height of their box");
  same([await style("[data-object=d13figure1]", "color"), await style("[data-object=d13rows001]", "color")], [NAVY, "rgb(36, 63, 82)"], "a large figure takes the colour of headings, and body text does not");
  ok(await page.locator("[data-object=d13path001] .shape-words").evaluate(node => getComputedStyle(node).display) === "none", "on the slide a drawing's description is not shown beside it");
  same(await page.locator("[data-object=d13path001]").evaluate(node => [node.getAttribute("role"), node.getAttribute("aria-label").startsWith("Three steps in a row.")]), ["img", true], "a drawing says what it shows to a screen reader");
  await noViolations(page, "slide view: drawing");
  await snap(page, "drawing-shapes");

  // Fields of colour: words on them keep to the title's margin, and their rows are ruled in the field's own colours.
  const wordsAt = selector => page.locator(selector).first().evaluate(node => { const words = document.createRange(); words.selectNodeContents(node); return (words.getBoundingClientRect().x - node.closest(".stage").getBoundingClientRect().x) / (node.closest(".stage").getBoundingClientRect().width / 1280); });
  await goTo(page, "slidenavy1");
  const [[field], fieldRows, [beside]] = await places([".o-shape", ".o-shape.is-ruled > p, .o-shape.is-ruled li", ".o-picture"]);
  ok(near(field.x, 0) && near(field.y, 112) && near(field.h, 608) && near(beside.x, field.w) && near(beside.x + beside.w, 1280), "words on navy and their photograph fill the slide under the title bar");
  // An outline is drawn in whole pixels, so the words can sit part of a pixel off.
  const margins = [await wordsAt(".o-title"), await wordsAt(".o-shape > p")];
  ok(margins.every(at => Math.abs(at - 80) < 2), `words on a field that starts at the slide's edge line up with the title (${margins.map(Math.round)})`);
  ok(fieldRows.length === 3 && fieldRows.every((row, i) => !i || near(row.y, fieldRows[i - 1].y + fieldRows[i - 1].h)) && fieldRows[0].y - field.y < 40 && field.y + field.h - fieldRows[2].y - fieldRows[2].h < 40, "ruled rows fill the height of their field");
  same([await style(".o-shape.is-ruled li", "background-color", "::before"), await style(".o-shape.is-ruled li + li", "border-top-color")], [WHITE, "rgba(255, 255, 255, 0.32)"], "on navy the marks and the lines between rows are white");
  await noViolations(page, "slide view: words on navy");
  await snap(page, "field-words-on-navy");

  await goTo(page, "slidehow01");
  same(await page.locator(".p-heading, .p-subheading").evaluateAll(nodes => nodes.map(node => node.tagName)), ["H2", "H3"], "under a heading, a subheading is one level down");

  await goTo(page, "slidelist1");
  same([await style(".is-ruled li", "background-color", "::before"), await style(".is-ruled li", "border-top-style", "::before")], ["rgba(0, 0, 0, 0)", "solid"], "a list of things to do has an open box before each row");
  ok((await page.locator(".is-ruled li").first().evaluate(node => parseFloat(getComputedStyle(node, "::before").width) / (node.closest(".stage").getBoundingClientRect().width / 1280))) >= 28, "the box is large enough to read as one to tick");
  same(await style("[data-object=t15words01]", "color"), NAVY, "words of 36 units or more take the colour of headings");
  const parted = await page.locator("[data-object=t15words01]").evaluate(node => {
    const walk = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    while (walk.nextNode() && !walk.currentNode.data.includes("co-worker")) { /* the next piece of text */ }
    const word = document.createRange(), from = walk.currentNode.data.indexOf("co-worker");
    word.setStart(walk.currentNode, from);
    word.setEnd(walk.currentNode, from + "co-worker".length);
    const at = [], width = node.style.getPropertyValue("--w");
    for (let w = 704; w >= 300; w -= 6) {
      node.style.setProperty("--w", String(w));
      if (new Set([...word.getClientRects()].map(line => Math.round(line.top))).size > 1) at.push(w);
    }
    node.style.setProperty("--w", width);
    return at;
  });
  same(parted, [], "a short word with a hyphen in it is never parted at the end of a line");
  await noViolations(page, "slide view: photograph beside a list");
  await snap(page, "field-photo-and-list");

  for (const [slide, name] of [["slideacro1", "photo-across"], ["slidehalf1", "two-halves"], ["slidekeyp1", "key-point"], ["slidestat1", "statement"]]) {
    await goTo(page, slide);
    if (name === "key-point") ok(Math.abs(await leading("[data-object=k18point01]") - 1.2) < 0.01, "words as large as a heading are set with their lines as close as a heading's");
    if (name === "statement") ok(Math.abs(await leading("[data-object=s19figur01]") - 1.08) < 0.01, "words of 72 units or more are set closer still");
    if (name === "two-halves") ok((await places([".o-shape"]))[0].every((half, i) => near(half.x, 640 * i) && near(half.w, 640) && near(half.h, 608)), "two halves fill the slide");
    if (name === "two-halves") {
      const [[...halves], [...rows], [...words]] = await places([".o-shape.is-ruled", ".o-shape.is-ruled > *", ".o-shape.is-ruled .row-words"]);
      ok(halves.length === 2 && words[3].h > words[1].h + 10 && near(rows[0].h, rows[2].h) && near(rows[1].y, rows[3].y) && near(words[0].y, words[2].y) && near(words[1].y, words[3].y), `ruled rows side by side line up: their lines and the first line of their words are at one height, whatever the words take (${words.map(row => `${Math.round(row.y)} and ${Math.round(row.h)} high`)})`);
    }
    if (name === "key-point") {
      const [rows, words] = await places([".o-shape.is-ruled li", ".o-shape.is-ruled .row-words"]);
      ok(words[1].h > words[0].h + 10 && near(rows[0].h - words[0].h, rows[1].h - words[1].h), `each ruled row keeps the same room around its words, however many lines they take (${rows.map((row, i) => Math.round(row.h - words[i].h))})`);
    }
    if (name === "two-halves") same(await page.locator(".p-subheading").evaluateAll(nodes => nodes.map(node => node.tagName)), ["H2", "H2"], "where a slide has no headings, its subheadings are the first level, so no level is skipped");
    if (name === "key-point") same([await style(".o-shape.is-ruled ol > li", "color", "::before"), await page.locator(".o-shape.is-ruled ol").getAttribute("start")], [NAVY, "2"], "numbers on a light field are navy, and go on from a chosen number");
    if (name === "statement") ok((await style("[data-object=s19figur01]", "font-size").then(parseFloat)) / (await page.locator(".stage").evaluate(node => node.getBoundingClientRect().width / 1280)) > 239, "a figure can be a third of the slide tall");
    await noViolations(page, `slide view: ${name}`);
    await snap(page, `field-${name}`);
  }

  await goTo(page, "slideclip1");
  const labels = await page.locator(".o-button").evaluateAll(nodes => nodes.map(node => { const look = getComputedStyle(node); return [node.dataset.object, Math.round(parseFloat(look.fontSize) / (node.closest(".stage").getBoundingClientRect().width / 1280)), look.textAlign]; }));
  same(labels.filter(([id]) => id !== "v9nextbtn1"), [["v9hearbtn1", 28, "center"], ["v9triedbt1", 40, "left"]], "a button of 110 units or more is a place to press, with its label set large at the left");

  // A practice slide says so in its title bar, for the eye; the question says the same words for everyone.
  await goTo(page, "slidechoo1");
  const [[tag], [bar]] = await places([".practice-tag", ".o-title"]);
  same([await page.locator(".practice-tag").innerText(), await page.locator(".practice-tag").getAttribute("aria-hidden")], ["Optional practice", "true"], "a practice slide is labelled in its title bar");
  ok(tag.y >= bar.y && tag.y + tag.h <= bar.y + bar.h, "the label stays inside the title bar");
  ok(await page.locator(".o-title").evaluate((node, left) => { const words = document.createRange(); words.selectNodeContents(node); return words.getBoundingClientRect().right <= left; }, await page.locator(".practice-tag").evaluate(node => node.getBoundingClientRect().left)), "the title keeps clear of the label");

  same(problems, [], "drawing: no errors");
  await context.close();
}

/**
 * The column a phone shows: the slide's own title bar, colours, photographs and drawings, one under the other from edge
 * to edge, with the sizes of its words in proportion. Nothing leaves a gap, and nothing is a box that is not one.
 */
async function columnChecks(address) {
  const { context, page, problems } = await open({ viewport: { width: 390, height: 844 } });
  await page.goto(address);
  await begin(page);
  const { style } = ruler(page);
  /** Where each thing the column shows sits, in pixels from the stage's corner, in the order it is read. */
  const column = () => page.locator(".stage").evaluate(stage => {
    const at = stage.getBoundingClientRect();
    return [...stage.children].filter(node => getComputedStyle(node).display !== "none" && !node.matches(".is-heard")).map(node => {
      const box = node.getBoundingClientRect(), look = getComputedStyle(node);
      return { id: node.dataset.object ?? node.className, x: box.x - at.x, y: box.y - at.y, w: box.width, h: box.height, foot: box.bottom - at.y, colour: look.backgroundColor, words: look.color, size: parseFloat(look.fontSize) };
    });
  });
  const wide = part => near(part.x, 0) && near(part.w, 390);
  /** Each part starts where the one before it ends. */
  const joined = parts => parts.every((part, i) => !i || part.y <= parts[i - 1].foot + 0.6);

  // The title keeps its bar, and a drawing is drawn again as wide as the column allows.
  await goTo(page, "slidedraw1");
  let parts = await column();
  same(parts.map(part => part.id), ["d13title01", "d13path001", "d13rows001", "d13figure1"], "in a column a drawing's loose lines and marks are left out");
  ok(wide(parts[0]) && near(parts[0].y, 0), "in a column the title bar runs from edge to edge, at the top");
  same([parts[0].colour, parts[0].words, await style(".o-title", "border-bottom-width")], [GREEN, WHITE, "0px"], "in a column the title is white on its green bar, with no lime rule");
  ok(parts.every(wide) && joined(parts), "in a column every part runs from edge to edge, and nothing leaves a gap");
  const drawing = page.locator("[data-object=d13path001]");
  const drawn = await drawing.evaluate(node => {
    const box = node.getBoundingClientRect(), marks = [...node.querySelectorAll(".figure > .shape-circle")].map(mark => ({ box: mark.getBoundingClientRect(), size: parseFloat(getComputedStyle(mark).fontSize), text: mark.innerText.trim(), dashed: getComputedStyle(mark).borderTopStyle }));
    return { marks: marks.map(({ box, ...rest }) => ({ ...rest, w: Math.round(box.width), h: Math.round(box.height), x: Math.round(box.x), y: Math.round(box.y) })), left: box.left, right: box.right, height: box.height, ids: node.querySelectorAll(".figure [id], .figure [data-object]").length, hidden: node.querySelector(".figure")?.getAttribute("aria-hidden") };
  });
  same(drawn.marks.map(mark => [mark.text, mark.dashed, mark.w === mark.h, mark.size >= 13.5]), [["1", "solid", true, true], ["2", "solid", true, true], ["3", "dashed", true, true]], "in a column a drawing is drawn again, with words large enough to read");
  ok(drawn.marks[0].x >= 8 && drawn.marks[2].x + drawn.marks[2].w <= 382 && drawn.marks[0].x < drawn.marks[1].x && drawn.marks.every(mark => mark.y === drawn.marks[0].y), "the drawing keeps its shape, inside the column");
  same([await drawing.getAttribute("role"), await drawing.getAttribute("aria-label"), await drawing.locator(".shape-words").isVisible(), drawn.hidden, drawn.ids], ["img", "Three steps in a row. Step 1 is done, step 2 is under way, and step 3 is still to come.", false, "true", 0], "a screen reader hears the drawing's description, once");
  const body = parseFloat(await style("[data-object=d13rows001] li", "font-size"));
  ok(body >= 18 && parts[3].size > body * 1.5, `in a column a large figure is still large (${parts[3].size} beside ${body})`);
  const [first, second] = await page.locator("[data-object=d13rows001] li").evaluateAll(nodes => nodes.map(node => [getComputedStyle(node).borderTopStyle === "solid" ? parseFloat(getComputedStyle(node).borderTopWidth) : 0, getComputedStyle(node, "::before").content]));
  ok(first[0] === 0 && second[0] > 0 && second[1].includes("counter"), "in a column a ruled list keeps its lines and its numbers");
  await noViolations(page, "reading view: drawing");
  await snap(page, "column-drawing");

  // Text at 200% sets the drawing's words larger, where their shapes have room for them. On the narrowest screen they
  // have none: there the drawing's description stands in its place, as a line of words.
  await page.locator("#open-settings").click();
  await page.getByLabel("200%").check();
  await page.locator("#settings .dialog-close").click();
  const grown = await drawing.locator(".figure > .shape-circle").evaluateAll(nodes => nodes.map(node => [parseFloat(getComputedStyle(node).fontSize) >= 26.9, node.scrollWidth <= node.clientWidth + 1]));
  same(grown, [[true, true], [true, true], [true, true]], "text at 200% makes a drawing's words larger too, inside their marks");
  await page.setViewportSize({ width: 320, height: 844 });
  await page.waitForFunction(() => document.querySelector("[data-object=d13path001] .shape-words").getClientRects().length > 0);
  same([await drawing.innerText(), await drawing.locator(".figure").isVisible()], ["Three steps in a row. Step 1 is done, step 2 is under way, and step 3 is still to come.", false], "a drawing whose words would be too small is its description, in words");
  same(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0, "200% text at 320 does not scroll sideways");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator("#open-settings").click();
  await page.getByLabel("100%").check();
  await page.locator("#settings .dialog-close").click();
  ok(await drawing.locator(".figure").isVisible(), "at 100% the drawing is back");

  // Fields of colour meet, as they do on the slide.
  await goTo(page, "slidehalf1");
  parts = await column();
  same(parts.map(part => part.colour), [GREEN, NAVY, LIGHT], "in a column fields keep their colours");
  ok(parts.every(wide) && joined(parts), "in a column two halves are two fields that meet");
  same(await page.locator(".o-shape").evaluateAll(nodes => nodes.map(node => getComputedStyle(node).borderRadius)), ["0px", "0px"], "a field in a column has no rounded corners");

  // A photograph is as wide as the screen, and whole.
  await goTo(page, "slideacro1");
  parts = await column();
  ok(parts.every(wide) && joined(parts), "in a column a photograph runs from edge to edge, and the field under it meets it");
  ok(await page.locator(".o-picture").evaluate(image => Math.abs(image.clientWidth / image.clientHeight - image.naturalWidth / image.naturalHeight) < 0.02), "in a column a photograph is shown whole");

  // An opening slide stays navy, with the lime rule under its title.
  await goTo(page, "slideopen1");
  same([await style(".stage", "background-color"), await style(".o-title", "color"), await style(".o-title", "background-color", "::after")], [NAVY, WHITE, LIME], "in a column an opening slide is navy, with a lime rule under its title");
  await noViolations(page, "reading view: opening photograph");
  await goTo(page, "slidestat1");
  parts = await column();
  ok(parts.find(part => part.id === "s19words01").size > body * 1.3 && parts.find(part => part.id === "s19figur01").size > parts.find(part => part.id === "s19words01").size * 1.5, "in a column a statement and its figure keep their weight");
  await goTo(page, "slidesumm1");
  same([await style(".o-title", "background-color"), await style(".o-title", "color"), await style(".o-title", "border-bottom-color"), await style(".stage", "background-color")], [NAVY, WHITE, LIME, LIGHT], "in a column a summary keeps its navy bar and its light page");
  await noViolations(page, "reading view: summary");

  // A box that stands on a field stays a box: inside the column, with its corners.
  await goTo(page, "slidelook1");
  parts = await column();
  const box = parts.find(part => part.id === "l3callout1");
  ok(box.x >= 12 && box.x + box.w <= 378 && box.colour === NAVY && parseFloat(await style("[data-object=l3callout1]", "border-top-left-radius")) > 0, "in a column a box is still a box, inside the margins");

  // Practice says that it is optional in the title bar, once, and the question is on navy from edge to edge.
  await goTo(page, "slidechoo1");
  const [bar, tag] = await column();
  ok(tag.id.includes("practice-tag") && wide(tag) && joined([bar, tag]) && tag.foot > bar.foot && tag.colour === GREEN && await page.locator(".practice-tag").innerText() === "Optional practice", "in a column practice is labelled in the title bar");
  same(await page.locator(".q-label").first().evaluate(node => [node.textContent, node.getBoundingClientRect().width <= 1, node.closest("[aria-hidden]")]), ["Optional practice", true, null], "the question says the same words for screen readers, and shows them once");
  const legend = await page.locator(".q-legend").boundingBox();
  ok(near(legend.x, 0) && near(legend.width, 390) && near(legend.y, await page.locator(".practice-tag").evaluate(node => node.getBoundingClientRect().bottom)), "in a column the question meets the title bar, from edge to edge");
  // Buttons keep their own colours. A tall one, as on a slide of choices, is a card as wide as the words.
  await goTo(page, "slidelook1");
  const button = (await column()).find(part => part.id === "l3findbtn1");
  same([await style(".o-button", "background-color"), await style(".o-button", "color"), await style(".o-button", "border-top-width")], [NAVY, WHITE, "2px"], "in a column a button still looks like a button");
  ok(button.h >= 44 && button.x >= 12 && button.x + button.w <= 378, "in a column a button is large enough to press, inside the margins");

  // Slides made up here, for what the example course has no slide for.
  await page.evaluate(() => {
    const all = window.SLIDE_COURSE.sections.flatMap(section => section.slides);
    const box = (x, y, w, h) => ({ x, y, w, h });
    const says = (text, strong) => [{ style: "body", runs: [strong ? { text, strong: true } : { text }] }];
    const field = (id, at, fill, more = {}) => ({ kind: "shape", shape: "rectangle", id, name: "Field", box: at, fill, ...more });
    const words = (id, at, text, more = {}) => ({ kind: "text", id, name: "Words", box: at, paragraphs: says(text, more.strong), size: more.size ?? 36, ...(more.align ? { align: more.align } : {}) });
    const make = (id, background, objects, read) => {
      const slide = all.find(entry => entry.id === id), title = { ...slide.objects.find(entry => entry.kind === "title"), box: box(0, 0, 1280, 112) };
      Object.assign(slide, { background, titleBar: "green-bar", panels: [], objects: [title, ...objects], order: [title.id, ...read] });
    };
    // Three tabs, from edge to edge of the slide, and words under them.
    make("slidehalf1", "light", [
      { kind: "shape", shape: "rectangle", id: "made1tabs1", name: "Tabs", box: box(80, 112, 1120, 96), description: "Tribal Consultation, Civil Rights, Labor Relations. This slide is on Tribal Consultation." },
      field("made1tab01", box(0, 112, 426, 96), "light"), words("made1name1", box(80, 136, 314, 48), "Tribal Consultation", { strong: true }),
      field("made1tab02", box(426, 112, 426, 96), "navy"), field("made1name2", box(450, 112, 402, 96), "navy", { paragraphs: says("Civil Rights"), size: 36 }),
      field("made1tab03", box(852, 112, 428, 96), "navy"), field("made1name3", box(876, 112, 402, 96), "navy", { paragraphs: says("Labor Relations"), size: 36 }),
      words("made1words", box(80, 260, 1120, 80), "In the middle of its box", { size: 40, align: "center" }),
    ], ["made1tabs1", "made1words"]);
    // One box above the ground and one under it, and four fields that fill the other half.
    make("slidekeyp1", "light", [
      field("made2earth", box(0, 360, 560, 360), "navy"),
      { kind: "shape", shape: "rectangle", id: "made2draw1", name: "Above and below", box: box(80, 176, 424, 448), description: "One box above the ground, and one under it." },
      field("made2above", box(80, 176, 424, 88), "blue", { paragraphs: says("How it shows up"), size: 40 }),
      field("made2below", box(80, 528, 424, 96), "white", { paragraphs: says("Why it exists"), size: 40 }),
      { kind: "shape", shape: "rectangle", id: "made2draw2", name: "Four fields", box: box(640, 112, 640, 608), description: "Four fields that fill half the slide." },
      ...["navy", "light", "light", "navy"].map((fill, n) => field(`made2quar${n}`, box(640 + 320 * (n % 2), 112 + 304 * Math.floor(n / 2), 320, 304), fill, { paragraphs: says(String(n + 1)), size: 96 })),
    ], ["made2draw1", "made2draw2"]);
    // Six marks in a row, two of them with a name over them.
    make("slideacro1", "white", [
      { kind: "shape", shape: "rectangle", id: "made4marks", name: "Six marks", box: box(80, 200, 1150, 150), description: "Six marks in a row. The third and the sixth are missing." },
      ...[0, 1, 2, 3, 4, 5].map(n => ({ kind: "shape", shape: "circle", id: `made4mark${n}`, name: "Mark", box: box(80 + 200 * n, 200, 150, 150), fill: "blue" })),
      ...[2, 5].map(n => words(`made4name${n}`, box(80 + 200 * n, 260, 150, 40), "Missing", { size: 24, strong: true })),
    ], ["made4marks"]);
    // Six marks again, close together, with a field over their lower halves. Two are only outlines, each with a name across it that is nearly as wide as the outline.
    make("slideclip1", "light", [
      { kind: "shape", shape: "rectangle", id: "made8marks", name: "Six marks", box: box(80, 200, 1120, 152), description: "Six marks in a row. The third and the sixth are missing." },
      ...[0, 1, 2, 3, 4, 5].map(n => ({ kind: "shape", shape: "circle", id: `made8mark${n}`, name: "Mark", box: box(80 + 191 * n, 270, 164, 164), ...(n % 3 === 2 ? { outline: "navy", stroke: 5, dashed: true } : { fill: "blue" }) })),
      ...[2, 5].map(n => words(`made8name${n}`, box(92 + 191 * n, 304, 140, 38), "Missing", { size: 26, strong: true, align: "center" })),
      field("made8field", box(0, 352, 1280, 368), "navy"),
    ], ["made8marks"]);
    // Two boxes with one word each. One of them has just enough room for its word when that is set larger, and none to spare.
    make("slidenavy1", "white", [
      { kind: "shape", shape: "rectangle", id: "made5boxes", name: "Two boxes", box: box(80, 200, 1120, 80), description: "Two weeks, and then the approval." },
      field("made5weeks", box(80, 200, 900, 80), "light", { paragraphs: says("Two weeks"), size: 24 }), field("made5final", box(1018, 200, 182, 80), "navy", { paragraphs: says("Approval", true), size: 24 }),
    ], ["made5boxes"]);
    // A title with long words, one of them with a hyphen in it.
    make("slidephot1", "white", [
      words("made7words", box(80, 200, 1120, 80), "A pre-decision meeting on accountability", { size: 40 }),
      { kind: "button", id: "made7press", name: "Button", label: "Accessible accountability", style: "primary", box: box(80, 320, 548, 200), when: [{ then: [{ do: "go-to", slide: "next" }] }] },
    ], ["made7words", "made7press"]);
    all.find(entry => entry.id === "slidesort1").objects.find(entry => entry.kind === "question").question.groups.forEach((group, i) => { group.name = ["Organizational outcome", "Vague promise"][i]; });
    all.find(entry => entry.id === "slidephot1").title = "Accountability, Communication, or a Compliance-Only Approach";
    // Three lines of one kind. The first two begin with a strong word, and the third does not.
    const line = (id, y, name, rest) => ({ ...field(id, box(80, y, 1120, 64), "navy"), size: 32, paragraphs: [{ style: "body", runs: [...(name ? [{ text: name, strong: true }] : []), { text: rest }] }] });
    make("slidelist1", "white", [
      field("made6field", box(0, 112, 1280, 608), "navy"),
      line("made6line1", 160, "Results: ", "changes in the community"), line("made6line2", 240, "Outcomes: ", "changes for the department"), line("made6line3", 320, "", "Name the groups a change touches first"),
    ], ["made6line1", "made6line2", "made6line3"]);
    // A quiet label that announces louder words, twice; and a web address that is longer than a line.
    make("slidestat1", "white", [
      field("made3half1", box(0, 112, 640, 608), "navy"), field("made3who01", box(48, 136, 568, 64), "navy", { paragraphs: says("Program manager"), size: 32 }), field("made3line1", box(48, 208, 568, 120), "navy", { paragraphs: says("“Access for all”", true), size: 52 }),
      field("made3who02", box(48, 440, 568, 64), "navy", { paragraphs: says("Community engagement specialist"), size: 32 }), field("made3line2", box(48, 512, 568, 120), "navy", { paragraphs: says("“Let’s open the briefs”", true), size: 52 }),
      { kind: "text", id: "made3link1", name: "Address", box: box(700, 200, 540, 300), size: 40, paragraphs: [{ style: "body", runs: [{ text: "See " }, { text: "creativecommons.org/licenses/by/deed/4.0", href: "https://creativecommons.org/licenses/by/4.0" }] }] },
    ], ["made3who01", "made3line1", "made3who02", "made3line2", "made3link1"]);
  });
  await goTo(page, "slidehalf1");
  parts = await column();
  same(parts.map(part => part.id), ["h17title01", "made1tabs1", "made1words"], "tabs are one drawing in a column");
  const tabs = await page.locator("[data-object=made1tabs1] .figure").evaluate(figure => {
    const edge = figure.getBoundingClientRect();
    return { x: edge.x, w: edge.width, y: edge.y, h: edge.height, words: [...figure.querySelectorAll("p")].map(node => {
      const range = document.createRange(), own = node.parentElement;
      range.selectNodeContents(node.firstChild.nodeType === 3 ? node : node.firstChild);
      const line = range.getBoundingClientRect();
      return [parseFloat(getComputedStyle(node).fontSize) >= 13.5, line.left >= edge.left + 20 && line.top >= edge.top && line.bottom <= edge.bottom && line.right <= edge.right, own.scrollHeight <= own.clientHeight + 1];
    }) };
  });
  ok(near(tabs.x, 0) && near(tabs.w, 390) && joined(parts), "fields that run across the slide run across the column too");
  ok(tabs.words.length === 3 && tabs.words.flat().every(Boolean), "tabs are as tall as their words need, at a size that can be read");
  same(await style("[data-object=made1words]", "text-align"), "left", "in a column all words start at the left");
  await noViolations(page, "reading view: tabs");
  await goTo(page, "slidekeyp1");
  parts = await column();
  const above = await page.locator("[data-object=made2draw1] .figure > .o").evaluateAll(nodes => nodes.map(node => { const box = node.getBoundingClientRect(); return { colour: getComputedStyle(node).backgroundColor, y: box.y, foot: box.bottom }; }));
  same([parts[1].colour, above.map(part => part.colour)], [LIGHT, [NAVY, BLUE, WHITE]], "a drawing stands on what is under its first corner, and a field that crosses it is drawn with it");
  ok(above[0].y > above[1].foot && above[0].foot >= above[2].foot, "the ground is under one box and behind the other, as on the slide");
  ok(near(parts[2].x, 0) && near(parts[2].w, 390) && near(await page.locator("[data-object=made2draw2] .figure").evaluate(node => node.getBoundingClientRect().width), 390), "fields that fill a drawing at the slide's edge fill the column");
  await page.setViewportSize({ width: 740, height: 900 });
  await page.waitForTimeout(200);
  const [wideFigure, wideColumn] = await page.locator("[data-object=made2draw2] .figure").evaluate(node => [node, node.closest(".stage")].map(part => { const box = part.getBoundingClientRect(); return { x: box.x, w: box.width, h: box.height }; }));
  ok(near(wideFigure.x, wideColumn.x) && near(wideFigure.w, wideColumn.w) && wideFigure.h <= 481, "in a wide column they still fill it, and are no taller than they need to be");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(200);
  await goTo(page, "slideacro1");
  const marks = page.locator("[data-object=made4marks] .figure"), textSize = async size => {
    await page.locator("#open-settings").click();
    await page.getByLabel(size).check();
    await page.locator("#settings .dialog-close").click();
  };
  const covered = await marks.evaluate(figure => {
    const names = [...figure.querySelectorAll(".o-text")].map(node => node.getBoundingClientRect()), shapes = [...figure.querySelectorAll(".shape-circle")].map(node => node.getBoundingClientRect());
    return names.map(name => shapes.filter(shape => shape.left < name.right - 1 && name.left < shape.right - 1).length);
  });
  same([await marks.isVisible(), covered], [true, [1, 1]], "a name set larger in a drawing covers nothing but what it names");
  await textSize("200%");
  same([await marks.isVisible(), await page.locator("[data-object=made4marks]").innerText()], [false, "Six marks in a row. The third and the sixth are missing."], "where it would cover the mark beside it, the drawing's description stands there instead");
  await textSize("100%");
  await goTo(page, "slideclip1");
  const outlined = page.locator("[data-object=made8marks] .figure"), paper = await context.newPage();
  /** Every colour in a part of the screen that is not `colour`. A step or two of rounding is the same colour. */
  const otherThan = async (colour, clip) => {
    const picture = (await page.screenshot({ clip })).toString("base64");
    return paper.evaluate(async ([source, wanted]) => {
      const image = new Image();
      image.src = `data:image/png;base64,${source}`;
      await image.decode();
      const canvas = Object.assign(document.createElement("canvas"), { width: image.width, height: image.height }), ink = canvas.getContext("2d");
      ink.drawImage(image, 0, 0);
      const points = ink.getImageData(0, 0, image.width, image.height).data;
      return [...new Set(Array.from({ length: points.length / 4 }, (_, i) => [...points.slice(i * 4, i * 4 + 3)]).filter(point => point.some((part, n) => Math.abs(part - wanted[n]) > 2)).map(point => `rgb(${point.join(", ")})`))];
    }, [picture, colour.match(/\d+/g).map(Number)]);
  };
  for (const width of [430, 390, 360]) {
    await page.setViewportSize({ width, height: 844 });
    await page.waitForTimeout(200);
    const foot = await outlined.evaluate(figure => figure.getBoundingClientRect().bottom);
    const names = await outlined.locator(".o-text").evaluateAll(nodes => nodes.map(node => { const box = node.getBoundingClientRect(); return { left: box.left, right: box.right, y: box.y }; }));
    for (const [i, name] of names.entries()) for (const x of [Math.floor(name.left) - 4, ...(i ? [] : [Math.ceil(name.right)])]) {
      const y = Math.ceil(name.y) + 1;
      same(await otherThan(LIGHT, { x, y, width: 4, height: Math.floor(foot) - y }), [], `${width}px: a name set larger across an outline has clear ground on both sides, down to the foot of the drawing`);
    }
  }
  await page.setViewportSize({ width: 320, height: 844 });
  await page.waitForTimeout(200);
  const beside = await outlined.locator(".shape-circle").nth(3).boundingBox();
  same(await otherThan(BLUE, { x: Math.ceil(beside.x) + 1, y: Math.floor(beside.y + beside.height / 2) - 3, width: 3, height: 2 }), [], "that ground never covers the mark next to it");
  await page.setViewportSize({ width: 390, height: 844 });
  await paper.close();
  await goTo(page, "slidenavy1");
  const boxes = page.locator("[data-object=made5boxes] .figure"), roomBeside = () => boxes.evaluate(figure => Math.min(...[...figure.querySelectorAll("p")].map(node => {
    const range = document.createRange(), own = node.closest(".o-shape").getBoundingClientRect();
    range.selectNodeContents(node);
    const line = range.getBoundingClientRect();
    return Math.min(line.left - own.left, own.right - line.right);
  })));
  for (const size of ["100%", "125%", "150%", "200%"]) {
    await textSize(size);
    ok(!(await boxes.isVisible()) || await roomBeside() >= 3, `at ${size} the words in a drawing never touch the sides of their boxes`);
  }
  await textSize("100%");
  await goTo(page, "slidephot1");
  /** The lines that words are set in, each with how far it stays inside the column. */
  const linesOf = text => page.locator(text).first().evaluate(node => {
    const column = node.closest(".stage").getBoundingClientRect(), texts = document.createTreeWalker(node, NodeFilter.SHOW_TEXT), range = document.createRange(), lines = [];
    while (texts.nextNode()) for (let i = 0; i < texts.currentNode.data.length; i++) {
      range.setStart(texts.currentNode, i);
      range.setEnd(texts.currentNode, i + 1);
      const box = range.getBoundingClientRect(), last = lines.at(-1);
      if (last && Math.abs(last.y - box.y) < box.height / 2) { last.text += texts.currentNode.data[i]; if (box.width && texts.currentNode.data[i].trim()) last.room = Math.min(last.room, column.right - box.right); } else lines.push({ y: box.y, text: texts.currentNode.data[i], room: column.right - box.right });
    }
    return lines.map(entry => [entry.text.trim(), Math.floor(entry.room)]);
  });
  ok((await linesOf(".o-title .title-words")).some(([text]) => text.includes("Compliance-Only")), "a word with a hyphen in it stays whole where the column has room for it");
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await textSize("200%");
    const cut = [...await linesOf(".o-title .title-words"), ...await linesOf("[data-object=made7words]"), ...await linesOf("[data-object=made7press]")].filter(([, room]) => room < 0);
    same(cut, [], `${width}px, text at 200%: no word runs past the column's edge, however long it is`);
    ok((await linesOf("[data-object=made7press]")).some(([text]) => text === "Accessible"), `${width}px, text at 200%: the room beside a button's words gives way before a word is parted`);
    await goTo(page, "slidesort1");
    const places = await linesOf(".q-places");
    same(places.filter(([, room]) => room < 0), [], `${width}px, text at 200%: nor out of the places of a sort question`);
    ok(places.some(([text]) => /promise$/.test(text)), `${width}px, text at 200%: and a word that has room in a place stays whole`);
    await textSize("100%");
    await goTo(page, "slidephot1");
  }
  await page.setViewportSize({ width: 390, height: 844 });
  const lined = () => page.locator(".stage > .o-shape").evaluateAll(nodes => nodes.filter(node => getComputedStyle(node).display !== "none").map(node => [node.dataset.object, getComputedStyle(node, "::before").content !== "none"]));
  await goTo(page, "slidelist1");
  same(await lined(), [["made6line1", false], ["made6line2", true], ["made6line3", true]], "lines of one kind all have a line between them, whether or not they begin with a strong word");
  await goTo(page, "slidestat1");
  const before = await lined();
  same(before, [["made3who01", false], ["made3line1", false], ["made3who02", true], ["made3line2", false]], "a line stands between one label with its words and the next, never between a label and its words");
  const address1 = await page.locator("[data-object=made3link1] a").evaluate(link => {
    const texts = document.createTreeWalker(link, NodeFilter.SHOW_TEXT), range = document.createRange(), lines = [];
    while (texts.nextNode()) {
      if (texts.currentNode.parentElement.closest(".sr-only")) continue;
      for (let i = 0; i < texts.currentNode.data.length; i++) {
        range.setStart(texts.currentNode, i);
        range.setEnd(texts.currentNode, i + 1);
        const { y } = range.getBoundingClientRect();
        if (lines.length && Math.abs(lines.at(-1).y - y) < 4) lines.at(-1).text += texts.currentNode.data[i]; else lines.push({ y, text: texts.currentNode.data[i] });
      }
    }
    return lines.map(line => line.text);
  });
  ok(address1.length > 1 && address1.slice(0, -1).every(line => line.endsWith("/")) && address1.join("") === "creativecommons.org/licenses/by/deed/4.0", `a long web address breaks after a slash (${address1.join(" | ")})`);
  same(problems, [], "column: no errors");
  await context.close();

  // Going to the column and back leaves the slide as it was.
  const large = await open();
  await large.page.goto(address);
  await begin(large.page);
  for (const id of ["slidedraw1", "slidelook1", "slidechoo1", "slidekeyp1"]) {
    await goTo(large.page, id);
    const now = () => large.page.locator(".stage").evaluate(stage => [...stage.querySelectorAll("*")].map(node => { const box = node.getBoundingClientRect(); return [node.className, ...[box.x, box.y, box.width, box.height].map(Math.round)].join(" "); }));
    const before = await now();
    await large.page.getByRole("button", { name: "Reading view", exact: true }).click();
    ok(await large.page.locator(".stage.is-reading").count() === 1, `${id}: reading view opens by choice`);
    if (id === "slidedraw1") ok(await large.page.locator("[data-object=d13path001] .figure").isVisible(), "a drawing is drawn in a wide column too");
    await large.page.getByRole("button", { name: "Slide view", exact: true }).click();
    same(await now(), before, `${id}: back in slide view, everything is where it was`);
  }
  same(large.problems, [], "column and back: no errors");
  await large.context.close();
}

/**
 * Where the lines of a few words break on the slide: into lines about as long as each other, none with a word alone in
 * the middle, and never between a word and its number.
 */
async function lineChecks(address) {
  const { context, page, problems } = await open();
  await page.goto(address);
  // The start page's summary: no word is left alone on its last line, at a computer or on a phone.
  await page.locator(".start-page .summary").evaluate(node => { node.textContent = "Bring equity into your everyday work. Use evidence and people’s experiences to make decisions that improve access."; });
  for (const width of [1440, 1024, 390]) {
    await page.setViewportSize({ width, height: 900 });
    const last = await page.locator(".start-page .summary").evaluate(node => {
      const range = document.createRange(), text = node.firstChild, tops = [...text.data.matchAll(/\S+/g)].map(word => { range.setStart(text, word.index); range.setEnd(text, word.index + word[0].length); return Math.round(range.getBoundingClientRect().top); });
      return tops.filter(top => top === tops.at(-1)).length;
    });
    ok(last > 1, `${width}px: the start page's summary leaves no word alone on its last line`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await begin(page);
  const title = "Closing the Loop: Making Equity Accountable and Measurable";
  const words = [
    ["Time, money, access, dignity, or risk", 330, 40, ["Time, money,", "access, dignity,", "or risk"]],
    ["Build in ongoing monitoring and accountability", 400, 40, ["Build in ongoing", "monitoring and", "accountability"]],
    ["What would remove it?", 440, 48, ["What would", "remove it?"]],
    ["Does it still fit Step 1?", 440, 48, ["Does it still", "fit Step 1?"]],
    ["Be specific about who gains and who pays", 460, 40, ["Be specific about", "who gains and who pays"]],
    ["Collect and break down data", 360, 44, ["Collect and", "break down data"]],
    ["Not feasible yet? Adjust the work plan or timeline.", 640, 40, ["Not feasible yet?", "Adjust the work plan or timeline."]],
    ["One plan", 280, 40, ["One plan"]],
  ];
  await page.evaluate(([entries, name]) => {
    const slide = window.SLIDE_COURSE.sections.flatMap(section => section.slides).find(entry => entry.id === "slidelist1");
    const texts = entries.map(([text, w, size], n) => ({ kind: "text", id: `t15lines${n}`, name: "Words", box: { x: 80 + 580 * (n % 2), y: 160 + 110 * Math.floor(n / 2), w, h: 200 }, size, paragraphs: [{ style: "body", runs: [{ text }] }] }));
    slide.title = name;
    const button = { kind: "button", id: "t15button", name: "Question", label: "Does it reach the cause?", style: "secondary", box: { x: 860, y: 580, w: 400, h: 120 }, when: [{ then: [{ do: "go-to", slide: "next" }] }] };
    slide.objects = [{ ...slide.objects.find(entry => entry.kind === "title"), box: { x: 0, y: 0, w: 1280, h: 152 } }, ...texts, button];
    slide.order = slide.objects.map(entry => entry.id);
    const choice = window.SLIDE_COURSE.sections.flatMap(section => section.slides).find(entry => entry.id === "slidechoo1").objects.find(entry => entry.kind === "question");
    choice.question.choices[0].text = "Say so, and either fund the data collection or change what you’ll measure.";
  }, [words, title]);
  await goTo(page, "slidelist1");
  const drawn = (which = ".title-words,.o-text p") => page.locator(which).evaluateAll(nodes => nodes.map(node => {
    const lines = [], range = document.createRange(), texts = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) for (const word of texts.currentNode.data.matchAll(/\S+/g)) {
      range.setStart(texts.currentNode, word.index);
      range.setEnd(texts.currentNode, word.index + word[0].length);
      const box = range.getBoundingClientRect(), middle = box.y + box.height / 2, last = lines.at(-1);
      if (last && Math.abs(last.middle - middle) < box.height / 2) last.words.push(word[0]); else lines.push({ middle, words: [word[0]] });
    }
    return lines.map(line => line.words.join(" "));
  }));
  const wanted = [["Closing the Loop:", "Making Equity Accountable and Measurable"], ...words.map(entry => entry[3])];
  const lines = await drawn();
  [title, ...words.map(entry => entry[0])].forEach((text, n) => same(lines[n], wanted[n], `"${text}" breaks where it reads best`));
  same(await page.locator(".title-words,.o-text p").evaluateAll(nodes => nodes.map(node => node.textContent)), [title, ...words.map(entry => entry[0])], "the words themselves are as they were written");
  same(await drawn(".o-button .label"), [["Does it reach", "the cause?"]], "a button's words break the same way");
  await page.setViewportSize({ width: 960, height: 700 });
  await page.waitForTimeout(200);
  same(await drawn(), wanted, "a smaller slide breaks its lines in the same places");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("button", { name: "Reading view" }).click();
  same(await page.locator(".line-break").count(), 0, "reading view leaves its lines to the browser");
  await page.getByRole("button", { name: "Slide view" }).click();
  same(await drawn(), wanted, "back on the slide the lines are as before");
  await goTo(page, "slidechoo1");
  same((await drawn(".q-choice label"))[0], ["Say so, and either fund the data collection", "or change what you’ll measure."], "and so do the answers of a question");
  same(problems, [], "lines: no errors");
  await context.close();
}

/**
 * How practice looks and behaves on the slide. What is asked is on navy, answers are on light blue, and what is chosen
 * turns navy. A card turns on itself. Feedback opens in the row it is about, nothing else moves, and the slide keeps
 * its view, however long the words are.
 */
async function practiceLookChecks(address) {
  const { context, page, problems } = await open();
  await page.goto(address);
  await begin(page);
  const { places, style, size } = ruler(page);
  const onStage = () => page.locator(".stage").evaluate(node => !node.classList.contains("is-reading"));
  const inside = (inner, outer) => inner.x >= outer.x - 1 && inner.y >= outer.y - 1 && inner.x + inner.w <= outer.x + outer.w + 1 && inner.y + inner.h <= outer.y + outer.h + 1;
  const same4 = (a, b) => near(a.x, b.x) && near(a.y, b.y) && near(a.w, b.w) && near(a.h, b.h);
  const turned = n => page.locator(".card-face").nth(n).evaluate(node => new DOMMatrix(getComputedStyle(node).transform).m11 < 0);

  // Cards.
  await goTo(page, "slidecard1");
  const [[cardsBox], before, fronts] = await places([".o-cards", ".card", ".card-front"]);
  ok(fronts.every((front, i) => same4(front, before[i])), "the whole card is its button");
  ok(before.every(card => near(card.h, before[0].h)) && Math.abs(before.at(-1).y + before.at(-1).h - cardsBox.y - cardsBox.h) < 12, "cards are one size and fill the height they are given");
  same([await style(".card-face", "background-color"), await style(".card-face", "color"), await style(".card-back", "color")], [NAVY, WHITE, NAVY], "a card has a navy face with white words, and navy words on its back");
  ok(await style(".card-back", "background-color") !== await style(".card-face", "background-color"), "a card's back does not look like its face");
  ok(!(await turned(0)), "a card starts with its face up");
  await page.locator(".card-front").first().click();
  const [after, backs] = await places([".card", ".card-back"]);
  ok(await turned(0) && await page.locator(".card-back").first().isVisible(), "a pressed card turns over");
  ok(same4(backs[0], after[0]), "the answer is on the back of the card, in the card's own place");
  ok(after.every((card, i) => same4(card, before[i])), "nothing else moves when a card turns");
  same([await turned(1), await page.locator(".card-back").nth(1).isVisible()], [false, false], "the other cards stay as they are");
  await noViolations(page, "slide view: a card turned over");
  await snap(page, "practice-card-turned");
  await page.locator(".card-front").first().click();
  ok(!(await turned(0)) && !(await page.locator(".card-back").first().isVisible()), "pressed again, it turns back");
  const [[words], [mark]] = await places([".card-face .label", ".card-face .viewed-mark"]);
  ok(await onStage() && before.every(card => near(card.x, before[0].x) && card.w > 500), "cards in a low box stand one under the other, on the slide");
  ok(mark.x >= words.x + words.w && inside(mark, before[0]), "on a low card \"Viewed\" stands beside the words");
  same(await style(".card-face", "transition-duration"), "0s", "with less movement asked for, a card changes sides at once");
  const moving = await open({ reducedMotion: "no-preference" });
  await moving.page.goto(address);
  await begin(moving.page);
  await goTo(moving.page, "slidecard1");
  same(await ruler(moving.page).style(".card-face", "transition-duration"), "0.45s", "otherwise it takes half a second to turn");
  await moving.context.close();

  // As the practice design places them: from edge to edge, three in a row, with an answer as long as the course has.
  await page.evaluate(back => {
    const slide = window.SLIDE_COURSE.sections.flatMap(section => section.slides).find(entry => entry.id === "slidecard1");
    slide.objects = slide.objects.filter(entry => entry.kind === "title" || entry.kind === "cards");
    const cards = slide.objects.find(entry => entry.kind === "cards");
    cards.box = { x: 0, y: 136, w: 1280, h: 584 };
    cards.cards[0].back = back;
  }, "Name the groups this change reaches, and the ones it leaves out. An average can hide both, so look at each county, language and way of asking for help before you decide.");
  await goTo(page, "slidelist1");
  await goTo(page, "slidecard1");
  const [row, [label3], [mark3]] = await places([".card", ".card-face .label", ".card-face .viewed-mark"]);
  ok(await onStage() && row.every(card => near(card.y, row[0].y) && near(card.h, row[0].h) && card.h > 400), "three cards stand side by side and fill the slide's height");
  ok(near(row[0].x, 80) && near(row.at(-1).x + row.at(-1).w, 1200), "they keep to the title's margins");
  ok(mark3.y >= label3.y + label3.h && inside(mark3, row[0]), "\"Viewed\" stands under the words");
  await page.locator(".card-front").first().click();
  ok(await turned(0) && await size(".card-back") > 27.9 && await onStage(), `a long answer is set at ${Math.round(await size(".card-back"))} units and fits its card`);
  await noViolations(page, "slide view: three cards, one turned over");
  await snap(page, "practice-cards");

  // A choice question.
  await goTo(page, "slidechoo1");
  const [[label], [object], rows, [prompt], [actions]] = await places([".q-label", ".o-question", ".q-choice", ".q-prompt", ".q-check"]);
  ok(label.w <= 2 && label.h <= 2, "the slide says \"Optional practice\" once, in its title bar");
  same([await style(".o-question", "background-color", "::before"), await style(".q-prompt", "color"), await style(".o-question", "background-color")], [NAVY, WHITE, LIGHT], "the question is on navy, and its answers are on light blue");
  ok(await size(".q-prompt") >= 28 && await size(".q-choice label") >= 26, "the question and its answers are set large");
  ok(prompt.x + prompt.w <= rows[0].x && actions.x + actions.w <= rows[0].x, "the question and its buttons are beside the answers");
  ok(rows.every(row => row.h >= 100) && near(rows[0].y - object.y, object.y + object.h - rows.at(-1).y - rows.at(-1).h), "the answers fill the height, with the same room above and below");
  await page.locator(".q-choice").first().click({ position: { x: 4, y: 4 } });
  ok(await page.locator("#choice-q6choicea1").isChecked(), "all of an answer's row can be pressed");
  same([await style(".q-choice", "background-color"), await style(".q-choice label", "color"), await style(".q-choice + .q-choice", "background-color")], [NAVY, WHITE, WHITE], "a chosen row turns navy, and the others stay white");
  await page.locator(".q-check").click();
  const [[feedback], checked, [stay]] = await places([".q-feedback:not([hidden])", ".q-choice", ".q-check"]);
  ok(inside(feedback, checked[0]) && await style(".q-feedback", "color") === WHITE, "feedback opens inside the chosen row");
  ok(same4(stay, actions) && near(checked[0].y, rows[0].y) && near(checked.at(-1).y + checked.at(-1).h, rows.at(-1).y + rows.at(-1).h), "the buttons and the edges of the answers stay where they were");
  await page.locator(".q-show").click();
  same([await onStage(), await page.locator("li[data-verdict=fits]").count(), await page.locator("li[data-verdict=not-fit]").count()], [true, 1, 1], "showing the answer keeps the slide on the stage");
  await noViolations(page, "slide view: a question answered");
  await snap(page, "practice-choice");

  // Sorting: a table with a column for each group.
  await goTo(page, "slidesort1");
  const [heads, cells, statements, [start]] = await places([".q-head", ".q-item:first-child .q-cell", ".q-item", ".q-check"]);
  same([heads.length, cells.length, statements.length], [2, 2, 3], "sorting has a column for each group and a row for each statement");
  ok(heads.every((head, i) => near(head.x + head.w / 2, cells[i].x + cells[i].w / 2)), "each group's name stands over its column");
  same([await page.locator(".q-heads").getAttribute("aria-hidden"), await page.locator(".q-cell label").first().innerText()], ["true", "Strong preparation"], "each place in a row says its group to a screen reader");
  ok(cells.every(cell => cell.w >= 130 && cell.h >= 60), "each place is large enough to press with ease");
  await page.locator(".q-item:nth-child(1) .q-cell").nth(1).click({ position: { x: 5, y: 5 } });
  await page.locator(".q-item:nth-child(2) .q-cell").nth(1).click();
  await page.locator(".q-check").click();
  same(await page.locator(".q-mark").evaluateAll(nodes => nodes.map(node => node.textContent)), ["Belongs here", "Does not fit", "", "Fits", "", ""], "after checking, each chosen place says whether it fits, and a wrong one shows where the statement belongs");
  const [sorted, [same2]] = await places([".q-item", ".q-check"]);
  ok(same4(same2, start) && near(sorted[0].y, statements[0].y) && near(sorted.at(-1).y + sorted.at(-1).h, statements.at(-1).y + statements.at(-1).h), "the table and the buttons stay where they were");
  await page.locator(".q-show").click();
  ok(await onStage(), "a sort stays on the stage after its answer is shown");
  await noViolations(page, "slide view: sorting answered");
  await snap(page, "practice-sort");

  // Long words: they are set smaller, never under 24 units, and the slide still keeps its view with every answer open.
  await page.evaluate(() => {
    const object = (id, kind = "question") => window.SLIDE_COURSE.sections.flatMap(section => section.slides).find(slide => slide.id === id).objects.find(entry => entry.kind === kind);
    // As the design places it: from edge to edge, down to the slide's foot, under a title of one line or of two.
    for (const [id, bar] of [["slidechoo1", 112], ["slidesort1", 152]]) {
      object(id, "title").box.h = bar;
      object(id).box = { x: 0, y: bar, w: 1280, h: 720 - bar };
    }
    const choices = object("slidechoo1").question.choices;
    choices[1].text = "Report the breakouts and the story behind them, note the small-number gap and how it will be filled, and define what success looks like for those groups.";
    choices[1].feedback = "Yes. That is honest evidence with its limits stated. This approach acknowledges the data's limits and addresses the disparities.";
    choices[2].text = "Leave out Deaf callers because the numbers are too small.";
    choices[2].feedback = "Small numbers still matter. Find another way to see the barrier. Excluding groups with small numbers ignores disparities.";
    choices.push({ id: "q6choiced1", text: "Only use the statewide average and mention privacy.", feedback: "Using only the average hides disparities." });
    const sort = object("slidesort1").question;
    sort.groups.push({ id: "q8groupla1", name: "The blended number" });
    sort.items = [1, 2, 3, 4, 5, 6].map(n => ({ id: `q8itemlng${n}`, text: n % 2 ? "A phone line in year two instead of keeping the current one now." : "Monitor for another year before acting.", group: "q8groupla1" }));
  });
  await goTo(page, "slidechoo1");
  const small = await size(".q-choice label");
  ok(small > 23.9 && await onStage(), `long answers are set at ${Math.round(small)} units and fit`);
  await page.locator("#choice-q6choicec1").check();
  await page.locator(".q-check").click();
  await page.locator(".q-show").click();
  await page.waitForTimeout(100);
  const [open2, inRows, [whole]] = await places([".q-feedback:not([hidden])", ".q-choice", ".o-question"]);
  ok(await onStage() && open2.length === 2 && inRows.every(row => inside(row, whole)), "with two long pieces of feedback open, every answer is still on the slide");
  await goTo(page, "slidesort1");
  await page.locator(".q-item").evaluateAll(items => items.forEach(item => item.querySelector("input").click()));
  await page.locator(".q-check").click();
  await page.waitForTimeout(100);
  const [six, [table], [button]] = await places([".q-item", ".o-question", ".q-check"]);
  ok(await onStage() && six.length === 6 && await size(".q-item-text") > 23.9, "six statements, all sorted and checked, stay on the slide");
  ok(six.every((row, i) => inside(row, table) && (!i || row.y >= six[i - 1].y + six[i - 1].h - 1)) && button.y >= six[5].y + six[5].h - 1, "no row runs into the next one or into the buttons");
  await noViolations(page, "slide view: long practice");
  await snap(page, "practice-long");
  // The rows share out the height, but short statements are still set as large as they fit.
  await page.evaluate(() => {
    const sort = window.SLIDE_COURSE.sections.flatMap(section => section.slides).find(slide => slide.id === "slidesort1").objects.find(entry => entry.kind === "question").question;
    sort.items = ["Leadership will review.", "Review as needed.", "Results review next fall."].map((text, n) => ({ id: `q8itemsht${n + 1}`, text, group: "q8groupla1" }));
  });
  await goTo(page, "slidecard1");
  await goTo(page, "slidesort1");
  ok(await size(".q-item-text") > 29.9 && await onStage(), `three short statements are set at ${Math.round(await size(".q-item-text"))} units`);

  // Practice as the builder adds it to a slide of another design, with its starter words: it fits, before and after
  // checking, and what says that it is optional keeps clear of the question.
  const blank = apply(newCourse("New"), { do: "add-slide", design: "blank" }).course;
  // At this size a group's column needs more room than on a slide of 1280, and leaves its statements less.
  await page.setViewportSize({ width: 1500, height: 1000 });
  for (const kind of ["choose-one", "true-false", "choose-all", "sort"]) {
    const added = apply(blank, { do: "add-object", slide: blank.sections[0].slides[1].id, kind }).course.sections[0].slides[1].objects[0];
    await page.evaluate(object => {
      const slide = window.SLIDE_COURSE.sections.flatMap(section => section.slides).find(slide => slide.id === "slidehow01");
      slide.objects = [...slide.objects.filter(entry => entry.kind === "title"), object];
      slide.order = slide.objects.map(entry => entry.id);
    }, added);
    await goTo(page, "slidecard1");
    await goTo(page, "slidehow01");
    ok(await onStage(), `a new ${kind} question fits its box`);
    const [[label], [prompt]] = await places([".q-label", ".q-prompt"]);
    ok(label.y + label.h <= prompt.y || prompt.x - label.x - label.w >= 16, `a new ${kind} question: "Optional practice" keeps clear of the question`);
    for (const row of await page.locator(kind === "sort" ? ".q-item" : ".q-choices").all()) await row.locator("input").last().click();
    await page.locator(".q-check").click();
    await page.waitForTimeout(100);
    ok(await onStage() && await page.locator("[data-verdict]").count() > 0, `a new ${kind} question fits after checking too`);
    if (kind === "sort") await noViolations(page, "slide view: a new sorting question");
  }
  // Words that fit in a tall window can be too many in a low one, where buttons keep their size: the slide then opens as
  // words, as it does for a learner who arrives in that window.
  await page.evaluate(({ question, ...object }) => {
    const slide = window.SLIDE_COURSE.sections.flatMap(section => section.slides).find(slide => slide.id === "slidehow01");
    const prompt = "Which of these is the best first thing to do when a new colleague asks for help with the form on the first day and nobody else is there to answer them?";
    slide.objects = [...slide.objects.filter(entry => entry.kind === "title"), { ...object, question: { ...question, prompt } }];
    slide.order = slide.objects.map(entry => entry.id);
  }, apply(blank, { do: "add-object", slide: blank.sections[0].slides[1].id, kind: "choose-one" }).course.sections[0].slides[1].objects[0]);
  await goTo(page, "slidecard1");
  await goTo(page, "slidehow01");
  await page.waitForTimeout(100);
  ok(await onStage(), "a long question fits a tall window");
  await page.setViewportSize({ width: 1500, height: 560 });
  await page.waitForTimeout(300);
  ok(!(await onStage()) && !(await page.locator("#open-contents").isHidden()), "when the window gets too low for it, the slide opens as words");
  await context.close();

  // The same practice where the slide is read as a column: the same colours, and a card still turns in its own place.
  const narrow = await open({ viewport: { width: 390, height: 844 } });
  await narrow.page.goto(address);
  await begin(narrow.page);
  const phone = ruler(narrow.page);
  await goTo(narrow.page, "slidecard1");
  const [phoneCards] = await phone.places([".card"]);
  await narrow.page.locator(".card-front").first().click();
  const [phoneAfter, phoneBacks] = await phone.places([".card", ".card-back"]);
  ok(phoneAfter.every((card, i) => same4(card, phoneCards[i])) && same4(phoneBacks[0], phoneAfter[0]), "in reading view a card turns in its own place, and nothing moves");
  await noViolations(narrow.page, "reading view: a card turned over");
  await goTo(narrow.page, "slidesort1");
  ok(await narrow.page.locator(".q-heads").isHidden() && (await narrow.page.locator(".q-cell label").first().boundingBox()).width > 40, "in reading view each group's name is on its own button");
  await narrow.page.locator(".q-cell").nth(1).click();
  await narrow.page.locator(".q-check").click();
  same(await narrow.page.locator(".q-feedback:not([hidden])").innerText(), "Does not fit. It belongs in Strong preparation. Naming a gap is part of good preparation.", "in reading view the verdict is a line of words under the statement");
  same([await phone.style(".q-legend", "background-color"), await phone.style(".q-prompt", "color")], [NAVY, WHITE], "in reading view the question is on navy too");
  same([...problems, ...narrow.problems], [], "practice: no errors");
  await narrow.context.close();
}

/**
 * The focus ring of what has the focus now: how far a box around it that clips (its object, its panel or the slide)
 * would cut into the ring, in pixels. The ring is on the control, or on the row or the place that holds it.
 */
const ringNow = view => view.locator("body").evaluate(() => {
  const active = document.activeElement, stage = active?.closest(".stage");
  if (!stage || active.id === "slide-title") return null;
  // Inside a video's own controls the browser draws its own ring.
  if (active.tagName === "VIDEO" && !active.matches(":focus-visible")) return null;
  const said = (active.getAttribute("aria-label") ?? active.labels?.[0]?.textContent ?? active.textContent).trim().replace(/\s+/g, " ").slice(0, 40);
  const what = `${active.tagName.toLowerCase()} "${said}" in ${active.closest("[data-object]")?.className ?? "a panel"}`;
  const ringed = node => { const look = getComputedStyle(node); return look.outlineStyle !== "none" && parseFloat(look.outlineWidth) > 0; };
  let node = active;
  while (node !== stage && !ringed(node)) node = node.parentElement;
  if (node === stage) return { what, ring: false };
  const look = getComputedStyle(node), out = Math.max(0, parseFloat(look.outlineOffset) + parseFloat(look.outlineWidth)), box = node.getBoundingClientRect();
  let cut = 0, by = "";
  for (let around = node.parentElement; around && around !== document.body; around = around.parentElement) {
    const { overflowX, overflowY, clipPath } = getComputedStyle(around);
    if (overflowX === "visible" && overflowY === "visible" && clipPath === "none") continue;
    const edge = around.getBoundingClientRect(), left = edge.left + around.clientLeft, top = edge.top + around.clientTop;
    const here = Math.max(left - (box.left - out), top - (box.top - out), box.right + out - (left + around.clientWidth), box.bottom + out - (top + around.clientHeight));
    if (here > cut) { cut = here; by = around.className; }
  }
  return { what, ring: true, cut: Math.round(cut * 10) / 10, by };
});

/**
 * The whole focus ring shows on every control of every slide, on the stage and in its panels and dialogs, at a usual
 * size and at the smallest the stage is drawn: no box around a control cuts into it.
 */
async function ringChecks(address) {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 900, height: 700 }]) {
    const { context, page, problems } = await open({ viewport });
    await page.goto(address);
    await begin(page);
    const seen = [], cut = [];
    /** Tabs on from where the focus is, for as long as it stays in the slide or in the panel `within` names. */
    const tabThrough = async within => {
      for (let n = 0; n < 60; n++) {
        await page.keyboard.press("Tab");
        if (!(await page.evaluate(selector => Boolean(document.activeElement?.closest(selector)), within))) return;
        const now = await ringNow(page);
        if (!now) continue;
        seen.push(now.what);
        if (!now.ring) cut.push(`${now.what} shows no ring`);
        else if (now.cut > 0.5) cut.push(`${now.what} loses ${now.cut} px of its ring to ${now.by}`);
      }
    };
    for (const slide of slides) {
      await page.locator(`.stage[data-slide="${slide.id}"]`).waitFor();
      ok(await page.locator(".stage").evaluate(node => !node.classList.contains("is-reading")), `${viewport.width}px: slide ${slides.indexOf(slide) + 1} is on the stage`);
      await tabThrough(".stage");
      for (const panel of slide.panels) {
        const opener = slide.objects.find(object => object.kind === "button" && object.when.some(rule => rule.then.some(action => action.do === "show-panel" && action.panel === panel.id)));
        await page.locator(`[data-object="${opener.id}"]`).focus();
        await page.keyboard.press("Enter");
        await tabThrough(`[data-panel="${panel.id}"]`);
        await page.keyboard.press("Escape");
        if (await page.locator(`[data-panel="${panel.id}"]`).isVisible()) await page.locator(`[data-close="${panel.id}"]`).click();
      }
      await page.locator("#next").click();
    }
    same(cut, [], `${viewport.width}px: the whole ring shows on every control of every slide`);
    for (const [what, part] of [["the button that checks an answer", 'button "Check my answer"'], ["a card", 'button "Who is affected?'], ["a link in a slide's words", 'a "'], ["a choice", 'input "After the plan is final"'], ["a control in a panel", 'button "Close"']]) {
      ok(seen.some(entry => entry.startsWith(part)), `${viewport.width}px: the ring of ${what} was looked at (${seen.length} controls)`);
    }
    same(problems, [], `${viewport.width}px: focus rings: no errors`);
    await context.close();
  }
}

/** Words that run past their box still open reading view, so nothing is lost or lies over something else. */
async function overflowChecks(address) {
  const { context, page, problems } = await open();
  await page.goto(address);
  await begin(page);
  // A panel is the size it is given, its line included: a picture or a field that fills it brings no scroll bar.
  const home = slides.find(slide => slide.panels.some(panel => panel.id === "l3panel001"));
  const area = await page.evaluate(id => {
    const [panel] = window.SLIDE_COURSE.sections.flatMap(section => section.slides).find(slide => slide.id === id).panels;
    panel.objects[0].box = { ...panel.area };
    return panel.area;
  }, home.id);
  await goTo(page, home.id);
  await page.locator("[data-object=l3openpnl1]").click();
  const filled = await page.locator("[data-panel=l3panel001]").evaluate(node => {
    const box = node.querySelector("[data-object]").getBoundingClientRect(), stage = node.closest(".stage").getBoundingClientRect(), unit = stage.width / 1280;
    return { more: [node.scrollWidth - node.clientWidth, node.scrollHeight - node.clientHeight], at: [(box.x - stage.x) / unit, (box.y - stage.y) / unit, box.width / unit, box.height / unit].map(Math.round) };
  });
  same(filled, { more: [0, 0], at: [area.x, area.y, area.w, area.h] }, "an object that fills its panel is where the course puts it, and leaves the panel nothing to scroll");
  const long = "These words are far too many for the box they were given, so the slide is read as a column instead. ".repeat(12);
  // The card's words are only a little too long: they would still end inside the slide, but not inside their card.
  await page.evaluate(({ words, back }) => {
    const slide = id => window.SLIDE_COURSE.sections.flatMap(section => section.slides).find(entry => entry.id === id);
    slide("slidehow01").objects.find(object => object.kind === "text").paragraphs[0].runs = [{ text: words }];
    slide("slidecard1").objects.find(object => object.kind === "cards").cards[0].back = back;
    slide("slidechoo1").objects.find(object => object.kind === "question").question.prompt = words;
    slide("slidechal1").objects.find(object => object.kind === "question").question.choices[0].text = words;
    slide("slidesort1").objects.find(object => object.kind === "question").question.items[0].text = words;
  }, { words: long, back: "An answer a little too long for a card this small. ".repeat(3).trim() });
  for (const [id, what] of [["slidehow01", "a text"], ["slidecard1", "a card's back"], ["slidechoo1", "a question"], ["slidechal1", "a choice"], ["slidesort1", "a statement to sort"]]) {
    await goTo(page, id);
    await page.waitForFunction(() => document.querySelector(".stage").classList.contains("is-reading"), undefined, { timeout: 3000 }).catch(() => undefined);
    ok(await page.locator(".stage").evaluate(node => node.classList.contains("is-reading")), `${what} with too many words opens reading view`);
  }
  same(problems, [], "too many words: no errors");
  await context.close();

  // Until the course's own letters arrive the browser shows others, here much wider ones. Words that fit in the course's letters keep the slide.
  const slow = await open();
  await slow.page.route("**/sans.woff2", async route => { await new Promise(done => setTimeout(done, 900)); await route.continue(); });
  await slow.page.route("**/index.html", async route => {
    const response = await route.fetch();
    const body = (await response.text()).replace("<html ", '<html data-preview="" data-start="slidelist1" ')
      .replace("</head>", '<style>@font-face{font-family:Arial;src:local("Liberation Sans"),local("Arial"),local("DejaVu Sans");size-adjust:140%}</style></head>');
    await route.fulfill({ response, body });
  });
  await slow.page.addInitScript(() => {
    let course;
    Object.defineProperty(window, "SLIDE_COURSE", { get: () => course, set: value => {
      const slide = value.sections.flatMap(section => section.slides).find(entry => entry.id === "slidelist1");
      const text = "Read the plan with a co-worker it affects, and write down what you change before you send it on.";
      slide.objects = [slide.objects[0], { kind: "text", id: "t15words01", name: "Words", box: { x: 80, y: 144, w: 616, h: 176 }, size: 36, paragraphs: [{ style: "body", runs: [{ text }] }] }];
      slide.order = slide.objects.map(entry => entry.id);
      course = value;
    } });
  });
  await slow.page.goto(address, { waitUntil: "commit" });
  await slow.page.locator('.stage[data-slide="slidelist1"]').waitFor();
  const wide = await slow.page.evaluate(() => {
    const stage = document.querySelector(".stage"), words = stage.querySelector(".o-text"), column = stage.classList.contains("is-reading");
    return { letters: document.fonts.status, past: column ? Infinity : words.scrollHeight - words.clientHeight };
  });
  ok(wide.letters === "loading" && wide.past > 2, `before the course's letters arrive the words run past their box (${wide.past} px)`);
  await slow.page.evaluate(() => document.fonts.ready);
  await slow.page.waitForTimeout(300);
  ok(await slow.page.locator(".stage").evaluate(node => !node.classList.contains("is-reading") && node.querySelector(".o-text").scrollHeight <= node.querySelector(".o-text").clientHeight + 2), "once they arrive the words fit, and the slide is still a slide");
  same(slow.problems, [], "slow letters: no errors");
  await slow.context.close();
}

/** Narration: no sound until the learner chooses it; captions under the slide; timed objects follow the sentences. */
async function narrationChecks(name, address) {
  const { context, page, problems } = await open();
  await page.goto(address);
  await page.evaluate(() => { window.played = 0; document.addEventListener("play", () => window.played++, true); });
  await begin(page);
  await page.waitForTimeout(800);
  same(await page.evaluate(() => [window.played, document.querySelector("audio").paused]), [0, true], `${name}: no sound until the learner chooses it`);
  same(await page.locator("#caption-band").innerText(), "", `${name}: no caption before the recording starts`);
  await goTo(page, "slidehow01");
  same(await page.locator(".is-waiting").count(), 0, `${name}: every object shows when narration has not played`);
  await page.locator("#play").click();
  await page.waitForFunction(() => document.querySelector("audio").currentTime > 0.3);
  same(await page.locator("[data-cue].is-waiting").evaluateAll(nodes => nodes.map(node => node.dataset.object)), ["h2numbers1", "h2quote001"], `${name}: timed objects wait for their sentence`);
  ok(await page.locator("#show-everything").isVisible(), `${name}: Show everything now is offered`);
  ok((await page.locator("#caption-band").innerText()).startsWith("Each slide shows one idea"), `${name}: the caption under the slide follows the recording`);
  const [slideBox, bandBox] = [await page.locator(".frame").boundingBox(), await page.locator("#caption-band").boundingBox()];
  ok(bandBox.y >= slideBox.y + slideBox.height - 1, `${name}: the caption band sits below the slide, never over it`);
  await page.locator("#play").click();
  await page.waitForFunction(() => document.querySelector("audio").paused);
  await page.waitForTimeout(100);
  same(await page.locator(".is-waiting").count(), 0, `${name}: every object shows when narration is paused`);
  await page.locator("#position").evaluate(input => { input.value = "4"; input.dispatchEvent(new Event("input", { bubbles: true })); });
  await page.locator("#play").click();
  await page.waitForFunction(() => document.querySelector("audio").currentTime > 4.2);
  same(await page.locator("[data-cue].is-waiting").evaluateAll(nodes => nodes.map(node => node.dataset.object)), ["h2quote001"], `${name}: the second sentence brings its object`);
  ok((await page.locator("#caption-band").innerText()).startsWith("Use Next and Previous"), `${name}: the caption moves with the recording`);
  ok(/^0:0\d of 0:1\d$/.test(await page.locator("#position").getAttribute("aria-valuetext")), `${name}: the position is read as times`);
  await page.locator("#show-everything").click();
  await page.waitForTimeout(100);
  same(await page.locator(".is-waiting").count(), 0, `${name}: Show everything now shows everything`);
  await page.locator("#play").click();
  await page.locator("#open-slide-text").click();
  const { script, note = "" } = file.course.sections[0].slides[1].narration;
  same(await page.locator("#slide-text .dialog-body").innerText().then(text => text.replace(/\s+/g, " ").trim()), `${script} ${note}`.replace(/\s+/g, " ").trim(), `${name}: Slide text shows the whole script and its note`);
  await page.keyboard.press("Escape");
  same(problems, [], `${name}: no errors`);
  await context.close();

  // Begin with narration: the first slide speaks at once.
  const second = await open();
  await second.page.goto(address);
  await begin(second.page, "Begin with narration");
  await second.page.waitForFunction(() => document.querySelector("audio").currentTime > 0.2);
  ok(await second.page.locator("#play").innerText() === "Pause narration", `${name}: Begin with narration plays the first slide`);
  await second.context.close();
}

/** A web copy keeps the learner's place and viewed slides in the browser. */
async function webSavingCheck(address) {
  const { context, page } = await open();
  await page.goto(address);
  await begin(page);
  for (let n = 1; n < 4; n++) await page.locator("#next").click();
  await page.locator(`.stage[data-slide="${slides[3].id}"]`).waitFor();
  await page.reload();
  same(await page.locator(".resume p").innerText(), welcomeBack(slides[3]), "a web copy offers to continue");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator(`.stage[data-slide="${slides[3].id}"]`).waitFor();
  await page.locator("#open-contents").click();
  same(await page.locator("#contents .contents-item").evaluateAll(items => items.map(item => item.textContent.includes("Viewed"))), slides.map((_, n) => n < 4), "Contents shows the viewed slides");
  same(await page.locator('#contents [aria-current="page"]').getAttribute("data-contents"), slides[3].id, "Contents marks the current slide");
  await context.close();
}

/** The SCORM package in the stand-in learning system. */
async function scormChecks() {
  const { context, page, problems } = await open();
  await page.addInitScript(() => {
    if (window !== window.top || location.protocol === "about:") return;
    let real;
    const calls = JSON.parse(sessionStorage.getItem("calls") || "[]");
    Object.defineProperty(window, "API", { get: () => real, set: api => {
      real = Object.fromEntries(Object.entries(api).map(([name, f]) => [name, (...args) => { calls.push([name, ...args]); sessionStorage.setItem("calls", JSON.stringify(calls)); return f(...args); }]));
    } });
  });
  const frame = () => page.frameLocator("#sco");
  const kept = () => page.evaluate(() => JSON.parse(localStorage.getItem("cmi12")));
  await page.goto(`${http}/lms/index.html?strict=1`);
  await frame().locator("#exit-course").waitFor();
  same((await kept())["cmi.core.lesson_status"], "incomplete", "SCORM: incomplete at launch");
  await begin(frame());
  // Every main slide except the last, through Contents, never the extra slide.
  for (const slide of main.slice(0, -1)) {
    await goTo(frame(), slide.id);
    same((await kept())["cmi.core.lesson_location"], slide.id, `SCORM: the place is the slide's id (${slide.id})`);
    same((await kept())["cmi.core.lesson_status"], "incomplete", `SCORM: still incomplete at ${slide.id}`);
  }
  // Leave by the button, come back to the same place.
  await frame().getByRole("button", { name: "Exit course" }).click();
  await frame().getByRole("heading", { name: "Your progress is saved" }).waitFor();
  same((await kept())["cmi.core.exit"], "suspend", "SCORM: kept on leaving");
  await page.reload();
  const last = main.at(-2);
  same(await frame().locator(".resume p").innerText(), welcomeBack(last), "SCORM: offers to continue");
  await frame().getByRole("button", { name: "Continue" }).click();
  await goTo(frame(), main.at(-1).id);
  same((await kept())["cmi.core.lesson_status"], "completed", "SCORM: completed with the last main slide, without the extra slide");
  const record = await kept();
  const data = record["cmi.suspend_data"];
  ok(data.length < 4096, "SCORM: the kept data is under 4,096 characters");
  same(Object.keys(JSON.parse(data)).filter(key => !["v", "seen", "marks", "places"].includes(key)), [], "SCORM: only viewed slides, marks and places are kept");
  for (const id of [...file.course.values.map(value => value.id), "q6choicea1", "q6choiceb1"]) ok(!data.includes(id), `SCORM: ${id} is not kept`);
  const calls = await page.evaluate(() => JSON.parse(sessionStorage.getItem("calls") || "[]"));
  same(calls.filter(([, name]) => /cmi\.core\.score|cmi\.interactions|cmi\.objectives/.test(name ?? "")), [], "SCORM: no score, interactions or objectives");
  same(problems, [], "SCORM: no errors and no outside requests");
  await context.close();

  // A course opened outside a learning system says nothing is being recorded.
  const lone = await open();
  await lone.page.goto(`${http}/lms/course/index.html`);
  await lone.page.locator("#copy-notice").waitFor();
  ok((await lone.page.locator("#copy-notice").innerText()).startsWith("The learning system is not recording your progress"), "SCORM: the notice shows when no learning system answers");
  await lone.context.close();
}

try {
  await keyboardChecks("file", `${fileUrl}/web/index.html`);
  await keyboardChecks("http", `${http}/web/index.html`);
  for (const width of [320, 390, 640]) await readingChecks(width, `${http}/web/index.html`);
  await textSizeCheck(`${http}/web/index.html`);
  await accessibilityChecks(`${http}/web/index.html`);
  await practiceChecks(`${http}/web/index.html`);
  await drawingChecks(`${http}/web/index.html`);
  await columnChecks(`${http}/web/index.html`);
  await lineChecks(`${http}/web/index.html`);
  await practiceLookChecks(`${http}/web/index.html`);
  await ringChecks(`${http}/web/index.html`);
  await overflowChecks(`${http}/web/index.html`);
  await narrationChecks("file", `${fileUrl}/web/index.html`);
  await narrationChecks("http", `${http}/web/index.html`);
  await webSavingCheck(`${http}/web/index.html`);
  await downloadChecks("file", `${fileUrl}/web/index.html`);
  await downloadChecks("http", `${http}/web/index.html`);
  await scormChecks();
  console.log(`Slide player: ${checks} checks passed for ${file.course.title} (${slides.length} slides).`);
} finally {
  await browser.close();
  server.close();
  rmSync(work, { recursive: true, force: true });
}
