/**
 * Measures how wide each character of the course font is, so build.ts can fit words to their boxes without a browser.
 * Run once, and again only if the font file or the storyboard's characters change:
 *
 *   PLAYWRIGHT=/path/to/node_modules/playwright node scripts/slides/toolkit/measure-font.mjs
 *
 * Writes scripts/slides/toolkit/font-widths.json: for each weight used on slides, the advance of each character at a
 * font size of 1000 units. Playwright is not part of the application; give its place when it is not found.
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "../../..");
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT || "playwright");

const board = join(root, "docs/slide-courses/toolkit-storyboard");
let text = " ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,:;!?()[]/-–—'\"‘’“”&%+·…";
for (const name of readdirSync(board)) if (name.endsWith(".json")) text += readFileSync(join(board, name), "utf8");
const characters = [...new Set([...text])].filter(c => c >= " ").sort();

const font = `data:font/woff2;base64,${readFileSync(join(root, "public/equity-toolkit-player/sans.woff2")).toString("base64")}`;
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.setContent(`<style>@font-face{font-family:DSD;src:url(${font}) format("woff2");font-weight:100 1000}</style><p style="font-family:DSD">x</p>`);
  const widths = await page.evaluate(async list => {
    await document.fonts.load("400 100px DSD");
    await document.fonts.load("600 100px DSD");
    await document.fonts.load("700 100px DSD");
    await document.fonts.ready;
    const context = document.createElement("canvas").getContext("2d");
    const out = {};
    for (const weight of [400, 600, 700]) {
      context.font = `${weight} 1000px DSD, Arial, sans-serif`;
      out[weight] = Object.fromEntries(list.map(c => [c, Math.round(context.measureText(c).width)]));
    }
    return out;
  }, characters);
  writeFileSync(join(here, "font-widths.json"), `${JSON.stringify(widths)}\n`);
  console.log(`Measured ${characters.length} characters at three weights.`);
} finally {
  await browser.close();
}
