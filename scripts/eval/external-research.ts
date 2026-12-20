/**
 * External research: the live acceptance run.
 *
 *   npm run ask:external -- --base https://dsd.example.org [--limit N]
 *
 * It puts synthetic questions from evals/ask/external-research.jsonl to POST /api/ask, one at a time with a pause,
 * and checks what came back: questions that need published research must cite a study, questions that need the
 * current web must cite a page by its publisher's own address, and questions that must not search outside must
 * not. Every cited outside address is then requested once to see that it answers.
 *
 * EVERY QUESTION IS A PAID ANSWER on the site it is sent to (the answer model, a web search and, for research
 * questions, one OpenAlex search). The default is 10 questions, spread across the three groups. The number is
 * printed before the first one is sent.
 *
 * Options
 *   --base <url>     the site to check (or ASK_EVAL_BASE)
 *   --limit <n>      how many questions to ask (default 10; the set holds more)
 *   --group <name>   only research, web or none
 *   --only <text>    only cases whose id contains this text
 *   --file <path>    the acceptance set (default evals/ask/external-research.jsonl)
 *   --out <dir>      where the receipt is written (default output)
 *   --pause <ms>     wait between questions (default 3000)
 *   --no-links       do not request the cited addresses
 *
 * It exits 0 when every case passes and every cited address answers (addresses that refuse automated requests,
 * such as 403, are listed and tolerated), 1 when anything fails, 2 when it was not given what it needs.
 * Only the synthetic questions in the set are sent. No cookie, role, history or attachment goes with them.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { addressVerdict, citationList, gradeCase, selectCases, type AskDone, type CitedSource, type ExternalCase } from "../../evals/ask/external-research-grade.ts";

type Case = ExternalCase;
type Done = AskDone & { answer?: string; error?: string };
type Cited = CitedSource & { check?: { status: number; verdict: string; method: string; error?: string } };
type Receipt = { id: string; group: string; question: string; screen?: Case["screen"]; status: number; ms: number; pass: boolean; why: string[]; timings: Done["timings"] | null; citations: Cited[]; answer: string | null; error?: string };

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const value = (name: string, fallback = "") => { const at = args.indexOf(`--${name}`); return at >= 0 && args[at + 1] && !args[at + 1].startsWith("--") ? args[at + 1] : fallback; };

const base = (value("base") || process.env.ASK_EVAL_BASE || "").replace(/\/+$/, "");
if (!/^https?:\/\/[^/]+$/.test(base)) { console.error("Give the site to check: npm run ask:external -- --base https://…"); process.exit(2); }
const file = value("file", "evals/ask/external-research.jsonl");
const outDir = resolve(value("out", "output"));
const pause = Math.max(1000, Number(value("pause", "3000")) || 3000);
const limit = Math.max(1, Math.min(200, Math.floor(Number(value("limit", "10")) || 10)));
const group = value("group");
if (group && !["research", "web", "none"].includes(group)) { console.error("--group takes research, web or none."); process.exit(2); }

const all: Case[] = readFileSync(resolve(file), "utf8").split("\n").filter(line => line.trim()).map(line => JSON.parse(line));
const cases: Case[] = selectCases(all, { limit, group, only: value("only") });
if (!cases.length) { console.error("No cases to run."); process.exit(2); }

const wait = (ms: number) => new Promise(done => setTimeout(done, ms));

/** One question, read as the page reads it: lines of JSON, the last of which ("done") holds the answer. */
async function askOnce(entry: Case): Promise<{ status: number; done: Done | null; ms: number; error?: string }> {
  const started = performance.now();
  try {
    const response = await fetch(`${base}/api/ask`, { method: "POST", headers: { "content-type": "application/json", accept: "application/x-ndjson" },
      body: JSON.stringify({ question: entry.question, history: [], ...(entry.screen ? { screen: entry.screen } : {}) }), signal: AbortSignal.timeout(240_000) });
    const text = await response.text();
    if (!response.ok) return { status: response.status, done: null, ms: Math.round(performance.now() - started), error: `HTTP ${response.status}: ${text.slice(0, 200)}` };
    let done: Done | null = null, failed = "";
    for (const line of text.split("\n")) {
      if (!line.trim()) continue;
      try {
        const event = JSON.parse(line) as Done & { type?: string };
        if (event.type === "done" || (!event.type && event.answer !== undefined)) done = event;
        if (event.type === "error") failed = String(event.error ?? "the site reported an error");
      } catch { /* a partial line */ }
    }
    return { status: response.status, done, ms: Math.round(performance.now() - started), ...(done ? {} : { error: failed || "no finished answer in the reply" }) };
  } catch (error) { return { status: 0, done: null, ms: Math.round(performance.now() - started), error: error instanceof Error ? error.message : String(error) }; }
}

/** Does the cited address answer? HEAD first; GET when a site does not accept HEAD. The page is not read. */
const checked = new Map<string, NonNullable<Cited["check"]>>();
async function checkAddress(address: string): Promise<NonNullable<Cited["check"]>> {
  const known = checked.get(address);
  if (known) return known;
  let result: NonNullable<Cited["check"]> = { status: 0, verdict: "failed", method: "HEAD" };
  for (const method of ["HEAD", "GET"]) {
    try {
      const response = await fetch(address, { method, redirect: "follow", headers: { "user-agent": "ask-acceptance-check/1.0", accept: "text/html,application/pdf;q=0.9,*/*;q=0.5" }, signal: AbortSignal.timeout(20_000) });
      void response.body?.cancel().catch(() => {});
      result = { status: response.status, verdict: addressVerdict(response.status), method };
      if (result.verdict === "ok") break;
    } catch (error) { result = { status: 0, verdict: "failed", method, error: error instanceof Error ? error.message : String(error) }; }
  }
  checked.set(address, result);
  return result;
}

console.log(`External research check: ${cases.length} of ${all.length} questions will be asked on ${base}.`);
console.log("Each one is a paid answer on that site. Stop now (Ctrl+C) if that is not intended.\n");
await wait(3000);

const started = new Date();
const receipts: Receipt[] = [];
for (const [index, entry] of cases.entries()) {
  if (index) await wait(pause);
  const asked = await askOnce(entry);
  const citations: Cited[] = citationList(asked.done?.citations);
  const graded: { pass: boolean; why: string[] } = asked.done ? gradeCase(entry, asked.done) : { pass: false, why: [asked.error ?? "no answer"] };
  if (!flag("no-links")) {
    for (const citation of citations) {
      if (!citation.address) continue;
      citation.check = await checkAddress(citation.address);
      if (citation.check.verdict === "failed") { graded.pass = false; graded.why.push(`cited address did not answer (${citation.check.status || citation.check.error}): ${citation.address}`); }
    }
  }
  receipts.push({ id: entry.id, group: entry.group, question: entry.question, ...(entry.screen ? { screen: entry.screen } : {}), status: asked.status, ms: asked.ms, pass: graded.pass, why: graded.why,
    timings: asked.done?.timings ?? null, citations, answer: asked.done?.answer ?? null, ...(asked.error ? { error: asked.error } : {}) });
  console.log(`${graded.pass ? "pass" : "FAIL"}  ${entry.group.padEnd(8)}  ${entry.id}${graded.why.length ? `\n        ${graded.why.join("\n        ")}` : ""}`);
}

const count = (rows: Array<{ pass: boolean }>) => ({ cases: rows.length, passed: rows.filter(row => row.pass).length, failed: rows.filter(row => !row.pass).length });
const blocked = [...checked].filter(([, check]) => check.verdict === "blocked").map(([address, check]) => ({ address, status: check.status }));
const unanswered = [...checked].filter(([, check]) => check.verdict === "failed").map(([address, check]) => ({ address, status: check.status, ...(check.error ? { error: check.error } : {}) }));
const receipt = { timestamp: started.toISOString(), finished: new Date().toISOString(), base, file, asked: cases.length, inSet: all.length,
  totals: { all: count(receipts), byGroup: Object.fromEntries(["research", "web", "none"].map(name => [name, count(receipts.filter(row => row.group === name))])) },
  addresses: { checked: checked.size, blockedButTolerated: blocked, didNotAnswer: unanswered }, cases: receipts };
mkdirSync(outDir, { recursive: true });
const name = `external-research-${new URL(base).hostname}-${started.toISOString().replace(/[:.]/g, "-")}.json`;
writeFileSync(resolve(outDir, name), JSON.stringify(receipt, null, 2) + "\n");

console.log(`\n${receipt.totals.all.passed} of ${receipt.totals.all.cases} passed.`);
if (blocked.length) console.log(`${blocked.length} cited addresses refused an automated request and were not counted against the run:\n  ${blocked.map(row => `${row.status} ${row.address}`).join("\n  ")}`);
if (unanswered.length) console.log(`${unanswered.length} cited addresses did not answer:\n  ${unanswered.map(row => `${row.status || row.error} ${row.address}`).join("\n  ")}`);
console.log(`Receipt: ${resolve(outDir, name)}`);
process.exit(receipt.totals.all.failed ? 1 : 0);
