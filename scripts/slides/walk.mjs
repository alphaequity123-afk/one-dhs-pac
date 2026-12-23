/**
 * Goes through a slide course as each application serves it, first slide to last, with the keyboard alone, and again on
 * a phone-sized screen. On every slide it looks for words that run past their box, pictures that did not load, errors
 * in the page, and anything that makes the page slide sideways. It keeps a small picture of every slide, on contact
 * sheets, for a person to look at.
 *
 * Usage: node scripts/slides/walk.mjs http://127.0.0.1:8080 <slug> <folder for the sheets>
 * Playwright is not part of the application: PLAYWRIGHT=/path/to/node_modules/playwright
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const [origin, slug, folder] = process.argv.slice(2);
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || "playwright");
const { course } = JSON.parse(readFileSync(`docs/slide-courses/${slug}.slides.json`, "utf8"));
const slides = course.sections.flatMap(section => section.slides);
mkdirSync(folder, { recursive: true });
const browser = await chromium.launch(), found = [];

async function walk(name, viewport, each) {
  const context = await browser.newContext({ viewport, reducedMotion: "reduce" }), page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on("pageerror", error => found.push(`${name}: ${error.message}`));
  page.on("console", message => { if (message.type() === "error") found.push(`${name}: ${message.text()}`); });
  page.on("response", response => { if (response.status() >= 400) found.push(`${name}: ${response.status()} ${response.url()}`); });
  page.on("request", request => { if (!request.url().startsWith(origin) && !/^(data|blob):/.test(request.url())) found.push(`${name}: asks another site for ${request.url()}`); });
  const answer = await page.goto(`${origin}/learn/slides/${slug}`);
  if (answer.status() !== 200) throw new Error(`${slug} answers ${answer.status()}`);
  const press = async words => {
    for (let n = 0; n < 90; n++) {
      await page.keyboard.press("Tab");
      if (await page.evaluate(wanted => wanted.includes(document.activeElement?.id || document.activeElement?.textContent.trim()), words)) return page.keyboard.press("Enter");
    }
    throw new Error(`${name}: Tab never reaches ${words[0]}`);
  };
  await page.locator("#slide-title").waitFor();
  await press(["Begin without sound", "Begin"]);
  // What the learner has chosen so far, as a button's conditions read it. Each course and each screen tries another choice.
  const chosen = Object.fromEntries((course.values ?? []).map(value => [value.id, value.start]));
  const holds = test => test === undefined || (test.all ? test.all.every(holds) : test.any ? test.any.some(holds) : test.is === "equal" ? chosen[test.value] === test.to : test.is === "not-equal" ? chosen[test.value] !== test.to : true);
  const panelOf = button => button.when.filter(rule => holds(rule.onlyIf)).flatMap(rule => rule.then).find(act => act.do === "show-panel")?.panel;
  const push = of => page.evaluate(id => { const at = document.querySelector(`[data-object="${id}"]`); (at.matches("button") ? at : at.querySelector("button")).click(); }, of);
  for (const [n, slide] of slides.entries()) {
    await page.waitForFunction(title => document.activeElement?.id === "slide-title" && document.activeElement.textContent.trim().replace(/\s+/g, " ") === title.replace(/\s+/g, " "), slide.title).catch(() => found.push(`${name}: slide ${n + 1} "${slide.title}" does not open with the focus on its title`));
    await page.waitForFunction(() => [...document.images].every(image => image.complete), null, { timeout: 8000 }).catch(() => found.push(`${name}: slide ${n + 1}: a picture did not load`));
    // Loaded is not yet drawn: a large picture is decoded first, and a slide without it would look empty on the sheet.
    await page.evaluate(async () => { await Promise.all([...document.images].map(image => image.decode().catch(() => {}))); await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))); });
    const problems = () => page.evaluate(() => {
      const out = [];
      if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`the page slides sideways (${document.documentElement.scrollWidth} in ${innerWidth})`);
      for (const image of document.images) if (image.complete && !image.naturalWidth) out.push(`a picture is broken: ${image.getAttribute("src")}`);
      const stage = document.querySelector(".stage");
      if (stage) for (const box of stage.querySelectorAll("[data-object]")) {
        if (box.closest("[hidden]") || !box.textContent.trim()) continue;
        // Where the words themselves stand, not the box's own scroll height, which also counts its painted edges.
        const place = box.getBoundingClientRect(), walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT), range = document.createRange();
        let past = 0;
        while (walker.nextNode()) {
          const parent = walker.currentNode.parentElement;
          if (!walker.currentNode.data.trim() || !parent.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || parent.closest(".visually-hidden,.sr-only,.vh")) continue;
          // Words kept for a screen reader alone stand in a box of one pixel and are not seen.
          let heard = false;
          for (let up = parent; up && up !== stage; up = up.parentElement) if (up.offsetWidth <= 1 && up.offsetHeight <= 1 && getComputedStyle(up).position === "absolute") heard = true;
          if (heard) continue;
          // Words in a list that scrolls inside its box are reached by scrolling it.
          let scrolls = false;
          for (let up = parent; up && up !== box.parentElement; up = up.parentElement) if (/auto|scroll/.test(getComputedStyle(up).overflowY) && up.scrollHeight > up.clientHeight) scrolls = true;
          if (scrolls) continue;
          range.selectNodeContents(walker.currentNode);
          for (const line of range.getClientRects()) if (line.width > 1) past = Math.max(past, line.bottom - place.bottom, line.right - place.right, place.left - line.left);
        }
        // Words nobody can see: too close in colour to what is painted right behind them.
        const channels = colour => (colour.match(/[\d.]+/g) ?? []).map(Number), light = ([r, g, b]) => [r, g, b].map(v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
        const words = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
        while (words.nextNode()) {
          const parent = words.currentNode.parentElement;
          if (!words.currentNode.data.trim() || !parent.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
          let behind = parent, back;
          for (; behind; behind = behind.parentElement) { back = channels(getComputedStyle(behind).backgroundColor); if (back.length && (back[3] ?? 1) > 0.9) break; }
          if (!behind || !behind.closest(".panel")) continue;
          const [a, b] = [light(channels(getComputedStyle(parent).color)), light(back)].sort((x, y) => y - x);
          if ((a + 0.05) / (b + 0.05) < 3) { out.push(`words too close in colour to the page: ${words.currentNode.data.trim().slice(0, 50)}`); break; }
        }
        if (past > 4) out.push(`words run past their box by ${Math.round(past)}: ${box.textContent.trim().slice(0, 60)}`);
      }
      return out;
    });
    for (const problem of await problems()) {
      found.push(`${name}: slide ${n + 1} "${slide.title}": ${problem}`);
      // A finding is kept with its picture, so a person can judge it.
      if (name === "phone") writeFileSync(join(folder, `${slug}-phone-${n + 1}.jpg`), await page.screenshot({ type: "jpeg", quality: 70, fullPage: true }));
    }
    // Every panel a button opens, page by page, on the wide screen.
    if (name === "wide") for (const button of slide.objects.filter(object => object.kind === "button")) {
      let opens = button;
      while (opens) {
        const id = panelOf(opens), panel = slide.panels.find(entry => entry.id === id);
        if (!panel) break;
        await push(opens.id);
        await page.locator(`.panel[data-panel="${id}"]`).waitFor({ state: "visible" }).catch(() => found.push(`${name}: slide ${n + 1} "${slide.title}": "${panel.name}" does not open`));
        for (const problem of await problems()) found.push(`${name}: slide ${n + 1} "${slide.title}", "${panel.name}": ${problem}`);
        panels.push(await page.locator(".stage").screenshot({ type: "jpeg", quality: 55 }));
        opens = panel.objects.find(object => object.kind === "button" && object.when.some(rule => rule.then.some(act => act.do === "show-panel")));
      }
      await page.keyboard.press("Escape");
    }
    await each?.(page, n);
    // Where a slide asks for a choice that later slides use, one is made: its button also moves on.
    const choices = slide.objects.filter(object => object.kind === "button" && object.when.some(rule => rule.then.some(act => act.do === "set-value")));
    if (!choices.length) { await press(["next"]); continue; }
    const pick = choices[([...slug].reduce((sum, letter) => sum * 3 + letter.charCodeAt(0), 0) + (name === "wide" ? 0 : 5)) % choices.length];
    for (const act of pick.when.flatMap(rule => rule.then)) if (act.do === "set-value") chosen[act.value] = act.to;
    await push(pick.id);
  }
  await page.locator("h1", { hasText: "You have reached the end" }).waitFor();
  await context.close();
}

const shots = [], panels = [];
await walk("wide", { width: 1366, height: 900 }, async (page, n) => { shots[n] = await page.locator(".stage").screenshot({ type: "jpeg", quality: 60 }); });
// SLIDES names slides to keep at full size, by course: "slug:1,8,9".
const [keep, list] = (process.env.SLIDES ?? "").split(":");
if (keep === slug) for (const n of list.split(",")) writeFileSync(join(folder, `${slug}-slide-${n}.jpg`), shots[n - 1]);
const sheet = await browser.newPage({ viewport: { width: 1600, height: 1200 } });
for (const [kind, shown] of [["", shots], ["-panels", panels]]) for (let from = 0; from < shown.length; from += 20) {
  await sheet.setContent(`<style>body{margin:8px;display:grid;grid-template-columns:repeat(4,1fr);gap:8px;font:14px Arial}img{width:100%;display:block}</style>${shown.slice(from, from + 20).map((shot, i) => `<div>${from + i + 1}<img src="data:image/jpeg;base64,${shot.toString("base64")}"></div>`).join("")}`);
  await sheet.screenshot({ path: join(folder, `${slug}${kind}-${String(from / 20 + 1).padStart(2, "0")}.jpg`), type: "jpeg", quality: 62, fullPage: true });
}
let phone;
await walk("phone", { width: 390, height: 844 }, async (page, n) => { if (n === 3) phone = await page.screenshot({ type: "jpeg", quality: 70, fullPage: true }); });
if (phone) writeFileSync(join(folder, `${slug}-phone.jpg`), phone);
await browser.close();
// Every address in the course answers. A site outside the application may turn a robot away, so only "not there" counts.
const addresses = [...new Set(JSON.stringify(course).match(/(?<="href":")[^"]+/g) ?? [])], answers = [];
await Promise.all(addresses.map(async href => {
  const inside = href.startsWith("/"), status = await fetch(inside ? origin + href : href, { redirect: "follow", signal: AbortSignal.timeout(20000) }).then(response => response.status, error => error.name);
  answers.push(`${status} ${href}`);
  if (inside ? status !== 200 : status === 404 || status === 410) found.push(`link: ${status} ${href}`);
}));
const all = [...new Set(found)];
writeFileSync(join(folder, `${slug}.txt`), `${course.title}: ${slides.length} slides, by keyboard, wide and on a phone: ${all.length} things found\n${all.join("\n")}\n${answers.map(line => `address ${line}`).join("\n")}\n`);
console.log(readFileSync(join(folder, `${slug}.txt`), "utf8"));
// The pictures in the log too, for a reader who can open the log and not the artifact.
if (process.env.SHEETS_IN_LOG) for (const name of readdirSync(folder).filter(file => file.endsWith(".jpg"))) {
  console.log(`SHEET ${name}`);
  for (const line of readFileSync(join(folder, name)).toString("base64").match(/.{1,4000}/g)) console.log(`B64 ${line}`);
}
if (all.length) process.exitCode = 1;
