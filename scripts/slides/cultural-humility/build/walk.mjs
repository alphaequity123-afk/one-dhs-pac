// Walks the published web copy of the course in a real browser, opened from disk with no server.
//   node walk.mjs <web folder> <course.slides.json> mouse            every slide, every button, every panel, every branch (1440 wide)
//   node walk.mjs <web folder> <course.slides.json> keyboard         keyboard only: the course, every choice of the all-staff practice, the first decision of each other role
//   node walk.mjs <web folder> <course.slides.json> reading <width>  reading view: every word of every slide and panel, and no sideways scroll
//   node walk.mjs <web folder> <course.slides.json> axe              axe on a sample of each slide kind at 1440, 768 and 390
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
const { chromium } = createRequire(import.meta.url)("/opt/node-tools/node_modules/playwright");
const [folder, file, mode, widthArg] = process.argv.slice(2);
const course = JSON.parse(readFileSync(file, "utf8")).course;
const slides = course.sections.flatMap(s => s.slides);
const byId = new Map(slides.map(s => [s.id, s]));
const media = new Map(course.media.map(m => [m.id, m]));
const storyboard = JSON.parse(readFileSync(new URL("./storyboard.json", import.meta.url), "utf8"));
const kindOf = new Map(storyboard.map(s => [s.id, s.kind]));
const keyOf = new Map(storyboard.map(s => [s.id, s.key]));

const problems = [];
const problem = text => { problems.push(text); console.log("PROBLEM", text); };
const norm = t => t.replace(/\s+/g, " ").trim();
const paraText = p => p.runs.map(r => r.text).join("");
const actions = b => b.when.flatMap(w => w.then);
const opens = b => actions(b).find(a => a.do === "show-panel")?.panel;
const goes = b => actions(b).find(a => a.do === "go-to")?.slide;
const buttonsOf = objects => objects.filter(o => o.kind === "button");

const browser = await chromium.launch();
async function open(width, height = 900) {
  const context = await browser.newContext({ viewport: { width, height } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  // axe reads the style sheets itself; from a file on disk the browser refuses that request and logs it. It is not the course's error.
  page.on("console", m => { if (m.type() === "error" && !/Access to XMLHttpRequest|net::ERR_FAILED/.test(m.text())) errors.push(m.text()); });
  await page.goto(pathToFileURL(`${folder}/index.html`).href);
  await page.locator("#slide-title").waitFor();
  return { page, errors, context };
}
const begin = async page => { await page.locator("[data-start]").last().click(); await page.locator(".stage").waitFor(); };
const at = async (page, id) => page.locator(`.stage[data-slide="${id}"]`).waitFor({ timeout: 15000 });
async function jump(page, id) {
  await page.locator("#open-contents").click();
  await page.locator(`#contents [data-contents="${id}"]`).click();
  await at(page, id);
}
const sideways = page => page.evaluate(() => document.scrollingElement.scrollWidth - document.scrollingElement.clientWidth);
const stageText = page => page.locator(".stage").evaluate(n => n.innerText.replace(/\s+/g, " ").trim());
const closeOpenPanels = async page => {
  for (let k = 0; k < 4; k++) {
    const open = page.locator(".stage .panel:not([hidden]) .panel-close");
    if (await open.count()) await open.last().click(); else break;
  }
};
/** Checks the words and pictures of a slide or panel are shown. */
async function shown(page, scope, objects, where) {
  const text = norm(await scope.evaluate(n => n.innerText));
  for (const o of objects) {
    if (o.kind === "text") for (const p of o.paragraphs) { if (!text.includes(norm(paraText(p)))) problem(`${where}: words not shown: ${paraText(p).slice(0, 60)}`); }
    if (o.kind === "button" && !text.includes(norm(o.label))) problem(`${where}: button not shown: ${o.label}`);
    if (o.kind === "picture") {
      const info = await page.locator(`img[data-object="${o.id}"]`).evaluate(async img => { await img.decode().catch(() => {}); return { ok: img.complete && img.naturalWidth > 0, alt: img.alt }; }).catch(() => null);
      const item = media.get(o.media);
      if (!info || !info.ok) problem(`${where}: picture did not load`);
      else if (info.alt !== (item.alt ?? "")) problem(`${where}: picture description differs`);
    }
  }
}

// ------------------------------------------------------------------------------------------------------------------
if (mode === "mouse" || mode === "reading") {
  const width = mode === "mouse" ? 1440 : Number(widthArg || 390);
  const { page, errors } = await open(width, mode === "mouse" ? 900 : 844);
  await begin(page);
  let clicked = 0, panels = 0, branches = 0, closes = 0;
  // FROM and TO (slide numbers) walk part of the course, so a run cut short by the machine can be taken up again.
  const from = Number(process.env.FROM || 1) - 1, to = Math.min(slides.length, Number(process.env.TO || slides.length)) - 1;
  if (from > 0) await jump(page, slides[from].id);
  for (let n = from; n <= to; n++) {
    const slide = slides[n], where = `slide ${n + 1} (${slide.title})`;
    await at(page, slide.id);
    await page.waitForTimeout(50);
    const state = await page.evaluate(() => ({ reading: document.querySelector(".stage").classList.contains("is-reading"), count: document.querySelector("#slide-count").innerText, title: document.querySelector("#slide-title").innerText }));
    if (mode === "mouse" && state.reading) problem(`${where}: fell into reading view`);
    if (mode === "reading" && !state.reading) problem(`${where}: not in reading view at ${width}`);
    if (state.count !== `Slide ${n + 1} of ${slides.length}`) problem(`${where}: counter says ${state.count}`);
    if (norm(state.title) !== norm(slide.title)) problem(`${where}: title shown is ${state.title}`);
    const sw = await sideways(page); if (sw > 1) problem(`${where}: sideways scroll of ${sw}px`);
    await shown(page, page.locator(".stage"), slide.objects, where);
    for (const b of buttonsOf(slide.objects)) {
      let button = b, chain = 0;
      while (button) {
        const target = opens(button), to = goes(button);
        await page.locator(`[data-object="${button.id}"]`).click(); clicked++;
        if (target) {
          const panel = slide.panels.find(p => p.id === target), node = page.locator(`[data-panel="${target}"]`);
          await node.waitFor({ state: "visible", timeout: 5000 }); panels++; chain++;
          const heading = norm(await node.locator(".panel-heading").innerText());
          if (heading !== norm(panel.heading)) problem(`${where}: panel heading is ${heading}`);
          await shown(page, node, panel.objects, `${where} / ${panel.name}`);
          const sw2 = await sideways(page); if (sw2 > 1) problem(`${where} / ${panel.name}: sideways scroll of ${sw2}px`);
          if (mode === "mouse" && await page.locator(".stage").evaluate(s => s.classList.contains("is-reading"))) problem(`${where} / ${panel.name}: fell into reading view`);
          button = buttonsOf(panel.objects)[0];
          if (mode === "reading" && button && goes(button)) button = null;         // in the reading pass the branch itself is not followed
        } else if (to) {
          const expected = to === "next" ? slides[n + 1].id : to === "previous" ? slides[n - 1].id : to;
          await at(page, expected).catch(() => problem(`${where}: “${button.label}” did not reach ${byId.get(expected)?.title}`)); branches++;
          await jump(page, slide.id);
          button = null;
        } else { problem(`${where}: button “${button.label}” does nothing`); button = null; }
      }
      // the first panel of a slide: Close hides it and focus goes back to the button that opened it
      if (opens(b) && b === buttonsOf(slide.objects)[0]) {
        await closeOpenPanels(page);
        await page.locator(`[data-object="${b.id}"]`).click();
        await page.locator(`[data-panel="${opens(b)}"] .panel-close`).click(); closes++;
        const back = await page.evaluate(() => document.activeElement?.dataset.object ?? "");
        if (back !== b.id) problem(`${where}: after Close, focus is not on “${b.label}”`);
        if (await page.locator(`[data-panel="${opens(b)}"]`).isVisible()) problem(`${where}: Close left the panel open`);
      }
      await closeOpenPanels(page);
    }
    if (n > from && n % 10 === 1) {         // Previous, now and then
      await page.locator("#previous").click(); await at(page, slides[n - 1].id); await page.locator("#next").click(); await at(page, slide.id);
    }
    if (n < to) await page.locator("#next").click();
  }
  let end = "";
  if (to === slides.length - 1) { await page.locator("#next").click(); end = norm(await page.locator("#slide-title").innerText()); }   // the end of the course
  console.log("RESULT " + JSON.stringify({ mode, width, from: from + 1, to: to + 1, slides: to - from + 1, clicked, panels, branches, closes, end, errors: errors.length, problems: problems.length }));
  if (errors.length) console.log(errors.slice(0, 5));
}

// ------------------------------------------------------------------------------------------------------------------
if (mode === "keyboard") {
  const { page, errors } = await open(1440);
  const focus = () => page.evaluate(() => { const a = document.activeElement; return a ? { id: a.id, object: a.dataset.object ?? "", start: a.dataset.start ?? "", contents: a.dataset.contents ?? "", inPanel: a.closest(".panel")?.dataset.panel ?? "", tag: a.tagName, cls: a.className } : null; });
  let presses = 0;
  /** Presses Tab until the wanted control has focus. */
  async function tabTo(test, what, limit = 260) {
    for (let i = 0; i < limit; i++) { await page.keyboard.press("Tab"); presses++; const f = await focus(); if (f && test(f)) return true; }
    problem(`keyboard: could not reach ${what} with Tab`); return false;
  }
  const press = async key => { await page.keyboard.press(key); presses++; };
  const next = async id => { await tabTo(f => f.id === "next", "Next"); await press("Enter"); await at(page, id); };
  async function jumpByKeys(id) {
    await tabTo(f => f.id === "open-contents", "Contents"); await press("Enter");
    await tabTo(f => f.contents === id, `the Contents entry for ${byId.get(id).title}`, 420); await press("Enter"); await at(page, id);
  }
  /** Opens every choice of a slide by keyboard. Follows the branch of `follow` (an index), closing the others with Esc. */
  async function choices(slide, follow, where) {
    const list = buttonsOf(slide.objects).filter(b => opens(b));
    let opened = 0, arrived = null;
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (!await tabTo(f => f.object === b.id, `“${b.label}” on ${where}`)) continue;
      await press(i % 2 ? " " : "Enter");
      let button = b, panelId = opens(b);
      while (panelId) {
        const node = page.locator(`[data-panel="${panelId}"]`);
        await node.waitFor({ state: "visible", timeout: 5000 }); opened++;
        const f = await focus(); if (f.inPanel !== panelId) problem(`${where}: focus did not move into the panel ${panelId}`);
        const panel = slide.panels.find(p => p.id === panelId); button = buttonsOf(panel.objects)[0];
        if (!await tabTo(f2 => f2.object === button.id, `“${button.label}” in a panel on ${where}`, 12)) break;
        panelId = opens(button);
        if (panelId) await press("Enter");
      }
      if (i === follow && goes(button)) {
        const to = goes(button), expected = to === "next" ? slides[slides.indexOf(slide) + 1].id : to;
        await press("Enter"); await at(page, expected); arrived = expected;
        break;                                  // the slide has been left
      } else {
        // Esc closes the open panels, one at a time, and focus returns to the choice
        for (let k = 0; k < 4 && await page.locator(".stage .panel:not([hidden])").count(); k++) await press("Escape");
        if (await page.locator(".stage .panel:not([hidden])").count()) problem(`${where}: Esc did not close the panels`);
        const f = await focus(); if (f.object !== b.id) problem(`${where}: after Esc, focus is not back on “${b.label}”`);
      }
    }
    return { opened, arrived };
  }
  await tabTo(f => f.start !== "", "Begin"); await press("Enter"); await page.locator(".stage").waitFor();
  let walked = 0, opened = 0, followed = 0;
  // 1. The course by keyboard: slides 1 to the last slide of the course, with every choice of every check and of the all-staff practice.
  const last = slides.findLastIndex(s => !s.extra);
  for (let n = 0; n <= last; n++) {
    const slide = slides[n], where = `slide ${n + 1} (${slide.title})`;
    await at(page, slide.id); walked++;
    const f0 = await focus(); if (f0.id !== "slide-title") problem(`${where}: focus is not on the slide title on arrival`);
    const kind = kindOf.get(slide.id);
    if (kind === "check" || kind === "practice-decision") {
      const list = buttonsOf(slide.objects).filter(b => opens(b));
      const r = await choices(slide, kind === "practice-decision" ? list.length - 1 : -1, where); opened += r.opened;
      if (r.arrived) { followed++; if (r.arrived !== slides[n + 1]?.id) await jumpByKeys(slides[n + 1].id); continue; }
    } else if (kind === "menu" || kind === "chooser" || kind === "practice-week") {
      // every button can be reached; the first one is followed and we come back
      for (const b of buttonsOf(slide.objects)) await tabTo(f => f.object === b.id, `“${b.label}” on ${where}`);
      const b = buttonsOf(slide.objects)[0];
      await tabTo(f => f.object === b.id, `“${b.label}”`); await press("Enter"); await at(page, goes(b)); followed++;
      await jumpByKeys(slide.id);
    }
    if (n < last) await next(slides[n + 1].id);
  }
  // 2. The first decision of every other role, reached from the second chooser by keyboard.
  const chooser2 = slides.find(s => kindOf.get(s.id) === "chooser" && s.extra);
  let roles = 0;
  for (const b of buttonsOf(chooser2.objects)) {
    await jumpByKeys(chooser2.id);
    await tabTo(f => f.object === b.id, `“${b.label}” on the role chooser`); await press("Enter");
    let n = slides.findIndex(s => s.id === goes(b)); await at(page, slides[n].id);
    while (kindOf.get(slides[n].id) !== "practice-decision") { n++; await next(slides[n].id); walked++; }
    const r = await choices(slides[n], 0, `slide ${n + 1} (${slides[n].title})`); opened += r.opened; if (r.arrived) followed++; else problem(`${b.label}: the first decision's branch was not followed`);
    roles++;
  }
  // 3. Finish: the last slide of the course, then the end page.
  await jumpByKeys(slides[last].id); await tabTo(f => f.id === "next", "Next"); await press("Enter");
  const more = await page.locator(`.stage[data-slide="${slides[last + 1].id}"]`).count();
  console.log(`keyboard only: ${walked} slides walked, ${opened} panels opened, ${followed} branches followed, first decision of ${roles} other roles, ${presses} key presses; after the last course slide Next goes to ${more ? "the optional practice chooser" : "the end page"}; page errors: ${errors.length}; problems: ${problems.length}`);
  if (errors.length) console.log(errors.slice(0, 5));
}

// ------------------------------------------------------------------------------------------------------------------
if (mode === "axe") {
  const axe = readFileSync(new URL("./axe.min.js", import.meta.url), "utf8");
  const firstOf = kind => slides.find(s => kindOf.get(s.id) === kind);
  const kinds = ["title", "content", "menu", "scene", "check", "reflect", "chooser", "practice-role", "practice-background", "practice-situation", "practice-decision", "practice-practiced", "practice-week", "action-plan", "sources"];
  let runs = 0, total = 0;
  for (const width of [1440, 768, 390]) {
    const { page, errors } = await open(width, width === 1440 ? 900 : 1000);
    await page.addScriptTag({ content: axe });
    const run = async what => {
      const result = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] } })).violations.map(v => `${v.id} (${v.impact}): ${v.nodes.length} · ${v.nodes[0].target.join(" ")} · ${v.nodes[0].failureSummary?.split("\n")[1] ?? ""}`));
      runs++; total += result.length;
      for (const v of result) problem(`axe at ${width}, ${what}: ${v}`);
      const sw = await sideways(page); if (sw > 1) problem(`${what} at ${width}: sideways scroll of ${sw}px`);
    };
    await run("start page");
    await begin(page);
    for (const kind of kinds) {
      const slide = firstOf(kind);
      await jump(page, slide.id); await page.waitForTimeout(80);
      await run(kind);
      const b = buttonsOf(slide.objects).find(x => opens(x));
      if (b) {
        await page.locator(`[data-object="${b.id}"]`).click(); await page.locator(`[data-panel="${opens(b)}"]`).waitFor({ state: "visible" });
        await run(`${kind} with its first panel open`);
        const second = buttonsOf(slide.panels.find(p => p.id === opens(b)).objects).find(x => opens(x));
        if (second) { await page.locator(`[data-object="${second.id}"]`).click(); await page.locator(`[data-panel="${opens(second)}"]`).waitFor({ state: "visible" }); await run(`${kind} with its coaching panel open`); }
        await closeOpenPanels(page);
      }
    }
    for (const [id, what] of [["open-contents", "Contents"], ["open-settings", "Settings"], ["open-more", "More"], ["open-slide-text", "Slide text"]]) {
      await page.locator(`#${id}`).click(); await page.waitForTimeout(120);
      await run(`${what} open`);
      await page.keyboard.press("Escape"); await page.waitForTimeout(80);
    }
    await jump(page, slides[slides.length - 1].id); await page.locator("#next").click(); await page.waitForTimeout(120);
    await run("end page");
    if (errors.length) problem(`page errors at ${width}: ${errors.slice(0, 3).join(" | ")}`);
    await page.context().close();
  }
  console.log(`axe: ${runs} pages checked at 1440, 768 and 390; violations: ${total}; problems: ${problems.length}`);
}
await browser.close();
process.exit(problems.length ? 1 : 0);
