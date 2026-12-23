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
  await begin(page);
  for (const [n, slide] of slides.entries()) {
    await page.locator(`.stage[data-slide="${slide.id}"]`).waitFor();
    ok(await page.locator(".stage").evaluate(s => s.classList.contains("is-reading")), `${width}px: slide ${n + 1} is in reading view`);
    same(await page.locator(".stage [data-object]:not(.decor)").evaluateAll(nodes => nodes.map(node => node.dataset.object)), slide.order, `${width}px: slide ${n + 1} is in reading order`);
    same(await page.locator(".stage .decor").evaluateAll(nodes => nodes.filter(node => getComputedStyle(node).display !== "none").length), 0, `${width}px: slide ${n + 1}: decorative objects are left out`);
    const small = await page.locator(".stage :is(p,li,label,button,legend,summary,select)").evaluateAll(nodes => nodes.filter(node => node.getClientRects().length && !node.closest(".sr-only,.viewed-mark") && parseFloat(getComputedStyle(node).fontSize) < 16).map(node => node.textContent.slice(0, 30)));
    same(small, [], `${width}px: slide ${n + 1}: text is at least 16 pixels`);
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
      if (await question.locator("select").count()) await question.locator("select").first().selectOption({ index: 2 });
      else await question.locator("input").first().check();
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
    await page.keyboard.press("ArrowDown");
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
    await tabTo(page, page, f => f.id === "item-q8itemone1", "the first statement's group");
    await page.keyboard.press("ArrowDown");
    same(await page.locator("#item-q8itemone1").inputValue(), "q8groupst1", `${view}: sort: a group is chosen with the arrow keys`);
    await check("sort");
    await heard("We wrote down who is missing: Fits. Naming a gap is part of good preparation.", "sort: the verdict and feedback are said");
    await tabTo(page, page, f => f.id === "item-q8itemone1", "the first statement's group", 20, "Shift+Tab");
    await page.keyboard.press("ArrowDown");
    await check("sort, changed");
    await heard("We wrote down who is missing: Does not fit. It belongs in Strong preparation.", "sort: the changed answer is checked");
    await reveal();
    await heard("The answer.", "sort: showing the answer is said");
    same(await page.locator(".o-question select").evaluateAll(nodes => nodes.map(node => node.value)), ["q8groupst1", "q8groupgp1", "q8groupst1"], `${view}: sort: every statement shows its group`);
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

/**
 * What the designs and the shapes draw, measured on the stage: a photograph across the slide or down one side of it,
 * a ruled list whose rows share the height, and lines, marks and arrows. In reading view a drawing is its description.
 */
async function drawingChecks(address) {
  const { context, page, problems } = await open();
  await page.goto(address);
  await begin(page);
  const near = (a, b) => Math.abs(a - b) < 1.5;
  /** Where things sit on the stage, in slide units. */
  const places = selectors => page.locator(".stage").evaluate((stage, wanted) => {
    const at = stage.getBoundingClientRect(), unit = at.width / 1280;
    return wanted.map(selector => [...stage.querySelectorAll(selector)].map(node => {
      const box = node.getBoundingClientRect();
      return { x: (box.x - at.x) / unit, y: (box.y - at.y) / unit, w: box.width / unit, h: box.height / unit };
    }));
  }, selectors);
  /** How far apart a text's lines are, as a share of its size. */
  const leading = selector => page.locator(selector).first().evaluate(node => { const { lineHeight, fontSize } = getComputedStyle(node); return parseFloat(lineHeight) / parseFloat(fontSize); });
  const style = (selector, name, part) => page.locator(selector).first().evaluate((node, [name, part]) => getComputedStyle(node, part).getPropertyValue(name), [name, part]);
  const NAVY = "rgb(0, 56, 101)", LIME = "rgb(120, 190, 32)", GREEN = "rgb(59, 104, 18)";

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
  const WHITE = "rgb(255, 255, 255)";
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

  // The same drawing as words, where the slide is read as a column.
  await context.close();
  const narrow = await open({ viewport: { width: 390, height: 844 } });
  await narrow.page.goto(address);
  await begin(narrow.page);
  await goTo(narrow.page, "slidedraw1");
  same(await narrow.page.locator("[data-object=d13path001]").innerText(), "Three steps in a row. Step 1 is done, step 2 is under way, and step 3 is still to come.", "in reading view a drawing is its description, in words");
  same(await narrow.page.locator(".stage [data-object]").evaluateAll(nodes => nodes.filter(node => getComputedStyle(node).display !== "none").map(node => node.dataset.object)), ["d13title01", "d13path001", "d13rows001", "d13figure1"], "in reading view a drawing's lines and marks are left out");
  await noViolations(narrow.page, "reading view: drawing");
  await goTo(narrow.page, "slidechoo1");
  ok(await narrow.page.locator(".practice-tag").isHidden(), "in reading view the question alone carries the practice label");
  same([...problems, ...narrow.problems], [], "drawing: no errors");
  await narrow.context.close();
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
  await narrationChecks("file", `${fileUrl}/web/index.html`);
  await narrationChecks("http", `${http}/web/index.html`);
  await webSavingCheck(`${http}/web/index.html`);
  await scormChecks();
  console.log(`Slide player: ${checks} checks passed for ${file.course.title} (${slides.length} slides).`);
} finally {
  await browser.close();
  server.close();
  rmSync(work, { recursive: true, force: true });
}
