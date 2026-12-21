#!/usr/bin/env node
/**
 * The program's daily health run (owner, 2026-12-21: the orchestrator keeps the program running and tells the owner
 * when something breaks). Read-only checks of a live site, using only Node's built-ins, so it runs anywhere:
 *   - health of the library index;
 *   - the key pages answer;
 *   - every recording the pages play is served (Kelly's readings, the owner's brief introductions, the short
 *     introduction, the Communities films);
 *   - the security headers are sent;
 *   - search finds the canonical sources for a handful of questions;
 *   - one Ask question is answered with sources (a few cents a day);
 *   - Ask's read-aloud speaks (John's voice service answers).
 * Writes a Markdown report and a JSON summary. Exits 1 when any check fails.
 *
 *   node scripts/orchestrator/program-health.mjs --base https://dsd.peopleaccessculture.com --out report-dsd.md
 */
import { writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const value = (name, fallback = "") => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] ?? fallback : fallback; };
const base = value("base").replace(/\/+$/, "");
const out = value("out", "program-health.md");
if (!/^https:\/\/[^/]+$/.test(base)) { console.error("Give the site: --base https://…"); process.exit(2); }
const site = new URL(base).host;
const browser = { "user-agent": "one-pac-program-health", accept: "text/html,application/json;q=0.9,*/*;q=0.8" };

const results = [];
const check = async (area, name, run) => {
  const started = Date.now();
  try {
    const detail = await run();
    results.push({ area, name, ok: true, detail: detail ?? "", ms: Date.now() - started });
  } catch (error) {
    results.push({ area, name, ok: false, detail: error instanceof Error ? error.message : String(error), ms: Date.now() - started });
  }
};
const get = async (path, init = {}) => {
  const response = await fetch(base + path, { headers: browser, redirect: "follow", signal: AbortSignal.timeout(60_000), ...init });
  return response;
};
const expectOk = async (path) => {
  const response = await get(path, { method: "GET" });
  await response.body?.cancel();
  if (!response.ok) throw new Error(`${path} answered ${response.status}`);
  if (new URL(response.url).host !== site) throw new Error(`${path} left the site for ${new URL(response.url).host}`);
  return `${response.status}`;
};

// 1. Library index.
await check("Library", "Index health", async () => {
  const body = await (await get("/api/health/index")).json();
  if (body.status !== "complete") throw new Error(`index status is ${body.status}`);
  const index = body.index ?? {};
  if (index.passages_without_embedding > 0) throw new Error(`${index.passages_without_embedding} passages have no embedding`);
  return `${index.published_resources} resources, ${index.passages} passages, build ${String(body.build).slice(0, 8)}`;
});

// 1b. The live site runs the newest release (added 2026-12-21, after two deploys failed without anyone being told).
// The release branch's newest commit is read from GitHub; a commit younger than 45 minutes may still be deploying.
const branch = value("branch");
if (branch) await check("Release", `Live site runs the newest ${branch}`, async () => {
  const live = String((await (await get("/api/health/index")).json()).build ?? "");
  const headers = { "user-agent": "one-pac-program-health", accept: "application/vnd.github+json", ...(process.env.GH_TOKEN ? { authorization: `Bearer ${process.env.GH_TOKEN}` } : {}) };
  const head = await (await fetch(`https://api.github.com/repos/alphaequity123-afk/one-dhs-pac/commits/${encodeURIComponent(branch)}`, { headers, signal: AbortSignal.timeout(30_000) })).json();
  const sha = String(head.sha ?? "");
  if (!sha) throw new Error(`could not read ${branch} from GitHub`);
  if (live === sha) return `build ${sha.slice(0, 8)}`;
  const age = (Date.now() - Date.parse(head.commit?.committer?.date ?? "")) / 60_000;
  if (age < 45) return `newest commit ${sha.slice(0, 8)} is ${Math.round(age)} minutes old and may still be deploying; live is ${live.slice(0, 8)}`;
  throw new Error(`live site runs ${live.slice(0, 8)}, but ${branch} is at ${sha.slice(0, 8)} (${Math.round(age)} minutes old): the latest deploy probably failed — check Railway`);
});

// 2. Key pages.
const unit = (await (await get("/api/health/index")).json().catch(() => ({}))).unit ?? "dsd";
const communities = unit === "dhs" ? "/community-briefs" : "/minnesota-communities";
for (const path of ["/", "/learn", "/library", communities, "/program-introduction", "/ask", "/journal", "/learn/equity-toolkit",
  "/learn/leadership/development/listen-and-adapt", "/learn/racism-and-antiracism/neutral-rules", "/r/community-somali", "/home", "/community-outreach"]) {
  await check("Pages", path, () => expectOk(path));
}

// 3. Recordings.
const audio = async (path) => {
  const response = await get(path, { method: "GET", headers: { ...browser, range: "bytes=0-1023" } });
  await response.body?.cancel();
  if (![200, 206].includes(response.status)) throw new Error(`${path} answered ${response.status}`);
  const type = response.headers.get("content-type") ?? "";
  if (!/^(audio|video)\//.test(type)) throw new Error(`${path} is ${type}, not audio or video`);
  return response.status;
};
const KELLY = ["leadership-purpose-and-power", "leadership-listen-and-adapt", "leadership-capstone-equity-in-action", "racism-naming-racism", "racism-neutral-rules", "racism-capstone"];
const BRIEFS = ["somali", "hmong", "karen", "native-american", "african-american", "latino", "ukrainian"];
await check("Recordings", `Kelly's readings (${KELLY.length} sampled)`, async () => { for (const id of KELLY) await audio(`/audio/kelly-readings/${id}.mp3`); return "all served"; });
await check("Recordings", `Brief introductions in the owner's voice (${BRIEFS.length} sampled)`, async () => { for (const id of BRIEFS) await audio(`/equity-toolkit-additions/audio/${id}.mp3`); return "all served"; });
await check("Recordings", "The short introduction", () => audio("/audio/program-introduction-short.mp3"));
await check("Recordings", "Communities films", async () => { await audio("/brief-video/What-Happens-Next.mp4"); await audio("/brief-video/Communities.mp4"); return "both served"; });

// 4. Security headers.
await check("Security", "Headers on a page", async () => {
  const response = await get("/learn"); await response.body?.cancel();
  const missing = ["x-content-type-options", "x-frame-options", "referrer-policy", "permissions-policy", "x-robots-tag", "strict-transport-security"].filter(h => !response.headers.get(h));
  if (missing.length) throw new Error(`missing: ${missing.join(", ")}`);
  return "all present";
});

// 5. Search finds the canonical sources.
const SEARCHES = [
  ["Summarize the Somali community brief.", "community-somali"],
  ["What does the Hmong community brief say?", "community-hmong"],
  ["What should I know before working with American Indian communities in Minnesota?", "community-native-american"],
  ["Who do I contact before reaching out to a Tribal Nation?", "community-tribal-nations"],
];
for (const [question, expected] of SEARCHES) {
  await check("Search", question, async () => {
    const body = await (await get(`/api/search?q=${encodeURIComponent(question)}`, { headers: { ...browser, accept: "application/json" } })).json();
    const ids = (body.results ?? []).map(result => String(result.id ?? ""));
    const rank = ids.findIndex(id => id === expected || id.startsWith(`${expected}--`));
    if (rank < 0 || rank > 2) throw new Error(`${expected} was ${rank < 0 ? "not found" : `at position ${rank + 1}`}`);
    return `found at position ${rank + 1}`;
  });
}

// 6. Ask answers with sources.
await check("Ask", "One question answered with sources", async () => {
  const response = await fetch(`${base}/api/ask`, { method: "POST", headers: { ...browser, "content-type": "application/json", origin: base }, body: JSON.stringify({ question: "What is the first step in an equity analysis?" }), signal: AbortSignal.timeout(120_000) });
  const text = await response.text();
  if (!response.ok) throw new Error(`Ask answered ${response.status}`);
  // A plain request gets one JSON answer; a streamed one gets lines whose last holds the result.
  const events = text.split("\n").filter(Boolean).map(line => { try { return JSON.parse(line); } catch { return null; } }).filter(Boolean);
  const done = events.find(event => event.answer || event.result) ?? {};
  const result = done.result ?? done;
  const citations = (result.citations ?? []).length;
  if (!result.answer || citations === 0) throw new Error(`answer ${result.answer ? "had no sources" : "was empty"}`);
  return `${citations} sources, ${result.timings?.total_ms ?? "?"} ms`;
});

// 7. Ask's voice speaks.
await check("Voices", "Ask read-aloud (John) speaks", async () => {
  const response = await fetch(`${base}/api/ask/read-aloud`, { method: "POST", headers: { ...browser, "content-type": "application/json", origin: base, "sec-fetch-site": "same-origin" }, body: JSON.stringify({ text: "This is the daily voice check." }), signal: AbortSignal.timeout(180_000) });
  const text = await response.text();
  if (!response.ok) throw new Error(`read-aloud answered ${response.status}: ${text.slice(0, 120)}`);
  if (!text.includes('"audio"')) throw new Error("no audio in the reply");
  return "audio returned";
});

const failed = results.filter(r => !r.ok);
const lines = [
  `## ${unit === "dhs" ? "One DHS" : "One DSD"} · ${site}`,
  "",
  failed.length ? `**${failed.length} of ${results.length} checks failed.**` : `**All ${results.length} checks passed.**`,
  "",
  "| Area | Check | Result | Detail |",
  "|---|---|---|---|",
  ...results.map(r => `| ${r.area} | ${r.name.replace(/\|/g, "/")} | ${r.ok ? "passed" : "**failed**"} | ${String(r.detail).replace(/\|/g, "/").replace(/\n/g, " ").slice(0, 160)} |`),
  "",
];
writeFileSync(out, lines.join("\n"));
writeFileSync(out.replace(/\.md$/, ".json"), JSON.stringify({ site: base, unit, at: new Date().toISOString(), passed: results.length - failed.length, failed: failed.length, results }, null, 1));
console.log(lines.join("\n"));
process.exit(failed.length ? 1 : 0);
