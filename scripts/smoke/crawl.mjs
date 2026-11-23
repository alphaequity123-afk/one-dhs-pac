#!/usr/bin/env node
/**
 * Site health crawl (owner decision 2026-11-22). Reads pages only; never submits forms or calls Ask.
 * Follows same-site links from the home page, the menu, the footer and the site map, then checks:
 *   - every page answers 200 (and redirects stay on this site),
 *   - no page shows an error or "unavailable" message in place of its content (silent failures),
 *   - images, audio, video and downloads linked from pages answer,
 *   - staff-facing text has no system language.
 *
 *   node scripts/smoke/crawl.mjs <base-url> <out.json> [--max 700]
 */
import { writeFileSync } from "node:fs";

const [base, out] = process.argv.slice(2);
const max = Number(process.argv[process.argv.indexOf("--max") + 1]) || 700;
if (!base || !out) { console.error("usage: crawl.mjs <base-url> <out.json>"); process.exit(2); }
const origin = new URL(base).origin;

/** Long families of similar pages are sampled so the crawl finishes; every family still gets checked. */
const FAMILY_CAP = [[/^\/r\//, 60], [/^\/learn\/leadership\/styles\//, 20], [/^\/minnesota-communities\/[^/]+$/, 45], [/^\/courses\//, 30], [/^\/learning\//, 20], [/^\/library\?/, 10], [/^\/learn\?/, 12], [/^\/calendar#/, 0], [/^\/practice\/disability\//, 20], [/^\/learn\/leadership\/courses\//, 15], [/^\/areas\//, 25], [/^\/community-outreach\//, 30]];
const SKIP = [/^\/api\//, /^\/_next\//, /^\/manage/, /^\/consultant/, /^\/owner/, /\/sign-?in/, /^\/login/, /^\/logout/];
const ERROR_TEXT = [/\bUnavailable\b/, /This page could not be found/i, /Application error/i, /Something went wrong/i, /could not be (?:loaded|completed|opened)/i, /Internal Server Error/i, /\bundefined\b(?! behavior)/, /\bNaN\b/, /\[object Object\]/];
const SYSTEM_LANGUAGE = [/\bknowledge base\b/i, /\bthis is (?:an )?optional\b/i, /\bnothing (?:is|will be) (?:saved|stored|recorded)\b/i, /\bvoluntary participation\b/i, /\bno scores?\b/i, /\bsubmit(?:ted)? to the system\b/i];

const seen = new Map();
const famCount = new Map();
const queue = [];
const assets = new Map();
const pages = [];

function enqueue(href, from) {
  let url;
  // Relative links resolve against the page they appear on, not the site root.
  try { url = new URL(href, from && from !== "start" ? origin + from : base); } catch { return; }
  if (url.origin !== origin) return;
  url.hash = "";
  const key = url.pathname + url.search;
  if (seen.has(key) || SKIP.some(re => re.test(url.pathname))) return;
  if (/\.(?:png|jpe?g|webp|gif|svg|mp3|mp4|m4a|wav|webm|pdf|docx|xlsx|pptx|vtt|json|txt|css|js|ico)$/i.test(url.pathname)) { if (!assets.has(key)) assets.set(key, from); return; }
  const family = FAMILY_CAP.find(([re]) => re.test(key));
  if (family) { const n = famCount.get(family[0]) ?? 0; if (n >= family[1]) return; famCount.set(family[0], n + 1); }
  seen.set(key, from);
  queue.push(key);
}

const text = html => html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;|&#160;/g, " ").replace(/&amp;/g, "&").replace(/&#x27;|&#39;/g, "'").replace(/\s+/g, " ");
const mainText = html => { const m = html.match(/<main[\s\S]*?<\/main>/i); return text(m ? m[0] : html); };

async function visit(key) {
  const started = Date.now();
  let response, html = "";
  try {
    response = await fetch(origin + key, { redirect: "manual", headers: { "user-agent": "pac-site-health/1.0" } });
    if (response.status >= 300 && response.status < 400) {
      const to = new URL(response.headers.get("location") ?? "/", origin + key);
      const offSite = to.origin !== origin;
      pages.push({ path: key, status: response.status, redirect: to.href, offSite, from: seen.get(key) });
      if (!offSite) enqueue(to.pathname + to.search, key);
      return;
    }
    html = await response.text();
  } catch (error) { pages.push({ path: key, status: 0, error: String(error), from: seen.get(key) }); return; }
  const body = mainText(html);
  const problems = ERROR_TEXT.filter(re => re.test(body)).map(re => String(re));
  const language = SYSTEM_LANGUAGE.filter(re => re.test(body)).map(re => String(re));
  pages.push({ path: key, status: response.status, ms: Date.now() - started, words: body.split(" ").length, problems, language, from: seen.get(key) });
  for (const m of html.matchAll(/\s(?:href|src)="([^"#][^"]*)"/g)) enqueue(m[1].replace(/&amp;/g, "&"), key);
  for (const m of html.matchAll(/\ssrcset="([^"]+)"/g)) { const first = m[1].split(",")[0].trim().split(" ")[0]; if (first) enqueue(first.replace(/&amp;/g, "&"), key); }
}

for (const start of ["/", "/site-map", "/learn", "/library", "/learn/leadership", "/work", "/ask", "/calendar", "/user-guide", "/audio-library", "/areas", "/start", "/minnesota-communities", "/practice/disability", "/learn?browse=all", "/library?q=access", "/learn?view=task", "/learn?view=role", "/learn?view=topic"]) enqueue(start, "start");
let active = 0;
await new Promise(resolve => {
  const pump = () => {
    while (active < 6 && queue.length && pages.length + active < max) {
      const key = queue.shift(); active++;
      visit(key).finally(() => { active--; process.stdout.write(`\r${pages.length} pages, ${queue.length} queued   `); pump(); });
    }
    if (!active && (!queue.length || pages.length >= max)) resolve();
  };
  pump();
});

const assetResults = [];
const assetKeys = [...assets.keys()].filter(k => !/^\/_next\//.test(k)).slice(0, 400);
for (let i = 0; i < assetKeys.length; i += 8) {
  await Promise.all(assetKeys.slice(i, i + 8).map(async key => {
    try {
      const r = await fetch(origin + key, { method: "GET", headers: { range: "bytes=0-0", "user-agent": "pac-site-health/1.0" }, redirect: "follow" });
      await r.body?.cancel();
      if (r.status >= 400) assetResults.push({ path: key, status: r.status, from: assets.get(key) });
    } catch (error) { assetResults.push({ path: key, status: 0, error: String(error), from: assets.get(key) }); }
  }));
}

const broken = pages.filter(p => p.status === 0 || p.status >= 400);
const offSite = pages.filter(p => p.offSite);
const silent = pages.filter(p => p.problems?.length);
const language = pages.filter(p => p.language?.length);
const summary = { base, ranAt: new Date().toISOString(), pages: pages.length, broken: broken.length, offSiteRedirects: offSite.length, silentFailures: silent.length, systemLanguage: language.length, assetsChecked: assetKeys.length, brokenAssets: assetResults.length, slowPages: pages.filter(p => p.ms > 4000).length };
writeFileSync(out, JSON.stringify({ summary, broken, offSite, silent, language, brokenAssets: assetResults, pages }, null, 2));
console.log("\n" + JSON.stringify(summary, null, 2));
