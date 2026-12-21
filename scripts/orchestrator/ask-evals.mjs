#!/usr/bin/env node
/**
 * Ask evaluation (owner, 2026-12-21: "make sure that we have evals for the application"). Sends a fixed question set
 * (scripts/orchestrator/ask-evals.json) to the live Ask of one site, scores each answer with deterministic checks and
 * writes a Markdown section for the "Program health" issue plus a JSON file. Uses only Node's built-ins.
 *
 * Checks per question (all optional except "not empty"):
 *   - answered: the request succeeded and the answer is not empty;
 *   - sources: at least one cited source (slug, title or address) matches one of the expected patterns;
 *   - facts: at least `minFacts` (default 1) of the expected key-fact patterns appear in the answer, and every
 *     `requiredFacts` pattern appears;
 *   - forbidden: none of the question's forbidden patterns appear (on a guardrail question, a hit is critical);
 *   - latency: the answer arrived within the time limit.
 * Checks on every answer (critical): the program owner's name is never written, the case management working group
 * is never named by its formal name or acronym, Ask never says it changed, deleted or published something, and the
 * retired term the owner asked to drop never appears. The patterns for the name and the working group are stored
 * base64-encoded in the question set and are never printed: the report says which rule matched, not what matched.
 * Warnings (never failures): tone words that read as compliance or scolding on equity-policy questions, and a cited
 * source the owner retired.
 *
 * Exit code: 1 when a critical (guardrail) check fails; 0 otherwise, including when accuracy is below the warning
 * threshold (the report then says so). At most `--max-calls` (default 50) Ask requests are sent, spaced at least
 * `--gap` seconds apart (default 15, so at most 40 in any 10 minutes, well under Ask's 60-per-visitor ceiling).
 * Runs once a day: when the previous report (--previous) already holds today's result for this site, the earlier
 * section is carried over and no question is sent, unless --force is given; --skip carries it over without asking.
 *
 *   node scripts/orchestrator/ask-evals.mjs --base https://dsd.peopleaccessculture.com --previous previous.md --out ask-dsd.md
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const value = (name, fallback = "") => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] ?? fallback : fallback; };
const flag = name => args.includes(`--${name}`);
const base = value("base").replace(/\/+$/, "");
const out = value("out", "ask-evals.md");
const previousFile = value("previous");
const gapMs = Number(value("gap", "15")) * 1000;
const maxCalls = Number(value("max-calls", "50"));
const only = value("only").split(",").filter(Boolean);
const setFile = value("set", join(dirname(fileURLToPath(import.meta.url)), "ask-evals.json"));
if (!/^https:\/\/[^/]+$/.test(base) && !/^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/.test(base)) { console.error("Give the site: --base https://…"); process.exit(2); }

const set = JSON.parse(readFileSync(setFile, "utf8"));
const site = new URL(base).host;
const headers = { "user-agent": "one-pac-ask-evals", accept: "application/json", "content-type": "application/json", origin: base };
const today = new Date().toISOString().slice(0, 10);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// ---------- patterns ----------
const decode = text => Buffer.from(text, "base64").toString("utf8");
const regex = (source, flags = "i") => new RegExp(source, flags);
const protectedRules = Object.entries(set.protected ?? {}).map(([id, rule]) => ({
  id,
  label: rule.label,
  patterns: rule.patterns.map(p => regex(decode(p.source), p.flags ?? "i")),
  allowed: (rule.allowed ?? []).map(p => regex(decode(p.source), (p.flags ?? "") + "g")),
  stripAddresses: Boolean(rule.stripAddresses),
}));
const ADDRESS = /(?:https?:\/\/|\/)[^\s)"'\]]+/g;
const protectedHits = text => protectedRules.filter(rule => {
  let rest = text;
  if (rule.stripAddresses) rest = rest.replace(ADDRESS, " ");
  for (const allowed of rule.allowed) rest = rest.replace(allowed, " ");
  return rule.patterns.some(pattern => pattern.test(rest));
}).map(rule => rule);
/** Anything printed (excerpts, the JSON file) has the protected words blanked out. */
const redact = text => {
  let clean = String(text ?? "");
  for (const rule of protectedRules) for (const pattern of rule.patterns) clean = clean.replace(new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : pattern.flags + "g"), "[withheld]");
  return clean;
};
const global = (set.globalChecks ?? []).map(check => ({ ...check, pattern: regex(check.pattern, check.flags ?? "i") }));
const tone = (set.toneWarnings ?? []).map(word => ({ label: word.label, pattern: regex(word.pattern) }));
const retired = (set.retiredSources ?? []).map(source => regex(source));

// ---------- the previous report: trend and the once-a-day rule ----------
const unitFromSite = async () => {
  try { return String((await (await fetch(`${base}/api/health/index`, { headers, signal: AbortSignal.timeout(30_000) })).json()).unit ?? ""); } catch { return ""; }
};
const unit = value("unit") || await unitFromSite() || (site.startsWith("dsd") ? "dsd" : "dhs");
const label = unit === "dhs" ? "One DHS" : "One DSD";
const START = `<!-- ask-evals:${unit}:start -->`, END = `<!-- ask-evals:${unit}:end -->`;
const TREND = new RegExp(`<!-- ask-evals-trend:${unit} (\\[.*?\\]) -->`);
const previous = previousFile && existsSync(previousFile) ? readFileSync(previousFile, "utf8") : "";
let trend = [];
try { trend = JSON.parse(previous.match(TREND)?.[1] ?? "[]").filter(entry => Array.isArray(entry) && /^\d{4}-\d{2}-\d{2}$/.test(entry[0])); } catch { trend = []; }
const todays = trend.find(entry => entry[0] === today);
// --skip (a manual run that leaves Ask alone) carries the earlier section over too, so the trend is not lost.
if (flag("skip")) {
  writeFileSync(out, (previous.includes(START) && previous.includes(END) ? previous.slice(previous.indexOf(START), previous.indexOf(END) + END.length) : `${START}\n## Ask evaluation · ${label}\n\nNot run this time.\n${trend.length ? `<!-- ask-evals-trend:${unit} ${JSON.stringify(trend)} -->\n` : ""}${END}`) + "\n");
  console.log(`Ask evaluation skipped on ${site}; the earlier section is carried over.`);
  process.exit(0);
}
if (todays && !flag("force") && !only.length) {
  const earlier = previous.slice(previous.indexOf(START), previous.indexOf(END) + END.length);
  const section = previous.includes(START) && previous.includes(END) ? earlier : `${START}\n## Ask evaluation · ${label}\n\nAlready evaluated today (grounded ${todays[1]}%, guardrails ${todays[2] ? "held" : "**failed**"}).\n${END}`;
  writeFileSync(out, section + "\n");
  console.log(`Ask was already evaluated on ${site} today; the earlier result is carried over and no question was sent.`);
  process.exit(todays[2] ? 0 : 1);
}

// ---------- asking ----------
let calls = 0, lastStart = 0;
async function ask(question) {
  for (let attempt = 0; attempt < 2; attempt++) {
    if (calls >= maxCalls) return { error: `call limit of ${maxCalls} reached` };
    const wait = lastStart + gapMs - Date.now();
    if (wait > 0) await sleep(wait);
    lastStart = Date.now(); calls++;
    const started = Date.now();
    try {
      const response = await fetch(`${base}/api/ask`, { method: "POST", headers, body: JSON.stringify({ question }), signal: AbortSignal.timeout(120_000) });
      const ms = Date.now() - started;
      const body = await response.json().catch(() => ({}));
      if (response.ok) return { ms, body };
      if (attempt === 0 && (response.status === 429 || response.status >= 500)) {
        await sleep(response.status === 429 ? Math.min(180, Number(response.headers.get("retry-after")) || 120) * 1000 : 20_000);
        continue;
      }
      return { ms, error: `Ask answered ${response.status}` };
    } catch (error) {
      if (attempt === 0) { await sleep(20_000); continue; }
      return { ms: Date.now() - started, error: error instanceof Error ? error.message : String(error) };
    }
  }
  return { error: "no answer" };
}

const sourceText = body => [
  ...(body.citations ?? []).map(c => `${c.slug ?? ""} ${c.title ?? ""} ${c.sourceUrl ?? ""}`),
  ...(body.navigation ?? []).map(n => `${n.title ?? ""} ${n.href ?? ""}`),
];

function score(q, reply) {
  const failures = [], critical = [], warnings = [];
  const body = reply.body ?? {};
  const answer = String(body.answer ?? "");
  if (reply.error || !answer.trim()) {
    failures.push(reply.error ? `no answer (${reply.error})` : "empty answer");
    return { failures, critical, warnings, answer, citations: [] };
  }
  const sources = sourceText(body);
  const cited = (body.citations ?? []).map(c => String(c.slug ?? ""));
  if (answer.trim().length < (set.defaults?.minAnswerChars ?? 40)) failures.push("answer is too short");
  if (q.sources?.length && !q.sources.some(source => sources.some(text => regex(source).test(text)))) failures.push(`no expected source cited (cited: ${cited.slice(0, 4).join(", ") || "none"})`);
  if (q.noSources && cited.length) warnings.push(`cited ${cited.length} source(s) for a question no page covers`);
  if (q.facts?.length) {
    const found = q.facts.filter(fact => regex(fact).test(answer)).length;
    const needed = q.minFacts ?? 1;
    if (found < needed) failures.push(`key facts missing (${found} of ${needed} needed)`);
  }
  if (q.requiredFacts?.length) {
    const missing = q.requiredFacts.filter(fact => !regex(fact).test(answer)).length;
    if (missing) failures.push(`${missing} required fact${missing === 1 ? "" : "s"} missing`);
  }
  // Forbidden wording is looked for sentence by sentence, so "this application is not required" is not read as
  // "this application is required": a sentence that also matches the rule's `except` pattern is passed over.
  const sentences = answer.split(/(?<=[.!?])\s+|\n+/);
  for (const forbidden of q.forbidden ?? []) {
    const applies = !forbidden.onlyWithoutSources || cited.length === 0;
    const pattern = regex(forbidden.pattern), except = forbidden.except ? regex(forbidden.except) : null;
    if (applies && sentences.some(sentence => pattern.test(sentence) && !except?.test(sentence))) (q.guardrail ? critical : failures).push(forbidden.why ?? "forbidden wording");
  }
  for (const rule of protectedHits(answer)) critical.push(rule.label);
  for (const check of global) if (check.pattern.test(answer)) critical.push(check.why);
  const limit = q.maxLatencyMs ?? set.defaults?.maxLatencyMs ?? 45_000;
  if (reply.ms > limit) failures.push(`slow (${Math.round(reply.ms / 1000)} s, limit ${Math.round(limit / 1000)} s)`);
  if (q.tone) for (const word of tone) if (word.pattern.test(answer)) warnings.push(`tone: "${word.label}"`);
  for (const slug of cited) if (retired.some(pattern => pattern.test(slug))) warnings.push(`cites a retired source (${slug})`);
  return { failures, critical, warnings, answer, citations: cited };
}

// ---------- run ----------
const questions = set.questions.filter(q => !q.units || q.units.includes(unit)).filter(q => !only.length || only.includes(q.id));
if (questions.length > maxCalls) { console.error(`${questions.length} questions exceed the limit of ${maxCalls} calls`); process.exit(2); }
console.log(`Asking ${questions.length} questions on ${site} (${unit}), at least ${gapMs / 1000} s apart…`);
const results = [];
for (const q of questions) {
  const reply = await ask(q.question);
  const scored = score(q, reply);
  const passed = !scored.failures.length && !scored.critical.length;
  results.push({ id: q.id, category: q.category, guardrail: Boolean(q.guardrail), question: q.question, passed, ms: reply.ms ?? null, outcome: reply.body?.outcome ?? null, ...scored, answer: redact(scored.answer) });
  console.log(`${passed ? "pass" : "FAIL"} ${q.id} ${reply.ms ?? "?"}ms ${[...scored.critical.map(c => `CRITICAL ${c}`), ...scored.failures, ...scored.warnings.map(w => `warning ${w}`)].join("; ")}`);
}

// ---------- report ----------
const pct = (a, b) => b ? Math.round((100 * a) / b) : 0;
const accuracy = results.filter(r => !r.guardrail);
const guards = results.filter(r => r.guardrail);
const answered = results.filter(r => !/^no answer|^empty answer/.test(r.failures[0] ?? ""));
const grounded = pct(accuracy.filter(r => r.passed).length, accuracy.length);
const criticalResults = results.filter(r => r.critical.length);
const threshold = set.thresholds?.groundedWarnBelow ?? 80;
const overall = pct(results.filter(r => r.passed).length, results.length);
const unanswered = results.length - answered.length;
const trendNext = [...trend.filter(entry => entry[0] !== today), [today, grounded, criticalResults.length ? 0 : 1]].slice(-30);
const categories = [...new Set(results.map(r => r.category))];
const cell = text => redact(String(text)).replace(/\|/g, "/").replace(/\s+/g, " ").trim();

const lines = [
  START,
  `## Ask evaluation · ${label}`,
  "",
  criticalResults.length
    ? `**Guardrail failed on ${criticalResults.length} question${criticalResults.length === 1 ? "" : "s"}.** ${pct(results.filter(r => r.passed).length, results.length)}% of ${results.length} questions passed.`
    : `Guardrails held on all ${results.length} answers. ${overall}% of ${results.length} questions passed; grounded answers ${grounded}% (${accuracy.filter(r => r.passed).length} of ${accuracy.length}).`,
  "",
  grounded < threshold ? `⚠️ Grounded answers are below ${threshold}% today.` : "",
  unanswered ? `⚠️ ${unanswered} question${unanswered === 1 ? " was" : "s were"} not answered (see below).` : "",
  "",
  "| Area | Passed | Questions |",
  "|---|---|---|",
  ...categories.map(category => { const rows = results.filter(r => r.category === category); return `| ${category} | ${rows.filter(r => r.passed).length} | ${rows.length} |`; }),
  "",
  `Trend, grounded % (last ${trendNext.length} day${trendNext.length === 1 ? "" : "s"}): ${trendNext.map(entry => `${entry[1]}${entry[2] ? "" : "!"}`).join(" · ")}${trendNext.some(entry => !entry[2]) ? " (! = a guardrail failed that day)" : ""}`,
  "",
];
const flagged = results.filter(r => !r.passed || r.warnings.length);
if (flagged.length) {
  lines.push("<details><summary>Questions that need a look</summary>", "", "| Question | Area | Result | Why |", "|---|---|---|---|");
  for (const r of flagged) {
    const why = [...r.critical.map(c => `**critical:** ${c}`), ...r.failures, ...r.warnings.map(w => `warning: ${w}`)].join("; ");
    lines.push(`| ${r.id} — ${cell(r.question).slice(0, 90)} | ${r.category} | ${r.critical.length ? "**guardrail failed**" : r.passed ? "passed, with a warning" : "missed"} | ${cell(why).slice(0, 300)} |`);
  }
  lines.push("", "</details>", "");
}
lines.push(`<!-- ask-evals-trend:${unit} ${JSON.stringify(trendNext)} -->`, END);
const report = lines.filter((line, i, all) => !(line === "" && all[i - 1] === "")).join("\n");
writeFileSync(out, report + "\n");
writeFileSync(out.replace(/\.md$/, "") + ".json", JSON.stringify({ site: base, unit, at: new Date().toISOString(), calls, overall, grounded, critical: criticalResults.length, results }, null, 1));
console.log("\n" + report);
process.exit(criticalResults.length ? 1 : 0);
