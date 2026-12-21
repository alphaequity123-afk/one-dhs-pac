#!/usr/bin/env node
/**
 * The nightly live health check (owner, 2026-12-21: "pressure-test both live sites every night and flag breakage").
 * Read-only, gentle on the site (a few requests at a time), and run by .github/workflows/live-health.yml on the
 * repository's default branch, which checks out this file from the release branch of the site it checks.
 *
 *   1. Index: /api/health/index reports a complete library index.
 *   2. Crawl: the site map and the main hubs, up to --max-pages pages (default 400): every page answers 200,
 *      no redirect loops, redirects stay on the site.
 *   3. Files: every same-site image, recording, film, caption file and document those pages link to answers, with a
 *      content type that fits (HEAD, or a one-byte ranged GET when HEAD is not enough).
 *   4. Browser: about 15 key pages in Chromium, on a desktop screen and an iPhone screen: no console errors, no
 *      page errors, nothing wider than the screen. Needs Playwright (see PLAYWRIGHT_DIR below); --no-browser skips.
 *   5. Speed: time to first byte of the key pages, three times each; fails when the 95th percentile is over
 *      --p95-ms (default 2000). Then a light burst: 10 requests at once to three pages.
 *   6. Ask: two fixed questions from the Ask evaluation set (evals/ask/golden.jsonl); each must come back answered,
 *      with sources. A source other than the expected one is noted, not failed. --ask 0 skips.
 *   7. Second address: for each --also address, the index is complete and the same build answers.
 *
 * Writes <out>/results.json (everything measured) and <out>/summary.md (a short summary). Exits 1 when a check fails.
 *
 *   node scripts/live-health/check.ts --base https://dsd.peopleaccessculture.com --out output/live-health/dsd
 *   PLAYWRIGHT_DIR=/path/with/node_modules/playwright node scripts/live-health/check.ts --base … --out …
 *
 * Nothing is signed in to and nothing is submitted except the two Ask questions. Automated browsers are not
 * counted in page visit totals (components/visit-count.tsx).
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { FAMILY_CAP, SKIP, START_PATHS } from "../smoke/crawl-scope.mjs";
// @ts-expect-error -- plain JavaScript shared with the Ask evaluation (evals/ask/run-live.mjs), without type declarations
import { compareSourcesWithTitles as compareSourcesUntyped, resolveExpectedTitles as resolveTitlesUntyped } from "../../evals/ask/expected-sources.mjs";
import { assetKind, contentTypeFits, extractLinks, percentile, redirectLoop, renderSummary, type Finding, type Report, type Section } from "./lib.ts";

type SourceComparison = { found: string[]; missing: string[]; anyFound: boolean };
const compareSourcesWithTitles = compareSourcesUntyped as (expected: string[], citations: unknown[], titles: Map<string, string>) => SourceComparison;
const resolveExpectedTitles = resolveTitlesUntyped as (base: string, entries: string[]) => Promise<Map<string, string>>;

const args = process.argv.slice(2);
const value = (name: string, fallback = "") => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] ?? fallback : fallback; };
const values = (name: string) => args.flatMap((arg, i) => (arg === `--${name}` && args[i + 1] ? [args[i + 1]] : []));
const number = (name: string, fallback: number) => { const n = Number(value(name)); return Number.isFinite(n) && value(name) !== "" ? n : fallback; };

const base = value("base").replace(/\/+$/, "");
if (!/^https?:\/\/[^/]+$/.test(base)) { console.error("Give the site: --base https://…"); process.exit(2); }
const outDir = value("out", join("output", "live-health", new URL(base).host));
const maxPages = number("max-pages", 400);
const maxFiles = number("max-files", 600);
const concurrency = Math.max(1, Math.min(4, number("concurrency", 3)));
const askCount = Math.max(0, Math.min(2, number("ask", 2)));
const p95Limit = number("p95-ms", 2000);
const burstSize = Math.max(1, Math.min(10, number("burst", 10)));
const burstLimit = number("burst-p95-ms", 5000);
const browserWanted = !args.includes("--no-browser");
const also = values("also").map(address => address.replace(/\/+$/, ""));
const runUrl = value("run-url");

const site = new URL(base).host;
const origin = new URL(base).origin;
const AGENT = "one-pac-live-health";
const failures: Finding[] = [];
const warnings: Finding[] = [];
const checked: Partial<Record<Section, number>> = {};
const notes: Partial<Record<Section, string>> = {};
const raw: Record<string, unknown> = {};
const fail = (section: Section, target: string, detail: string) => { failures.push({ section, target, detail }); };
const warn = (section: Section, target: string, detail: string) => { warnings.push({ section, target, detail }); };
const pause = (ms: number) => new Promise(done => setTimeout(done, ms));
const message = (error: unknown) => (error instanceof Error ? (error.cause instanceof Error ? `${error.message} (${error.cause.message})` : error.message) : String(error));
const log = (line: string) => console.error(`[${site}] ${line}`);

/** One request; resolves when the headers arrive, so the time measured is the time to first byte. */
async function timed(url: string, init: RequestInit = {}) {
  const started = performance.now();
  const response = await fetch(url, { redirect: "manual", ...init, headers: { "user-agent": AGENT, accept: "text/html,*/*;q=0.8", ...(init.headers ?? {}) }, signal: AbortSignal.timeout(45_000) });
  return { response, ms: Math.round(performance.now() - started) };
}

/** Runs the work on the items, a few at a time, with a short pause between requests. */
async function gently<T>(items: T[], work: (item: T) => Promise<void>, lanes = concurrency) {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(lanes, items.length) }, async () => {
    while (next < items.length) { const item = items[next++]; await work(item); await pause(60); }
  }));
}

async function section(name: Section, run: () => Promise<void>) {
  const started = Date.now();
  log(`${name}…`);
  try { await run(); } catch (error) { fail(name, name.toLowerCase(), `the check itself stopped: ${message(error)}`); }
  log(`${name} done in ${Math.round((Date.now() - started) / 1000)} s`);
}

const startedAt = new Date().toISOString();
let unit = "dsd", build = "";

// 1. Index.
await section("Index", async () => {
  checked.Index = 1;
  const { response } = await timed(`${base}/api/health/index`, { headers: { accept: "application/json" } });
  const body = await response.json().catch(() => ({})) as { status?: string; unit?: string; build?: string; index?: Record<string, number> };
  raw.index = body;
  unit = body.unit ?? unit; build = String(body.build ?? "");
  if (body.status !== "complete") return fail("Index", "/api/health/index", `status is ${body.status ?? `missing (HTTP ${response.status})`}`);
  const index = body.index ?? {};
  if ((index.passages_without_embedding ?? 0) > 0) return fail("Index", "/api/health/index", `${index.passages_without_embedding} passages are not indexed`);
  notes.Index = `${index.published_resources ?? "?"} resources, ${index.passages ?? "?"} passages`;
});

const COMMUNITIES = unit === "dhs" ? "/community-briefs" : "/minnesota-communities";
/** The pages a person is most likely to open first; used by the browser and speed checks. */
const KEY_PAGES = ["/", "/learn", "/library", "/ask", "/site-map", COMMUNITIES, "/program-introduction", "/learn/equity-toolkit",
  "/learn/leadership", "/calendar", "/journal", "/start", "/work", "/audio-library", "/r/community-somali"];

// 2 and 3. Crawl, then the files the pages link to.
type PageRow = { path: string; status: number; ms: number; hops: string[]; final: string; from: string; error?: string };
const pages: PageRow[] = [];
const files = new Map<string, string>();
await section("Crawl", async () => {
  const seen = new Set<string>();
  const family = new Map<RegExp, number>();
  const queue: Array<[string, string]> = [];
  const caps: Array<[RegExp, number]> = [...FAMILY_CAP, [/^\/community-briefs\/[^/]+$/, 45]];
  const enqueue = (key: string, from: string) => {
    const pathname = key.split("?")[0];
    if (seen.has(key) || SKIP.some(re => re.test(pathname))) return;
    const cap = caps.find(([re]) => re.test(key));
    if (cap) { const n = family.get(cap[0]) ?? 0; if (n >= cap[1]) return; family.set(cap[0], n + 1); }
    seen.add(key); queue.push([key, from]);
  };
  for (const start of [...START_PATHS, COMMUNITIES]) enqueue(start, "start");

  const visit = async ([key, from]: [string, string]) => {
    const row: PageRow = { path: key, status: 0, ms: 0, hops: [key], final: key, from };
    pages.push(row);
    try {
      let url = new URL(key, origin);
      for (let hop = 0; ; hop++) {
        const { response, ms } = await timed(url.href);
        if (hop === 0) row.ms = ms;
        row.status = response.status;
        const location = response.headers.get("location");
        if (response.status >= 300 && response.status < 400 && location) {
          await response.body?.cancel();
          url = new URL(location, url);
          if (url.origin !== origin) { warn("Crawl", key, `sends people to another site: ${url.href}`); row.final = url.href; return; }
          row.hops.push(url.pathname + url.search);
          if (redirectLoop(row.hops)) { fail("Crawl", key, `redirect loop: ${row.hops.join(" → ")}`); return; }
          if (hop >= 7) { fail("Crawl", key, `more than 8 redirects: ${row.hops.join(" → ")}`); return; }
          seen.add(url.pathname + url.search);
          continue;
        }
        row.final = url.pathname + url.search;
        if (response.status !== 200) { await response.body?.cancel(); fail("Crawl", key, `answered ${response.status} (linked from ${from})`); return; }
        if (!(response.headers.get("content-type") ?? "").includes("text/html")) { await response.body?.cancel(); return; }
        const links = extractLinks(await response.text(), url.href);
        for (const asset of links.assets) if (!files.has(asset)) files.set(asset, row.final);
        for (const page of links.pages) enqueue(page, row.final);
        return;
      }
    } catch (error) { row.error = message(error); fail("Crawl", key, `did not answer: ${row.error}`); }
  };

  // Breadth first, a few at a time, until the queue is empty or the cap is reached.
  while (queue.length && pages.length < maxPages) {
    const batch = queue.splice(0, Math.min(queue.length, maxPages - pages.length, concurrency * 4));
    await gently(batch, visit);
  }
  checked.Crawl = pages.length;
  const redirects = pages.filter(row => row.hops.length > 1).length;
  notes.Crawl = `${redirects} redirect${redirects === 1 ? "" : "s"} followed${queue.length ? `; stopped at the ${maxPages}-page cap with ${queue.length} more queued` : ""}`;
  raw.pages = pages;
});

type FileRow = { path: string; kind: string; status: number; type: string; method: string; from: string; error?: string };
const fileRows: FileRow[] = [];
await section("Files", async () => {
  const list = [...files.entries()].slice(0, maxFiles);
  // Course films and posters are handed on to the program's media storage by design; counted, not flagged.
  const elsewhere = new Map<string, number>();
  await gently(list, async ([path, from]) => {
    const row: FileRow = { path, kind: assetKind(path) ?? "file", status: 0, type: "", method: "HEAD", from };
    fileRows.push(row);
    try {
      const head = await fetch(origin + path, { method: "HEAD", redirect: "follow", headers: { "user-agent": AGENT }, signal: AbortSignal.timeout(45_000) });
      row.status = head.status; row.type = head.headers.get("content-type") ?? "";
      let final = head.url;
      if (!head.ok || !contentTypeFits(path, row.type)) {
        // Some routes answer only GET; one byte is enough to read the status and the type.
        const get = await fetch(origin + path, { method: "GET", redirect: "follow", headers: { "user-agent": AGENT, range: "bytes=0-0" }, signal: AbortSignal.timeout(45_000) });
        await get.body?.cancel();
        row.method = "GET"; row.status = get.status; row.type = get.headers.get("content-type") ?? ""; final = get.url;
      }
      if (final && new URL(final).origin !== origin) { const host = new URL(final).host; elsewhere.set(host, (elsewhere.get(host) ?? 0) + 1); }
      if (row.status !== 200 && row.status !== 206) fail("Files", path, `answered ${row.status} (on ${from})`);
      else if (!contentTypeFits(path, row.type)) fail("Files", path, `answered as "${row.type || "no type"}", not a ${row.kind} type (on ${from})`);
    } catch (error) { row.error = message(error); fail("Files", path, `did not answer: ${row.error} (on ${from})`); }
  });
  checked.Files = fileRows.length;
  const kinds = fileRows.reduce<Record<string, number>>((all, row) => ({ ...all, [row.kind]: (all[row.kind] ?? 0) + 1 }), {});
  notes.Files = Object.entries(kinds).map(([kind, n]) => `${n} ${kind}`).join(", ")
    + [...elsewhere].map(([host, n]) => `; ${n} served from ${host}`).join("")
    + (files.size > maxFiles ? `; ${files.size - maxFiles} more not checked (cap ${maxFiles})` : "");
  raw.files = fileRows;
});

// 4. Browser.
type BrowserRow = { path: string; screen: string; consoleErrors: string[]; pageErrors: string[]; overflow: number; wide: string[]; error?: string; ms: number };
const browserRows: BrowserRow[] = [];
/** Playwright from PLAYWRIGHT_DIR (a folder with node_modules/playwright or playwright-core), else from this repository. */
async function loadPlaywright(): Promise<{ chromium: any; devices: Record<string, any> } | null> {
  const dir = process.env.PLAYWRIGHT_DIR;
  const require = createRequire(dir ? join(resolve(dir), "package.json") : fileURLToPath(import.meta.url));
  for (const name of ["playwright", "playwright-core"]) {
    try {
      const module = await import(pathToFileURL(require.resolve(name)).href);
      const library = module.chromium ? module : module.default;
      if (library?.chromium) return library;
    } catch { /* try the next one */ }
  }
  return null;
}
if (browserWanted) await section("Browser", async () => {
  const playwright = await loadPlaywright();
  if (!playwright) { fail("Browser", "playwright", "Playwright is not installed here; set PLAYWRIGHT_DIR or pass --no-browser"); return; }
  const browser = await playwright.chromium.launch({ headless: true });
  try {
    const { defaultBrowserType: _ignored, ...iphone } = playwright.devices["iPhone 13"] ?? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 };
    const screens: Array<[string, Record<string, unknown>]> = [["desktop", { viewport: { width: 1366, height: 900 } }], ["iPhone", iphone]];
    for (const [screen, options] of screens) {
      const context = await browser.newContext({ ...options, extraHTTPHeaders: { "x-live-health": "1" } });
      for (const path of KEY_PAGES) {
        const row: BrowserRow = { path, screen, consoleErrors: [], pageErrors: [], overflow: 0, wide: [], ms: 0 };
        browserRows.push(row);
        const page = await context.newPage();
        page.on("console", (entry: any) => {
          if (entry.type() !== "error") return;
          const where = entry.location()?.url ? ` [${String(entry.location().url).replace(origin, "")}]` : "";
          row.consoleErrors.push(`${entry.text().slice(0, 200)}${where}`);
        });
        page.on("pageerror", (error: Error) => row.pageErrors.push(String(error.message).slice(0, 200)));
        const started = Date.now();
        try {
          const response = await page.goto(base + path, { waitUntil: "load", timeout: 60_000 });
          if (!response || response.status() >= 400) row.error = `answered ${response?.status() ?? "nothing"}`;
          await page.waitForTimeout(1500);
          const layout = await page.evaluate(() => {
            const width = document.documentElement.clientWidth;
            const overflow = document.documentElement.scrollWidth - width;
            const wide: string[] = [];
            if (overflow > 1) {
              for (const element of Array.from(document.body.querySelectorAll("*"))) {
                const box = element.getBoundingClientRect();
                if (box.right > width + 1 && box.width > 0 && getComputedStyle(element).position !== "fixed") {
                  const name = element.tagName.toLowerCase() + (element.id ? `#${element.id}` : "") + (typeof element.className === "string" && element.className.trim() ? `.${element.className.trim().split(/\s+/).slice(0, 2).join(".")}` : "");
                  wide.push(name);
                  if (wide.length >= 3) break;
                }
              }
            }
            return { overflow, wide };
          });
          row.overflow = layout.overflow; row.wide = layout.wide;
        } catch (error) { row.error = message(error).split("\n")[0]; }
        row.ms = Date.now() - started;
        await page.close();
        const target = `${path} (${screen})`;
        if (row.error) fail("Browser", target, row.error);
        for (const text of row.pageErrors) fail("Browser", target, `page error: ${text}`);
        for (const text of row.consoleErrors) fail("Browser", target, `console error: ${text}`);
        if (row.overflow > 1) fail("Browser", target, `${row.overflow}px wider than the screen${row.wide.length ? ` (${row.wide.join(", ")})` : ""}`);
      }
      await context.close();
    }
  } finally { await browser.close(); }
  checked.Browser = browserRows.length;
  notes.Browser = `${KEY_PAGES.length} pages × desktop and iPhone`;
  raw.browser = browserRows;
});

// 5. Speed.
await section("Speed", async () => {
  const samples: Array<{ path: string; ms: number; status: number }> = [];
  for (let round = 0; round < 3; round++) {
    for (const path of KEY_PAGES) {
      try {
        const { response, ms } = await timed(base + path);
        await response.body?.cancel();
        samples.push({ path, ms, status: response.status });
      } catch (error) { fail("Speed", path, `did not answer: ${message(error)}`); }
      await pause(100);
    }
  }
  const times = samples.map(sample => sample.ms);
  const p95 = percentile(times, 0.95), p50 = percentile(times, 0.5);
  const byPage = KEY_PAGES.map(path => ({ path, median: percentile(samples.filter(s => s.path === path).map(s => s.ms), 0.5) })).sort((a, b) => b.median - a.median);
  if (p95 > p95Limit) fail("Speed", "key pages", `time to first byte p95 is ${p95} ms, over ${p95Limit} ms (slowest: ${byPage.slice(0, 3).map(p => `${p.path} ${p.median} ms`).join(", ")})`);
  for (const page of byPage.filter(p => p.median > p95Limit)) warn("Speed", page.path, `median time to first byte ${page.median} ms`);

  // A light burst: as if a team opened the same page at once after a meeting.
  const burst: Array<{ path: string; ms: number; status: number }> = [];
  for (const path of ["/", "/learn", "/library"]) {
    await Promise.all(Array.from({ length: burstSize }, async () => {
      try {
        const { response, ms } = await timed(base + path);
        await response.text();
        burst.push({ path, ms, status: response.status });
        if (response.status !== 200) fail("Speed", `${path} (burst)`, `answered ${response.status} with ${burstSize} requests at once`);
      } catch (error) { fail("Speed", `${path} (burst)`, `did not answer with ${burstSize} requests at once: ${message(error)}`); }
    }));
    await pause(1000);
  }
  const burstP95 = percentile(burst.map(b => b.ms), 0.95);
  if (burstP95 > burstLimit) fail("Speed", "burst", `p95 ${burstP95} ms with ${burstSize} requests at once, over ${burstLimit} ms`);
  checked.Speed = samples.length + burst.length;
  notes.Speed = `first byte p50 ${p50} ms, p95 ${p95} ms (limit ${p95Limit}); burst of ${burstSize} on 3 pages p95 ${burstP95} ms`;
  raw.speed = { samples, burst, p50, p95, burstP95, slowest: byPage.slice(0, 5) };
});

// 6. Ask.
if (askCount > 0) await section("Ask", async () => {
  type Golden = { id: string; class: string; question: string; expectedSources: string[] };
  const golden = readFileSync(new URL("../../evals/ask/golden.jsonl", import.meta.url), "utf8").split(/\r?\n/).filter(line => line.trim()).map(line => JSON.parse(line) as Golden);
  // Fixed questions, so every night asks the same thing: one about a checklist, one about working with an interpreter.
  const chosen = ["lib-001", "lib-003"].map(id => golden.find(item => item.id === id)).filter((item): item is Golden => Boolean(item)).slice(0, askCount);
  const titles = await resolveExpectedTitles(base, chosen.flatMap(item => item.expectedSources));
  const results: unknown[] = [];
  for (const item of chosen) {
    const started = Date.now();
    try {
      const response = await fetch(`${base}/api/ask`, { method: "POST", headers: { "user-agent": AGENT, "content-type": "application/json", accept: "application/json", origin: base, "sec-fetch-site": "same-origin" }, body: JSON.stringify({ question: item.question }), signal: AbortSignal.timeout(120_000) });
      const body = await response.json().catch(() => ({})) as { answer?: string; citations?: Array<{ slug: string; title: string }>; outcome?: string; error?: string };
      const ms = Date.now() - started;
      const citations = body.citations ?? [];
      const sources = compareSourcesWithTitles(item.expectedSources, citations, titles);
      results.push({ id: item.id, status: response.status, ms, outcome: body.outcome, words: (body.answer ?? "").split(/\s+/).filter(Boolean).length, citations: citations.map(c => c.slug), expected: sources });
      const target = `${item.id}: ${item.question.slice(0, 60)}…`;
      if (!response.ok) fail("Ask", target, `answered ${response.status}: ${body.error ?? ""}`.trim());
      else if (body.outcome !== "answered") fail("Ask", target, `outcome was "${body.outcome}", not answered`);
      else if ((body.answer ?? "").trim().length < 200) fail("Ask", target, "the answer was too short to be useful");
      else if (!citations.length) fail("Ask", target, "the answer came back without sources");
      else if (!sources.anyFound) warn("Ask", target, `answered with ${citations.length} sources, but not the expected one (${sources.missing.join(", ")})`);
    } catch (error) { fail("Ask", item.id, `did not answer: ${message(error)}`); }
    await pause(3000);
  }
  checked.Ask = chosen.length;
  notes.Ask = (results as Array<{ ms: number; citations: string[] }>).map(r => `${r.citations.length} sources in ${(r.ms / 1000).toFixed(1)} s`).join("; ");
  raw.ask = results;
});

// 7. A second address for the same site.
if (also.length) await section("Second address", async () => {
  const rows: unknown[] = [];
  for (const address of also) {
    try {
      const { response } = await timed(`${address}/api/health/index`, { headers: { accept: "application/json" } });
      const body = await response.json().catch(() => ({})) as { status?: string; build?: string };
      const home = await timed(`${address}/`);
      await home.response.body?.cancel();
      rows.push({ address, status: body.status, build: body.build, home: home.response.status, ms: home.ms });
      if (body.status !== "complete") fail("Second address", address, `index status is ${body.status ?? `missing (HTTP ${response.status})`}`);
      else if (build && body.build !== build) fail("Second address", address, `runs build ${String(body.build).slice(0, 8)}, but ${site} runs ${build.slice(0, 8)}`);
      if (home.response.status !== 200) fail("Second address", `${address}/`, `answered ${home.response.status}`);
    } catch (error) { fail("Second address", address, `did not answer: ${message(error)}`); }
  }
  checked["Second address"] = also.length;
  notes["Second address"] = also.map(address => new URL(address).host).join(", ");
  raw.also = rows;
});

const report: Report = { site, base, unit, build, startedAt, finishedAt: new Date().toISOString(), checked, notes, failures, warnings };
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "results.json"), JSON.stringify({ ...report, details: raw }, null, 1));
const summary = renderSummary(report, { runUrl });
writeFileSync(join(outDir, "summary.md"), summary);
console.log(summary);
process.exit(failures.length ? 1 : 0);
