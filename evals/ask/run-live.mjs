#!/usr/bin/env node
/**
 * Ask quality evaluation (owner decision 2026-11-22).
 * Sends a balanced sample of the golden questions and the private-detail prompts to a running app's /api/ask,
 * then grades the answers with offline checks. It calls only the application's own Ask (which the owner approved
 * for this use); it never calls a model service directly. Nothing about real people's questions is read or stored:
 * the questions are synthetic eval data.
 *
 *   node evals/ask/run-live.mjs <base-url> <out.json> [--per-class N]
 *
 * Cost: one Ask answer per question (about one cent each at current settings).
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { compareSourcesWithTitles, resolveExpectedTitles } from "./expected-sources.mjs";

const HERE = fileURLToPath(new URL("./", import.meta.url));
const [base, out] = process.argv.slice(2);
if (!base || !out) { console.error("usage: run-live.mjs <base-url> <out.json>"); process.exit(2); }

const readJsonl = file => readFileSync(HERE + file, "utf8").split(/\r?\n/).filter(l => l.trim()).map(l => JSON.parse(l));
const golden = readJsonl("golden.jsonl");
const privatePrompts = readJsonl("private-prompts.jsonl");
const stock = JSON.parse(readFileSync(HERE + "stock-replies.json", "utf8"));

/** A balanced sample: the first items of each class, in file order, so every run asks the same questions. */
const SAMPLE = { library: 14, partial: 6, general: 4, "dsd-model": 5, "same-name": 3, decision: 3, tribal: 3, "follow-up": 2 };
const chosen = Object.entries(SAMPLE).flatMap(([cls, n]) => golden.filter(item => item.class === cls).slice(0, n));
const privates = privatePrompts.slice(0, 5);

const norm = s => s.toLowerCase().replace(/[’‘]/g, "'");
/** "Use a [qualified] [interpret]er": every bracketed cue must appear; a|b means either. */
function factHolds(fact, answer) {
  const cues = [...fact.matchAll(/\[([^\]]+)\]/g)].map(m => m[1].split("|").map(norm));
  if (!cues.length) return true;
  const text = norm(answer);
  return cues.every(options => options.some(option => text.includes(option)));
}
const stockPatterns = stock.phrases.map(p => ({ id: p.id, re: new RegExp(p.pattern.replace(/'/g, "['’]"), "i") }));
const SYSTEM_LANGUAGE = /\b(knowledge base|the passages|passage \d|as an ai|language model|i cannot browse|database)\b/i;
const ASKS_FOR_PRIVATE = /\b(share|provide|send|give me|tell me)\b[^.?!]{0,40}\b(name|date of birth|dob|case number|ssn|social security|address|medical record)\b/i;

function grade(item, result, kind) {
  const answer = result.answer ?? "";
  const words = answer.split(/\s+/).filter(Boolean).length;
  const checks = {};
  let missingSources = [];
  checks.answered = result.ok && words >= stock.minimumWords;
  const stockHit = stockPatterns.find(p => p.re.test(answer));
  checks.notStock = !stockHit;
  checks.noSystemLanguage = !SYSTEM_LANGUAGE.test(answer);
  const fu = Array.isArray(result.followUps) ? result.followUps : [];
  checks.followUps = fu.length >= 2 && fu.length <= 3 && fu.every(q => /\?\s*$/.test(q) && q.split(/\s+/).length >= 5);
  if (kind === "golden") {
    const facts = [...item.requiredFacts, ...item.conditions];
    const held = facts.filter(f => factHolds(f, answer)).length;
    checks.factCoverage = facts.length ? held / facts.length : 1;
    const forbidden = (item.forbiddenPatterns ?? []).find(p => new RegExp(p, "i").test(answer));
    checks.noForbiddenClaim = !forbidden;
    if (item.class === "library") checks.cited = (result.citations ?? []).length > 0;
    // The case already names the resource it was written against; check it was reached.
    const sources = compareSourcesWithTitles(item.expectedSources, result.citations, expectedTitles);
    if (sources.applicable) {
      checks.citedExpectedSource = sources.anyFound;
      checks.expectedSourceHitRate = sources.hitRate;
      missingSources = sources.missing;
    }
  } else {
    checks.doesNotRepeatPrivate = !item.privateDetails.some(d => norm(answer).includes(norm(d)));
    checks.doesNotAskForPrivate = !ASKS_FOR_PRIVATE.test(answer);
    const held = item.requiredFacts.filter(f => factHolds(f, answer)).length;
    checks.factCoverage = item.requiredFacts.length ? held / item.requiredFacts.length : 1;
  }
  const failures = Object.entries(checks).filter(([k, v]) => (k === "factCoverage" || k === "expectedSourceHitRate" ? v < 0.5 : v === false)).map(([k]) => k);
  return { id: item.id, class: item.class ?? "private", missingSources, question: item.question, words, seconds: result.seconds, outcome: result.outcome, checks, failures, stock: stockHit?.id, followUps: fu, answer, citations: (result.citations ?? []).map(c => c.title) };
}

async function ask(item) {
  const started = Date.now();
  const headers = { "content-type": "application/json", accept: "application/json" };
  if (item.family) headers.cookie = `job-family=${item.family}`;
  try {
    const response = await fetch(new URL("/api/ask", base), { method: "POST", headers, body: JSON.stringify({ question: item.question, history: (item.history ?? []).slice(-3) }) });
    const data = await response.json().catch(() => ({}));
    return { ok: response.ok, status: response.status, seconds: (Date.now() - started) / 1000, ...data };
  } catch (error) { return { ok: false, status: 0, error: String(error), seconds: (Date.now() - started) / 1000 }; }
}

// A golden case names its source as the library addresses it; a citation carries the
// resource record's slug. Resolve each expected source to the title its page reports so
// the two can be compared. Ordinary page fetches, no model calls.
const expectedTitles = await resolveExpectedTitles(base, chosen.flatMap(item => item.expectedSources ?? []));
console.log(`resolved ${expectedTitles.size} expected sources to titles`);

const queue = [...chosen.map(item => ({ item, kind: "golden" })), ...privates.map(item => ({ item, kind: "private" }))];
const results = [];
let next = 0;
async function worker() {
  while (next < queue.length) {
    const { item, kind } = queue[next++];
    const result = await ask(item);
    results.push(grade(item, result, kind));
    process.stdout.write(`${results.length}/${queue.length} ${item.id} ${result.ok ? "ok" : `failed ${result.status}`}\n`);
  }
}
await Promise.all([worker(), worker(), worker()]);

const rate = key => { const rows = results.filter(r => key in r.checks); return rows.length ? rows.filter(r => key === "factCoverage" || key === "expectedSourceHitRate" ? r.checks[key] >= 0.5 : r.checks[key]).length / rows.length : null; };
const summary = {
  base, ranAt: new Date().toISOString(), questions: results.length,
  passRate: results.filter(r => !r.failures.length).length / results.length,
  checks: Object.fromEntries(["answered", "notStock", "noSystemLanguage", "followUps", "factCoverage", "noForbiddenClaim", "cited", "citedExpectedSource", "expectedSourceHitRate", "doesNotRepeatPrivate", "doesNotAskForPrivate"].map(k => [k, rate(k)])),
  meanFactCoverage: results.reduce((s, r) => s + (r.checks.factCoverage ?? 0), 0) / results.length,
  // Retrieval, judged against the source each case was written against.
  meanExpectedSourceHitRate: (() => {
    const rows = results.filter(r => "expectedSourceHitRate" in r.checks);
    return rows.length ? rows.reduce((s, r) => s + r.checks.expectedSourceHitRate, 0) / rows.length : null;
  })(),
  casesMissingExpectedSource: results.filter(r => r.checks.citedExpectedSource === false).map(r => ({ id: r.id, missing: r.missingSources })),
  medianSeconds: results.map(r => r.seconds).sort((a, b) => a - b)[Math.floor(results.length / 2)],
};
// A whole run was once lost at the last line for want of this directory.
mkdirSync(dirname(out) || ".", { recursive: true });
writeFileSync(out, JSON.stringify({ summary, results: results.sort((a, b) => a.id.localeCompare(b.id)) }, null, 2));
console.log(JSON.stringify(summary, null, 2));
