/**
 * Canonical sources come first: the live retrieval check.
 *
 *   npm run ask:canonical -- --base https://dsd.example.org
 *
 * For every case in evals/ask/canonical-retrieval.jsonl it asks the library search (GET /api/search, which makes
 * no paid call) and records where the expected canonical source came in the results. It exits with a failure
 * when any case misses. Requests go one at a time with a pause between them.
 *
 * Options
 *   --base <url>        the site to check (or ASK_EVAL_BASE)
 *   --file <path>       the acceptance set (default evals/ask/canonical-retrieval.jsonl)
 *   --out <dir>         where the receipt is written (default output)
 *   --pause <ms>        wait between requests (default 1500)
 *   --only <text>       run only cases whose id contains this text
 *   --probe-missing     for each miss, also check that the source's page is published (GET /r/<slug>) and whether
 *                       a search for its title returns it, to tell a ranking problem from a missing index entry
 *   --ask               also put a capped sample to POST /api/ask and check which sources the answer cites.
 *                       This makes paid model calls on the site; it is off unless asked for.
 *   --ask-limit <n>     how many cases the sample holds (default 6)
 *
 * Only the synthetic questions in the acceptance set are sent. No cookie, role, history or attachment goes with
 * them, and nothing from a real staff conversation is ever used.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

type Case = { id: string; source: string; form: string; question: string; expect: string[]; maxRank: number; title: string; ask?: boolean;
  /** Resources that must not be among the results: readings about a different community with a similar name. */
  absent?: string[] };
type SearchReceipt = { id: string; source: string; form: string; question: string; status: number; returned: string[]; expected: string[]; rank: number; maxRank: number; pass: boolean; ms: number; error?: string;
  probe?: { published: Record<string, number>; titleSearchRank: number; titleSearchReturned: string[] } };
type AskReceipt = { id: string; question: string; status: number; cited: string[]; expected: string[]; pass: boolean; ms: number; error?: string };

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const value = (name: string, fallback = "") => { const at = args.indexOf(`--${name}`); return at >= 0 && args[at + 1] && !args[at + 1].startsWith("--") ? args[at + 1] : fallback; };

const base = (value("base") || process.env.ASK_EVAL_BASE || "").replace(/\/+$/, "");
if (!/^https?:\/\/[^/]+$/.test(base)) { console.error("Give the site to check: npm run ask:canonical -- --base https://…"); process.exit(2); }
const file = resolve(value("file", "evals/ask/canonical-retrieval.jsonl"));
const outDir = resolve(value("out", "output"));
const pause = Math.max(250, Number(value("pause", "1500")) || 1500);
const only = value("only");
const askLimit = Math.max(1, Math.min(20, Number(value("ask-limit", "6")) || 6));

const cases: Case[] = readFileSync(file, "utf8").split("\n").filter(line => line.trim()).map(line => JSON.parse(line)).filter((entry: Case) => !only || entry.id.includes(only));
if (!cases.length) { console.error("No cases to run."); process.exit(2); }

const wait = (ms: number) => new Promise(done => setTimeout(done, ms));
const matches = (want: string, slug: string) => want.endsWith("*") ? slug.startsWith(want.slice(0, -1)) : want === slug;
const rankOf = (expected: string[], returned: string[]) => returned.findIndex(slug => expected.some(want => matches(want, slug)));

async function searchFor(text: string): Promise<{ status: number; returned: string[]; error?: string }> {
  try {
    const response = await fetch(`${base}/api/search?q=${encodeURIComponent(text.slice(0, 300))}`, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(60_000) });
    if (!response.ok) return { status: response.status, returned: [], error: `HTTP ${response.status}` };
    const body = await response.json() as { results?: Array<{ id?: unknown }> };
    return { status: response.status, returned: (body.results ?? []).map(result => String(result.id ?? "")).filter(Boolean) };
  } catch (error) { return { status: 0, returned: [], error: error instanceof Error ? error.message : String(error) }; }
}

async function published(slug: string): Promise<number> {
  try { return (await fetch(`${base}/r/${encodeURIComponent(slug)}`, { redirect: "manual", signal: AbortSignal.timeout(60_000) })).status; }
  catch { return 0; }
}

const started = new Date();
const search: SearchReceipt[] = [];
for (const entry of cases) {
  const t = performance.now();
  const found = await searchFor(entry.question);
  const rank = rankOf(entry.expect, found.returned);
  const receipt: SearchReceipt = { id: entry.id, source: entry.source, form: entry.form, question: entry.question, status: found.status, returned: found.returned, expected: entry.expect, rank, maxRank: entry.maxRank,
    pass: rank >= 0 && rank <= entry.maxRank, ms: Math.round(performance.now() - t), ...(found.error ? { error: found.error } : {}) };
  const unwanted = (entry.absent ?? []).filter(not => found.returned.some(slug => matches(not, slug)));
  if (unwanted.length) { receipt.pass = false; receipt.error = `returned a reading about another community: ${unwanted.join(", ")}`; }
  if (!receipt.pass && flag("probe-missing")) {
    const slugs = entry.expect.filter(want => !want.endsWith("*") && !want.startsWith("site-"));
    const status: Record<string, number> = {};
    for (const slug of slugs) { await wait(pause); status[slug] = await published(slug); }
    await wait(pause);
    const byTitle = await searchFor(entry.title);
    receipt.probe = { published: status, titleSearchRank: rankOf(entry.expect, byTitle.returned), titleSearchReturned: byTitle.returned };
  }
  search.push(receipt);
  console.log(`${receipt.pass ? "pass" : "MISS"}  ${entry.id}  rank ${rank}${found.error ? `  (${found.error})` : ""}`);
  await wait(pause);
}

const asked: AskReceipt[] = [];
if (flag("ask")) {
  const flagged = cases.filter(entry => entry.ask);
  for (const entry of (flagged.length ? flagged : cases).slice(0, askLimit)) {
    const t = performance.now();
    let status = 0, cited: string[] = [], error = "";
    try {
      const response = await fetch(`${base}/api/ask`, { method: "POST", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify({ question: entry.question, history: [] }), signal: AbortSignal.timeout(180_000) });
      status = response.status;
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const body = await response.json() as { citations?: Array<{ slug?: unknown }> };
      cited = (body.citations ?? []).map(citation => String(citation.slug ?? "")).filter(Boolean);
    } catch (problem) { error = problem instanceof Error ? problem.message : String(problem); }
    const pass = rankOf(entry.expect, cited) >= 0;
    asked.push({ id: entry.id, question: entry.question, status, cited, expected: entry.expect, pass, ms: Math.round(performance.now() - t), ...(error ? { error } : {}) });
    console.log(`${pass ? "pass" : "MISS"}  ask  ${entry.id}  cited ${cited.join(", ") || "nothing"}${error ? `  (${error})` : ""}`);
    await wait(pause);
  }
}

const count = (rows: Array<{ pass: boolean }>) => ({ cases: rows.length, passed: rows.filter(row => row.pass).length, missed: rows.filter(row => !row.pass).length });
const byForm = Object.fromEntries([...new Set(search.map(row => row.form))].map(form => [form, count(search.filter(row => row.form === form))]));
// A source the search never returned for any of its cases, at any rank. With --probe-missing the receipt also says
// whether its page is published and whether a search for its own title finds it.
const returnedAnywhere = new Set(search.flatMap(row => [...row.returned, ...(row.probe?.titleSearchReturned ?? [])]));
const neverReturned = [...new Set(search.flatMap(row => row.expected.filter(want => !want.endsWith("*"))))]
  .filter(slug => !returnedAnywhere.has(slug))
  .filter(slug => search.filter(row => row.expected.includes(slug)).every(row => !row.expected.some(want => row.returned.some(got => matches(want, got)))))
  .sort();
const receipt = { timestamp: started.toISOString(), finished: new Date().toISOString(), base, file: value("file", "evals/ask/canonical-retrieval.jsonl"), mode: flag("ask") ? "search+ask" : "search",
  totals: { search: count(search), byForm, ...(flag("ask") ? { ask: count(asked) } : {}) }, neverReturned, search, ...(flag("ask") ? { ask: asked } : {}) };
mkdirSync(outDir, { recursive: true });
const name = `canonical-retrieval-${new URL(base).hostname}-${started.toISOString().replace(/[:.]/g, "-")}.json`;
writeFileSync(resolve(outDir, name), JSON.stringify(receipt, null, 2) + "\n");
console.log(JSON.stringify({ receipt: resolve(outDir, name), ...receipt.totals, neverReturned: neverReturned.length }));
process.exit(search.some(row => !row.pass) || asked.some(row => !row.pass) ? 1 : 0);
