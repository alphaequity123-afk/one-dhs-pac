// The real course, every slide of it, in the real Slide Builder on this computer: added with no window, opened, looked
// at, previewed and published. Usage: node windows-trial.ts <a folder of its own> <course file> (from desktop/tests/e2e)
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { electronPath, quit, refusingProxy, until } from "./harness.ts";
import { heading, notFound, player, program, said, saving, start, still, windowOf } from "./slides-harness.ts";

const out = resolve(process.argv[2]), zip = resolve(process.argv[3]);
rmSync(out, { recursive: true, force: true });
const data = join(out, "data"), courses = join(out, "Documents", "Slide Builder"), shots = join(out, "shots");
for (const folder of [data, join(out, "Documents"), shots]) mkdirSync(folder, { recursive: true });
writeFileSync(join(data, "settings.json"), JSON.stringify({ coursesFolder: courses }));
let last = performance.now(), wrong = 0;
const lap = (words: string) => { const now = performance.now(); console.log(`${((now - last) / 1000).toFixed(2).padStart(7)} s  ${words}`); last = performance.now(); };
const root = process.getuid?.() === 0 ? ["--no-sandbox"] : [];
const add = spawnSync(electronPath, [...root, `--user-data-dir=${data}`, program.folder, "--add-course-file", zip, join(out, "result")], { encoding: "utf8" });
lap(`added with no window: code ${add.status}, ${readFileSync(join(out, "result/add-course-file.json"), "utf8").replace(/\s+/g, " ")}`);
const watch = await refusingProxy(), run = await start({ data, courses, work: out }, watch), page = run.page;
const shot = async (name: string) => { await still(page); await page.waitForTimeout(700); await page.screenshot({ path: join(shots, `${name}.jpg`), type: "jpeg", quality: 82 }); last = performance.now(); };
lap(`the program is open: "${await heading(page)}"`);
try {
  await windowOf(run, 1280, 700);
  await page.locator("[data-course-link]").first().waitFor(); await shot("1-list");
  await page.locator("[data-course-link]").first().click(); await page.locator("[data-slide-button]").first().waitFor();
  const lessons = page.locator(".sb-section"), heads = page.locator(".sb-section-button"), words = (await heads.allTextContents()).map(one => Number(/(\d+) slides?/.exec(one)?.[1] ?? 0));
  lap(`the course is open: ${words.length} lessons, ${words.reduce((sum, one) => sum + one, 0)} slides, "${await saving(page)}"`); await shot("2-editor");
  const go = async (lesson: number, slide: number) => {
    if (await heads.nth(lesson - 1).getAttribute("aria-expanded") !== "true") await heads.nth(lesson - 1).click();
    const one = lessons.nth(lesson - 1).locator("[data-slide-button]").nth(slide - 1);
    last = performance.now(); await one.click(); await until(() => one.getAttribute("aria-current"), now => now === "true", `slide ${lesson}.${slide} is open`); await still(page);
    lap(`went to lesson ${lesson}, slide ${slide}: ${(await one.textContent() ?? "").replace(/\s+/g, " ").slice(0, 70)}`);
  };
  for (const [lesson, slide] of [[1, 4], [3, 5], [5, 20], [9, 13], [14, 16]] as const) { await go(lesson, slide); if (lesson === 5 || lesson === 9) await shot(`3-lesson-${lesson}-slide-${slide}`); }
  await page.locator("[data-preview-link]").first().click(); const frame = await player(page); lap(`the preview is open: "${(await frame.locator("main :is(h1, h2)").first().innerText()).slice(0, 80)}"`); await shot("4-preview");
  await page.locator(".sb-topbar a, .sb-topbar button").first().click(); await page.locator("[data-publish-open]").first().waitFor(); last = performance.now();
  await page.locator("[data-publish-open]").first().click(); await until(() => said(page), words => /publishing/i.test(words), "the check ran", 90000); lap(`the check ran: ${(await said(page)).slice(0, 300)}`); await shot("5-publish");
  await page.locator("[data-publish]").first().click(); const done = await until(() => said(page), now => /is published|not published|could not|cannot/i.test(now), "it is published", 200000); lap(`publishing: ${done.slice(0, 300)}`); await shot("6-published");
  const made = join(courses, "Published"); if (existsSync(made)) for (const folder of readdirSync(made)) for (const name of readdirSync(join(made, folder))) console.log("           file:", folder, "/", name, (statSync(join(made, folder, name)).size / 1048576).toFixed(1), "MB");
} catch (error) { wrong = 1; console.log("STOPPED:", error instanceof Error ? error.message.slice(0, 1500) : String(error)); await page.screenshot({ path: join(shots, "stopped.jpg"), type: "jpeg", quality: 82 }).catch(() => undefined); }
console.log("errors on the page:", JSON.stringify(run.errors).slice(0, 600)); console.log("asked for and not found:", JSON.stringify(notFound).slice(0, 400)); console.log("asked the network:", watch.asked.length, watch.asked.slice(0, 3).join(" "));
last = performance.now(); await quit(run).catch(error => { wrong = 1; console.log("closing:", String(error).slice(0, 300)); }); lap("closed"); await watch.stop();
process.exit(wrong || run.errors.length || notFound.length || watch.asked.length || add.status ? 1 : 0);
