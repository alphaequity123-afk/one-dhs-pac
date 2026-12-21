#!/usr/bin/env node
/**
 * The one-codebase address checklist (review of 2026-12-21, step 1).
 *
 * The 2027 front doors fetch every page they do not have from the original application. Before and after each
 * migration step, this asks a site for every address the 2027 code links to, the way a browser opening the page
 * would, and records where each one ends: its status, its final address, whether it stayed on the site, and which
 * application answered (the original application marks its responses "X-Served-By: original"). A step is safe when
 * the run after it differs from the run before only where intended.
 *
 *   node scripts/one-codebase/address-checklist.mjs --base https://one-dsd-2027-production.up.railway.app
 *   node scripts/one-codebase/address-checklist.mjs --compare before.json after.json
 *   node scripts/one-codebase/address-checklist.mjs --uncovered receipt.json   (what the fallback list would drop)
 *   node scripts/one-codebase/address-checklist.mjs --base http://127.0.0.1:3000   (a local build: npm run build, npm start)
 *
 * Options: --out <dir> (default output), --only <substring>, --extra <file with one address per line>,
 * --concurrency <n> (default 4). Read only: GET requests, no sign-in, nothing is sent but the address.
 */
import { readFileSync, readdirSync, statSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, relative } from "node:path";

const args = process.argv.slice(2);
const value = (name, fallback = "") => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] ?? fallback : fallback; };

if (args.includes("--compare")) {
  const [a, b] = args.slice(args.indexOf("--compare") + 1);
  const before = JSON.parse(readFileSync(a, "utf8")), after = JSON.parse(readFileSync(b, "utf8"));
  const key = row => `${row.status} ${row.finalPath}${row.offSite ? " (off site: " + row.finalHost + ")" : ""} [${row.servedBy}]`;
  const old = new Map(before.rows.map(row => [row.address, row]));
  const changed = after.rows.filter(row => old.has(row.address) && key(old.get(row.address)) !== key(row));
  console.log(`Compared ${after.rows.length} addresses: ${changed.length} changed.`);
  for (const row of changed) console.log(`  ${row.address}\n    before: ${key(old.get(row.address))}\n    after:  ${key(row)}`);
  console.log(`\nStill answered by the original application: ${before.summary.servedByOriginal} before, ${after.summary.servedByOriginal} after.`);
  process.exit(0);
}

if (args.includes("--uncovered")) {
  // Which addresses the original application answered in a receipt that the named fallback list (lib/dsd-zone.ts)
  // would no longer send to it. Run before removing a group's line: anything listed here that the original answered
  // with a page (not a 404) would become this application's "page not found".
  const receipt = JSON.parse(readFileSync(args[args.indexOf("--uncovered") + 1], "utf8"));
  const { dsdZoneRewrites } = await import(join(process.cwd(), "lib/dsd-zone.ts"));
  const { match } = (await import("next/dist/compiled/path-to-regexp/index.js")).default;
  const zone = dsdZoneRewrites("https://original.invalid");
  const matchers = [...zone.beforeFiles, ...zone.fallback].map(rule => match(rule.source));
  const covered = path => matchers.some(test => test(path));
  const pages = new Map(), unknown = new Map();
  for (const row of receipt.rows) for (const hop of row.originalHops ?? []) {
    if (covered(hop) || hop === "/robots.txt") continue;
    (row.status === 404 && row.servedBy === "original" ? unknown : pages).set(hop, row.address);
  }
  console.log(`${receipt.site}, ${receipt.at}: ${receipt.rows.length} addresses, ${receipt.summary.dependOnOriginal ?? "?"} reach the original application.`);
  console.log(`\nAnswered by the original with a page, and not covered by the list (would become "page not found"): ${pages.size}`);
  for (const [hop, address] of pages) console.log(`  ${hop}${hop === address ? "" : `  (from ${address})`}`);
  console.log(`\nUnknown to the original too (its own "page not found"; this application's after the change): ${unknown.size}`);
  for (const [hop, address] of unknown) console.log(`  ${hop}${hop === address ? "" : `  (from ${address})`}`);
  process.exit(pages.size ? 1 : 0);
}

const base = value("base").replace(/\/+$/, "");
if (!/^https?:\/\/[^/]+$/.test(base)) { console.error("Give the site: --base https://…"); process.exit(2); }
const site = new URL(base).host;
const root = process.cwd();
const outDir = value("out", "output");
const only = value("only");
const concurrency = Math.max(1, Math.min(8, Number(value("concurrency", "4")) || 4));

/** Addresses the 2027 code links to: quoted site paths in the application's source and data. */
function linkedAddresses() {
  const found = new Set();
  const pattern = /["'`(](\/[A-Za-z0-9_.%~-][A-Za-z0-9_.%~\/-]{0,300})(?:[?#][^"'`)\s]{0,300})?["'`)]/g;
  const skipDirs = new Set(["node_modules", ".next", "output", ".git", "kb", "retired-media"]);
  const walk = dir => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      const info = statSync(path);
      if (info.isDirectory()) { if (!skipDirs.has(name)) walk(path); continue; }
      if (!/\.(tsx?|mjs|json|md)$/.test(name) || /\.test\./.test(name) || info.size > 20_000_000) continue;
      for (const match of readFileSync(path, "utf8").matchAll(pattern)) found.add(match[1]);
    }
  };
  for (const dir of ["app", "components", "lib", "data"]) if (existsSync(join(root, dir))) walk(join(root, dir));
  return [...found].filter(path =>
    !/^\/(?:_next|api|dsd-api|home\/|tmp|usr|var|etc|node_modules|app\/|lib\/|components\/|data\/|scripts|public|docs)/.test(path)
    && !/\.(?:png|jpe?g|webp|avif|gif|svg|ico|mp3|mp4|m4a|wav|webm|vtt|pdf|docx?|xlsx?|pptx?|zip|txt|json|js|css|woff2?|ttf|map)$/i.test(path)
    && !path.includes("//"));
}

const extra = value("extra") ? readFileSync(value("extra"), "utf8").split("\n").map(line => line.trim()).filter(line => line.startsWith("/")) : [];
const addresses = [...new Set([...linkedAddresses(), ...extra].map(path => path.replace(/\/+$/, "") || "/"))]
  .filter(path => !only || path.includes(only)).sort();

const headers = { accept: "text/html", "sec-fetch-dest": "document", "sec-fetch-mode": "navigate", "sec-fetch-site": "none", "user-agent": "one-codebase-address-checklist" };

async function check(address) {
  const started = performance.now();
  const chain = [];
  let url = new URL(address, base), response = null, error = null;
  try {
    for (let hop = 0; hop < 6; hop++) {
      response = await fetch(url, { headers, redirect: "manual", signal: AbortSignal.timeout(45_000) });
      await response.body?.cancel();
      const location = response.headers.get("location");
      // The third entry says which application answered this hop: an old address the original application forwards
      // elsewhere still depends on it, even when the page it forwards to is a 2027 page.
      chain.push([response.status, url.host === site ? url.pathname + url.search : url.href, response.headers.get("x-served-by") === "original" ? "original" : "2027"]);
      if (response.status < 300 || response.status >= 400 || !location) break;
      url = new URL(location, url);
      if (url.host !== site) { chain.push(["off-site", url.href]); break; }
    }
  } catch (cause) { error = cause instanceof Error ? cause.message : String(cause); }
  const offSite = url.host !== site;
  return {
    address,
    status: error ? 0 : offSite ? chain.at(-2)?.[0] ?? 0 : response?.status ?? 0,
    finalPath: offSite ? url.href : url.pathname + url.search,
    finalHost: url.host,
    offSite,
    servedBy: offSite ? "elsewhere" : response?.headers.get("x-served-by") === "original" ? "original" : "2027",
    // Every address on this site that the original application answered on the way, in order (empty when none).
    originalHops: chain.filter(step => step[2] === "original").map(step => String(step[1]).split("?")[0]),
    redirects: Math.max(0, chain.filter(step => typeof step[0] === "number" && step[0] >= 300 && step[0] < 400).length),
    chain,
    ms: Math.round(performance.now() - started),
    ...(error ? { error } : {}),
  };
}

const rows = [];
let next = 0;
await Promise.all(Array.from({ length: concurrency }, async () => {
  while (next < addresses.length) {
    const address = addresses[next++];
    rows.push(await check(address));
    if (rows.length % 100 === 0) console.error(`  ${rows.length} of ${addresses.length}`);
  }
}));
rows.sort((a, b) => a.address.localeCompare(b.address));

const count = predicate => rows.filter(predicate).length;
const summary = {
  addresses: rows.length,
  ok: count(row => row.status >= 200 && row.status < 300 && !row.offSite),
  notFound: count(row => row.status === 404),
  serverErrors: count(row => row.status >= 500),
  failedRequests: count(row => row.status === 0),
  offSite: count(row => row.offSite),
  servedByOriginal: count(row => row.servedBy === "original"),
  servedBy2027: count(row => row.servedBy === "2027" && row.status >= 200 && row.status < 300),
  dependOnOriginal: count(row => row.originalHops.length > 0),
};
mkdirSync(outDir, { recursive: true });
const file = join(outDir, `address-checklist-${site}-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
writeFileSync(file, JSON.stringify({ site: base, at: new Date().toISOString(), summary, rows }, null, 1));
console.log(JSON.stringify(summary, null, 1));
for (const row of rows.filter(row => row.status === 0 || row.status >= 400 || row.offSite).slice(0, 40)) console.log(`  ${row.status || "failed"} ${row.address}${row.offSite ? " -> " + row.finalPath : ""}${row.error ? " (" + row.error + ")" : ""}`);
console.log(`\nReceipt: ${relative(root, file)}`);
