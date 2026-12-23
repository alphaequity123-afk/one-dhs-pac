// The "DHS page style" copy of One DSD (owner, 2026-12-23): every tinted page, panel and card background becomes
// white, as on the DHS "Person-centered practices" page. Run after merging newer work from the live branch:
//
//   node scripts/dhs-style/white-backgrounds.mjs           rewrite the stylesheets and inline styles
//   node scripts/dhs-style/white-backgrounds.mjs --check   list what is still tinted, change nothing
//
// It changes light background colors only. Left as they are:
// - dark surfaces (header, footer, navy banners), so white words stay readable;
// - states that color helps to show: hover, focus, selected, current, right and wrong answers;
// - data colors (the county map, charts, progress bars) and the site header.
// Running it twice changes nothing the second time.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const check = process.argv.includes("--check");
const LIGHT = 0.87;
const SKIP_FILE = /(^|\/)print\.css$|public\/dhs-style\//;
const STATE = /:hover|:focus|:active|:checked|aria-(pressed|selected|current|expanded)|\.is-|\.on\b|\.(active|selected|current|chosen|correct|wrong|right|error|danger|warn|good|bad|match|status-\w+|drop\w*|over)\b|dragg|::backdrop|::-webkit|::-moz|::selection/i;
const DATA = /progress|track|meter|legend|swatch|chart|scale|bar\b|bar-|-bar|\.picture|heat|map-|equity-zone|home-zone/i;
const CHROME = /site-header|\.mast\b|\.top\b|header\.top|dhs-header|pac-mast|pac-utils|\.tools?\b|ask-link|\.brand|agency-|footer|\.bottom\b|\.toast|\.skip|\.primary|\.button|\.btn/i;
const DATA_VARS = /^--(cm-(seq|div|ink|tip|accent)|z\d|edge|zone|accent|played|green|lime|bright|dhs-green|line|rz-line)/;

function parse(color) {
  let m = /^#([0-9a-f]{3,8})$/i.exec(color);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4) h = [...h].map(c => c + c).join("");
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1 };
  }
  m = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,/]+([\d.]+%?))?\s*\)$/i.exec(color);
  return m ? { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : +m[4] } : null;
}
const lightness = c => (Math.max(c.r, c.g, c.b) + Math.min(c.r, c.g, c.b)) / 510;
const isWhite = c => c.r === 255 && c.g === 255 && c.b === 255;
/** A light color that is not already white. Transparent tints count only when they are mostly opaque. */
export const isTint = color => { const c = parse(color.trim()); return !!c && c.a > 0.5 && !isWhite(c) && lightness(c) >= LIGHT; };
const isLight = color => { const c = parse(color.trim()); return !!c && (isWhite(c) || c.a <= 0.5 && lightness(c) >= LIGHT || isTint(color)); };
const COLOR = /#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/gi;

/** The value with its tint taken out, or null when nothing changes. */
export function whiten(value) {
  const important = /\s*!important\s*$/.exec(value)?.[0] ?? "";
  const bare = important ? value.slice(0, -important.length) : value;
  if (isTint(bare)) return "#fff" + important;
  if (/^(linear|radial)-gradient\(/.test(bare.trim()) && !/var\(|color-mix|url\(/.test(bare)) {
    const colors = bare.match(COLOR) ?? [];
    if (colors.length && colors.every(isLight) && colors.some(isTint)) return "#fff" + important;
  }
  // A fallback inside var(--name, #f4f7f9).
  const fallback = bare.replace(/(var\(--[\w-]+\s*,\s*)(#[0-9a-f]{3,8})(\s*\))/gi, (all, a, c, z) => isTint(c) ? a + "#fff" + z : all);
  return fallback !== bare ? fallback + important : null;
}

/** Calls back for each declaration with the selectors around it. Comments and strings are stepped over. */
function rewrite(css, change) {
  let out = "", i = 0, start = 0;
  const stack = [];
  const declaration = text => {
    const m = /^(\s*(?:\/\*[\s\S]*?\*\/\s*)*)(-{0,2}[\w-]+)(\s*:\s*)([\s\S]*)$/.exec(text);
    if (!m) return text;
    const next = change(stack.join(" ").replace(/\/\*[\s\S]*?\*\//g, " "), m[2], m[4]);
    return next === null ? text : m[1] + m[2] + m[3] + next;
  };
  while (i < css.length) {
    const c = css[i];
    if (c === "/" && css[i + 1] === "*") { i = css.indexOf("*/", i + 2) + 2; if (i === 1) i = css.length; continue; }
    if (c === '"' || c === "'") { i++; while (i < css.length && css[i] !== c) i += css[i] === "\\" ? 2 : 1; i++; continue; }
    if (c === "(") { let depth = 1; i++; while (i < css.length && depth) { if (css[i] === "(") depth++; if (css[i] === ")") depth--; i++; } continue; }
    if (c === "{") { stack.push(css.slice(start, i)); out += css.slice(start, i + 1); start = ++i; continue; }
    if (c === ";" || c === "}") {
      out += (stack.length ? declaration(css.slice(start, i)) : css.slice(start, i)) + c;
      if (c === "}") stack.pop();
      start = ++i; continue;
    }
    i++;
  }
  return out + css.slice(start);
}

const files = pattern => execFileSync("git", ["ls-files", ...pattern], { encoding: "utf8" }).trim().split("\n").filter(Boolean);
const sheets = files(["*.css"]).filter(file => !SKIP_FILE.test(file));

// Which custom properties are backgrounds and never words: only those may turn white where they are defined.
const asBackground = new Set(), asText = new Set();
for (const file of sheets) rewrite(readFileSync(file, "utf8"), (selector, property, value) => {
  for (const [, name] of value.matchAll(/var\((--[\w-]+)/g)) {
    if (/^background/.test(property)) asBackground.add(name);
    if (property === "color" || property === "fill" || /^border/.test(property)) asText.add(name);
    if (property.startsWith("--")) asBackground.add(name);
  }
  return null;
});

let total = 0;
for (const file of sheets) {
  const before = readFileSync(file, "utf8");
  let count = 0;
  const after = rewrite(before, (selector, property, value) => {
    if (DATA.test(selector) || CHROME.test(selector)) return null;
    const custom = property.startsWith("--");
    if (custom ? DATA_VARS.test(property) || asText.has(property) || !asBackground.has(property) || /prefers-color-scheme:\s*dark/.test(selector) : !/^background(-color|-image)?$/.test(property) || STATE.test(selector)) return null;
    const next = whiten(value.trim());
    if (next !== null) count++;
    return next;
  });
  if (!count) continue;
  total += count;
  console.log(`${String(count).padStart(4)}  ${file}`);
  if (!check) writeFileSync(file, after);
}

// Inline styles in components: background: "#f4f8fa".
for (const file of files(["app/**/*.tsx", "app/*.tsx", "components/**/*.tsx", "components/*.tsx"])) {
  const before = readFileSync(file, "utf8");
  let count = 0;
  const after = before.replace(/(\bbackground(?:Color)?:\s*")(#[0-9a-fA-F]{3,8})(")/g, (all, a, color, z) => isTint(color) ? (count++, a + "#fff" + z) : all);
  if (!count) continue;
  total += count;
  console.log(`${String(count).padStart(4)}  ${file} (inline)`);
  if (!check) writeFileSync(file, after);
}
console.log(`${total} light backgrounds ${check ? "still tinted" : "made white"}`);
if (check && total) process.exitCode = 1;
