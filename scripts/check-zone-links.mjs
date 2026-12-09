#!/usr/bin/env node
// Zone link check: which internal links in this code still end up at the original One DSD app (the "zone"), and
// which do not answer 200. See docs/ZONE-RETIREMENT-PLAN.md ("Checking links").
//
//   node scripts/check-zone-links.mjs --base http://localhost:8931 --unit dsd
//   node scripts/check-zone-links.mjs --base https://<site> --unit dhs --only /library --json out.json
//
// Options: --base <url> (required), --unit dhs|dsd (required; checked against the site's name on its home page),
// --only <prefix> (only links starting with it; "library" or "/library"), --limit <n>, --concurrency <n> (default 4), --json <file>,
// --list (print the links and stop, no requests), --strict (exit 1 when any link does not end in 200).
//
// Links are collected the way the retirement plan counts them: every string starting with "/" after a quote,
// backtick, bracket or href= in app, components, lib and data (not data/kb, tests, docs, public or test files).
// Links with a ${...} part, and every /api, /dsd-api, /_next, /ask, /manage, /login, /logout and /owner address, are
// never requested, so the check never calls Ask or any API. Requests are GET for pages (the body is needed to see
// which app answered) and HEAD for files. Redirects are followed by hand, at most 6 steps, on the same site only.
//
// A page is "zone" when its HTML carries the original app's header (class="agency-practice-header" or
// class="dsd-header"), and "shared" when it carries this application's menu (id="site-nav"). A file is "shared" when
// it is in public/ or answered by a route.ts here; any other file that answers is "zone". A 404 from neither app is
// "missing": on a site without the zone (a local build), that is every address that still depends on the zone.
import { readdirSync, readFileSync, statSync, existsSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : fallback; };
const flag = name => args.includes(`--${name}`);
const base = opt("base");
const unit = opt("unit");
if (!flag("list") && (!base || !/^https?:\/\/[^/]+\/?$/.test(base) || !["dhs", "dsd"].includes(unit))) {
  console.error("Usage: node scripts/check-zone-links.mjs --base http://localhost:PORT --unit dhs|dsd [--only /prefix] [--limit n] [--concurrency n] [--json file] [--list] [--strict]");
  process.exit(2);
}
const origin = base ? new URL(base).origin : "";

// ---- this application's routes and public files
function walk(dir, visit) {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) walk(full, visit); else visit(full);
  }
}
const routes = [];
walk(path.join(root, "app"), file => {
  const name = path.basename(file);
  if (!/^(page|route)\.(tsx?|jsx?)$/.test(name)) return;
  const segs = path.relative(path.join(root, "app"), path.dirname(file)).split(path.sep).filter(s => s && s !== "." && !/^\(.*\)$/.test(s) && !s.startsWith("@"));
  routes.push({ segs, file: name.startsWith("route") });
});
const publicFiles = new Set();
walk(path.join(root, "public"), file => publicFiles.add("/" + path.relative(path.join(root, "public"), file).split(path.sep).join("/")));

/** The most specific route here that answers a path (static segments beat dynamic ones), or null. */
function sharedRoute(p) {
  const parts = p.split("/").filter(Boolean);
  let best = null;
  for (const route of routes) {
    const score = [];
    let ok = true;
    for (let i = 0; i < route.segs.length; i++) {
      const s = route.segs[i];
      if (s.startsWith("[[...")) { score.push(0); break; }
      if (s.startsWith("[...")) { if (parts.length <= i) ok = false; score.push(0); break; }
      if (i >= parts.length) { ok = false; break; }
      if (s.startsWith("[")) score.push(1); else if (s === parts[i]) score.push(2); else { ok = false; break; }
      if (i === route.segs.length - 1 && parts.length !== route.segs.length) ok = false;
    }
    if (route.segs.length === 0 && parts.length) ok = false;
    if (!ok) continue;
    if (!best || compare(score, best.score) > 0) best = { route, score };
  }
  return best?.route ?? null;
}
const compare = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] ?? -1) - (b[i] ?? -1); if (d) return d; } return 0; };

// ---- collect links
// First segments that can be addresses: this application's routes and public folders, plus the original app's.
const ZONE_TOPS = "about administrations approaches-to-equity areas audio audio-library audio-player.html c ci collections community-outreach consultant courses data documents domains embedded-tools employee-resource-groups equity-centered-practice equity-framework equity-policy equity-review equity-workspace explore fonts growth guided-start home images journeys leading learn learning learning-media library media minnesota-agencies minnesota-communities my-view my-work one-dsd operationalizing-equity orientation paths podcasts practice practice-guides program program-foundation research-and-evidence resources search share site-map source-reading start support team-kits team-space toolkit-studio toolkit-work understanding-dhs user-guide videos blueprint contribute professional-support".split(" ");
const tops = new Set([...ZONE_TOPS, ...routes.map(r => r.segs[0]).filter(s => s && !s.startsWith("[")), ...readdirSync(path.join(root, "public"))]);
const NEVER = /^\/(?:api|dsd-api|_next|ask|manage|login|logout|owner)(?:\/|$)/;
const LINK = /(?:(?<=["'`(])|(?<=\\")|(?<=href=))(\/[a-z0-9](?:[A-Za-z0-9\-._~/%?#=&:+,]|\$\{[^}`]*\})*)/g;
const links = new Map();
let dynamicSkipped = 0, neverSkipped = 0;
for (const top of ["app", "components", "lib", "data"]) {
  walk(path.join(root, top), file => {
    const rel = path.relative(root, file).split(path.sep).join("/");
    if (rel.startsWith("data/kb/") || /(^|\/)(node_modules|\.next|tests?|__tests__|docs)\//.test(rel)) return;
    if (!/\.(tsx?|mjs|js|json|md|mdx|txt|css)$/.test(rel) || /\.(test|spec)\./.test(rel)) return;
    for (const match of readFileSync(file, "utf8").matchAll(LINK)) {
      const raw = match[1];
      if (raw.includes("${")) { dynamicSkipped++; continue; }
      let p = raw.split(/[?#]/)[0].replace(/[.,;:]+$/, "").replace(/\/+/g, "/");
      if (p.length > 1) p = p.replace(/\/$/, "");
      const first = p.split("/")[1];
      if (!tops.has(first) || p.split("/").some(s => s.includes(":"))) continue;
      if (NEVER.test(p)) { neverSkipped++; continue; }
      const entry = links.get(p) ?? { path: p, count: 0, files: new Set() };
      entry.count++; entry.files.add(rel); links.set(p, entry);
    }
  });
}
let todo = [...links.values()].sort((a, b) => a.path.localeCompare(b.path));
// Git Bash turns a "/library" argument into a Windows path; "library" (no slash) works everywhere.
const onlyArg = opt("only")?.replace(/^[A-Za-z]:\/.*?\/Git(?=\/)/, "");
const only = onlyArg ? (onlyArg.startsWith("/") ? onlyArg : `/${onlyArg}`) : undefined;
if (only) todo = todo.filter(l => l.path.startsWith(only));
const limit = Number(opt("limit", "0"));
if (limit > 0) todo = todo.slice(0, limit);
console.log(`${links.size} distinct internal addresses (${[...links.values()].reduce((n, l) => n + l.count, 0)} occurrences); skipped ${dynamicSkipped} with a dynamic part and ${neverSkipped} API, Ask or sign-in addresses.`);
if (flag("list")) { for (const l of todo) console.log(l.count, l.path); process.exit(0); }

// ---- request
const ZONE_MARK = /class="(?:agency-practice-header|dsd-header)"/;
const SHARED_MARK = /id="site-nav"/;
const isFile = p => /\.[a-z0-9]{2,5}$/i.test(p.split("/").pop() ?? "") && !/\.html?$/i.test(p);
async function request(url, method) {
  const reply = await fetch(url, { method, redirect: "manual", signal: AbortSignal.timeout(60000), headers: { "user-agent": "zone-link-check", accept: method === "GET" ? "text/html" : "*/*" } });
  if (method === "HEAD" && reply.status === 405) return request(url, "GET");
  return reply;
}
async function check(link) {
  let url = new URL(link.path, origin);
  const hops = [];
  for (let step = 0; step < 7; step++) {
    const method = isFile(url.pathname) ? "HEAD" : "GET";
    let reply;
    try { reply = await request(url, method); } catch (error) { return { ...link, status: "error", error: String(error?.cause?.code ?? error?.name ?? error), hops }; }
    if (reply.status >= 300 && reply.status < 400 && reply.headers.get("location")) {
      const next = new URL(reply.headers.get("location"), url);
      hops.push(`${reply.status} ${next.origin === origin ? next.pathname + next.search : next.href}`);
      await reply.body?.cancel();
      if (next.origin !== origin) return { ...link, status: reply.status, final: next.href, servedBy: "external", hops };
      url = next;
      continue;
    }
    const type = reply.headers.get("content-type") ?? "";
    let servedBy;
    if (type.includes("text/html") && method === "GET") {
      const body = await reply.text();
      servedBy = ZONE_MARK.test(body) ? "zone" : SHARED_MARK.test(body) ? "shared" : "unknown";
      if (servedBy === "unknown") servedBy = sharedRoute(url.pathname) || publicFiles.has(url.pathname) ? "shared" : reply.status === 404 ? "missing" : "zone";
    } else {
      await reply.body?.cancel();
      const route = sharedRoute(url.pathname);
      servedBy = publicFiles.has(decodeURIComponent(url.pathname)) || route?.file || url.pathname.startsWith("/media/") ? "shared" : reply.status === 404 ? "missing" : "zone";
    }
    return { ...link, status: reply.status, final: url.pathname + url.search, servedBy, hops };
  }
  return { ...link, status: "too many redirects", hops };
}

const results = [];
let next = 0;
const workers = Array.from({ length: Math.max(1, Number(opt("concurrency", "4"))) }, async () => {
  while (next < todo.length) {
    const link = todo[next++];
    results.push(await check(link));
    if (results.length % 100 === 0) console.log(`  ${results.length} of ${todo.length} checked`);
  }
});

// The home page names the site; a mismatch means --unit does not describe this server.
try {
  const home = await (await fetch(new URL("/", origin), { signal: AbortSignal.timeout(60000) })).text();
  const name = /<title>([^<]*)<\/title>/.exec(home)?.[1] ?? "";
  const expected = unit === "dsd" ? "One DSD" : "One DHS";
  if (!name.includes(expected)) console.warn(`Warning: the home page title is "${name}", not ${expected}. Check --unit and --base.`);
} catch (error) { console.error(`Cannot reach ${origin}: ${error}`); process.exit(2); }
await Promise.all(workers);
results.sort((a, b) => a.path.localeCompare(b.path));

// ---- report
const notOk = results.filter(r => r.status !== 200 && r.servedBy !== "external");
const zone = results.filter(r => r.servedBy === "zone");
const group = list => {
  const groups = new Map();
  for (const r of list) {
    const parts = (r.final ?? r.path).split("?")[0].split("/");
    // /courses/<id> and similar group by their first segment; hubs such as /learn and /one-dsd by their first two.
    const key = parts.slice(0, ["learn", "one-dsd", "practice", "videos", "learning", "media", "equity-review"].includes(parts[1]) ? 3 : 2).join("/");
    const g = groups.get(key) ?? { key, addresses: 0, occurrences: 0 }; g.addresses++; g.occurrences += r.count; groups.set(key, g);
  }
  return [...groups.values()].sort((a, b) => b.occurrences - a.occurrences);
};
console.log(`\nUnit ${unit} at ${origin}: ${results.length} addresses checked.`);
console.log(`  200 here: ${results.filter(r => r.status === 200 && r.servedBy === "shared").length}; 200 from the zone: ${results.filter(r => r.status === 200 && r.servedBy === "zone").length}; external: ${results.filter(r => r.servedBy === "external").length}; not 200: ${notOk.length}`);
console.log(`  occurrences still served by the zone: ${zone.reduce((n, r) => n + r.count, 0)} (${zone.length} addresses)`);
console.log("\nStill served by the zone, by address prefix (addresses / occurrences):");
for (const g of group(zone).slice(0, 40)) console.log(`  ${String(g.addresses).padStart(5)} ${String(g.occurrences).padStart(6)}  ${g.key}`);
console.log("\nNot 200, by address prefix (addresses / occurrences):");
for (const g of group(notOk).slice(0, 40)) console.log(`  ${String(g.addresses).padStart(5)} ${String(g.occurrences).padStart(6)}  ${g.key}`);
console.log("\nNot 200:");
for (const r of notOk.slice(0, 200)) console.log(`  ${r.status} ${r.path}${r.hops.length ? ` (${r.hops.join(" → ")})` : ""}${r.error ? ` ${r.error}` : ""}  [${[...r.files][0]}]`);
if (notOk.length > 200) console.log(`  … ${notOk.length - 200} more (see --json)`);
const out = opt("json");
if (out) {
  writeFileSync(out, JSON.stringify({ unit, origin, checked: results.length, results: results.map(r => ({ ...r, files: [...r.files] })) }, null, 1));
  console.log(`\nWrote ${out}.`);
}
if (flag("strict") && notOk.length) process.exit(1);
