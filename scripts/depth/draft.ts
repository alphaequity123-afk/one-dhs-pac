/**
 * Choose the Brief and Working versions of each reading from the reading's own sentences.
 *   node scripts/depth/draft.ts [--limit N] [--sample N] [--kinds a,b] [--concurrency N]
 * Reads data/kb/resources.jsonl (run kb:build first). Appends to data/depth/work/drafts.jsonl, so a stopped run resumes.
 *
 * A model ranks the reading's eligible sentences for each version; the program puts them together word for word
 * (lib/depth/extract.ts), so nothing can be added, softened or strengthened. A second, stronger model then reads
 * each selection against the full text and fails it if, read on its own, it would mislead. A selection that fails
 * twice is not used: the reading keeps showing its existing summary.
 */
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { BRIEF_WORDS, WORKING_MIN_BODY_WORDS, WORKING_WORDS, checkBrief, checkWorking } from "../../lib/depth/check.ts";
import { assembleWorking, numberedText, sentencesOf } from "../../lib/depth/extract.ts";
import { SECTION_LABELS } from "../../lib/depth/labels.ts";

type Row = { slug: string; legacy_id: string; kind: string; title: string; summary: string; body: string; parent_slug: string | null; status: string };
const args = process.argv.slice(2);
const option = (name: string) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const root = fileURLToPath(new URL("../../", import.meta.url));
const key = process.env.OPENAI_API_KEY;
if (!key) throw new Error("OPENAI_API_KEY is not set.");
const SELECTOR = process.env.DEPTH_MODEL ?? "gpt-4.1-mini";
const JUDGE = process.env.DEPTH_JUDGE_MODEL ?? "gpt-4.1";
const concurrency = Number(option("concurrency") ?? 8);
const limit = Number(option("limit") ?? Infinity);
const sample = Number(option("sample") ?? 0);
const kinds = option("kinds")?.split(",");
// US dollars per million tokens (input, output), for the running estimate only.
const PRICE: Record<string, [number, number]> = { "gpt-4.1-mini": [0.4, 1.6], "gpt-4.1": [2, 8], "gpt-4.1-nano": [0.1, 0.4] };

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;
const sha = (row: { title: string; summary: string; body: string }) => createHash("sha256").update(JSON.stringify([row.title, row.summary, row.body])).digest("hex");

const rows: Row[] = readFileSync(`${root}data/kb/resources.jsonl`, "utf8").trim().split("\n").map(line => JSON.parse(line));
const titles = new Map(rows.map(row => [row.slug, row.title]));
const workDir = `${root}data/depth/work/`;
mkdirSync(workDir, { recursive: true });
const outPath = `${workDir}drafts.jsonl`;
const done = new Set<string>();
if (existsSync(outPath)) for (const line of readFileSync(outPath, "utf8").split("\n")) { if (line.trim()) { const r = JSON.parse(line); done.add(`${r.slug}:${r.sha}`); } }

let eligible = rows.filter(row => row.status === "published" && words(row.body) >= 150 && !row.legacy_id.startsWith("added:") && (!kinds || kinds.includes(row.kind)));
if (sample) {
  // A spread across kinds, so a measured batch shows every type of reading.
  const byKind = new Map<string, Row[]>();
  for (const row of eligible) byKind.set(row.kind, [...(byKind.get(row.kind) ?? []), row]);
  const picked: Row[] = [];
  for (let round = 0; picked.length < sample && round < 400; round++) for (const list of byKind.values()) { const row = list[Math.floor((round * 37 + 11) % list.length)]; if (row && !picked.includes(row) && picked.length < sample) picked.push(row); }
  eligible = picked;
}
const todo = eligible.filter(row => !done.has(`${row.slug}:${sha(row)}`)).slice(0, limit);

const SELECT_RULES = (withWorking: boolean) => `You help staff of the Minnesota Department of Human Services read less without losing anything. Below is a reading. Each sentence you may choose has a number in square brackets. You only choose sentences; they will be shown word for word, in the reading's order.

Choose for the Brief: the two to four sentences that best give the point of the reading and, if it gives one, what the reader does with it. About ${BRIEF_WORDS[1] - 25} words.${withWorking ? `
Choose for the Working version: the sentences a reader needs in order to act: the steps, the conditions and exceptions attached to rules, the key distinctions, and one example if there is one. About ${WORKING_WORDS[1] - 50} words. It may include the Brief's sentences.` : ""}

Rules for choosing:
- Keep each claim with its source and its year: if a sentence gives a finding, figure or opinion, choose the sentence that says who found it or said it as well, or leave the claim out.
- Keep each rule with its conditions and exceptions, and keep any sentence the reading uses to qualify or limit what you chose ("this does not...", "not every...", "some...").
- Prefer sentences that tell the reader what to ask, check or avoid over sentences that describe a group of people.
- Never choose a sentence that reveals the answer to a question or exercise in the reading.
- List the numbers most important first: each list is cut where its word limit is reached.

Reply in JSON: {"brief": [numbers]${withWorking ? ', "working": [numbers]' : ""}}`;

const JUDGE_RULES = `You check short selections of sentences taken word for word from a staff reading. A reader will see a selection first and may never open the full text. For each selection, decide whether, read on its own, it gives a fair and accurate picture of what the reading says.

Fail a selection if:
- a finding, figure, opinion or claim appears without the source, author, year or scope the full text attaches to it, so it reads as a general or current fact;
- a rule appears without a condition or exception the full text attaches to it, or a hedge in the full text ("some", "may", a question, one year's event) is lost so the selection reads as stronger or more general;
- it reads as a statement about what a community, its families or a culture are, do, believe or need, where the full text frames it as something to ask about or as limited;
- it reveals the answer to a knowledge check, quiz or practice scenario;
- a sentence makes no sense alone: it refers to something not included ("this", "these rules", "its"), is a heading or label, a list fragment, or a table cell;
- it misreads data: who is compared with whom, which year, or which direction.
Do not fail a selection for leaving things out that do not change the meaning of what it includes.

Reply in JSON: {"brief": {"verdict": "pass" or "fail", "problems": ["..."]}, "working": {"verdict": "pass" or "fail" or "none", "problems": ["..."]}}`;

type Usage = { input: number; output: number; calls: number };
const usage: Record<string, Usage> = {};
async function ask(model: string, instructions: string, input: string, maxTokens: number): Promise<Record<string, unknown>> {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ model, store: false, instructions, input: input + "\n\nReply in JSON.", max_output_tokens: maxTokens, temperature: 0, text: { format: { type: "json_object" } } }),
      signal: AbortSignal.timeout(120_000),
    }).catch(error => ({ ok: false, status: 0, text: async () => String(error) }) as unknown as Response);
    if (!response.ok) {
      if (attempt < 5 && [0, 408, 429, 500, 502, 503, 504].includes(response.status)) { await new Promise(resolve => setTimeout(resolve, 2000 * 2 ** attempt)); continue; }
      throw new Error(`request failed (${response.status}): ${(await response.text()).slice(0, 200)}`);
    }
    const reply = await response.json() as { output?: Array<{ content?: Array<{ type: string; text?: string }> }>; usage?: { input_tokens: number; output_tokens: number } };
    const tally = usage[model] ??= { input: 0, output: 0, calls: 0 };
    tally.input += reply.usage?.input_tokens ?? 0; tally.output += reply.usage?.output_tokens ?? 0; tally.calls++;
    const text = (reply.output ?? []).flatMap(item => item.content ?? []).filter(part => part.type === "output_text").map(part => part.text ?? "").join("");
    try { return JSON.parse(text) as Record<string, unknown>; } catch { if (attempt < 2) continue; throw new Error("reply was not JSON"); }
  }
}
const numbersOf = (value: unknown) => Array.isArray(value) ? value.map(Number).filter(Number.isInteger) : [];
const verdictOf = (value: unknown) => value && typeof value === "object" ? value as { verdict?: string; problems?: unknown } : {};

async function prepare(row: Row) {
  const parent = row.parent_slug ? titles.get(row.parent_slug) ?? null : null;
  const sentences = sentencesOf(row.body, paragraph => SECTION_LABELS.has(paragraph));
  const available = sentences.filter(sentence => sentence.selectable).reduce((sum, sentence) => sum + words(sentence.text), 0);
  if (available < BRIEF_WORDS[0] + 10) return { status: "skipped" as const, reason: "too little prose to choose from", brief: "", working: "" };
  const withWorking = words(row.body) >= WORKING_MIN_BODY_WORDS && available >= WORKING_WORDS[0] + 60;
  const header = `${parent ? `Part of: ${parent}\n` : ""}Title: ${row.title}\nKind: ${row.kind.replace(/_/g, " ")}\n`;
  const numbered = numberedText(sentences).slice(0, 60_000);
  let note = "", brief = "", working = "", problems: string[] = [];
  for (let round = 0; round < 2; round++) {
    const reply = await ask(SELECTOR, SELECT_RULES(withWorking), `${header}\nReading:\n${numbered}${note}`, 400);
    brief = assembleWorking(sentences, numbersOf(reply.brief), BRIEF_WORDS[1]).text;
    working = withWorking ? assembleWorking(sentences, numbersOf(reply.working), WORKING_WORDS[1]).text : "";
    problems = [...checkBrief(brief, row.body).problems, ...(working ? checkWorking(working, row.body).problems : [])];
    if (working && words(working) <= words(brief) + 20) working = "";
    if (!problems.length) {
      const verdict = await ask(JUDGE, JUDGE_RULES, `${header}\nFull text:\n${row.body.slice(0, 60_000)}\n\nBrief selection:\n${brief}\n\nWorking selection:\n${working || "(none)"}`, 600);
      const b = verdictOf(verdict.brief), w = verdictOf(verdict.working);
      if (b.verdict !== "pass") problems.push(...(Array.isArray(b.problems) ? b.problems.map(p => `review brief: ${String(p).slice(0, 300)}`) : ["review brief: failed"]));
      if (working && w.verdict === "fail") {
        // A Working version that misleads is dropped; a good Brief still stands on its own.
        if (b.verdict === "pass") { working = ""; return { status: "accepted" as const, brief, working, retried: round > 0, workingDropped: (Array.isArray(w.problems) ? w.problems.map(String) : []).slice(0, 4) }; }
        problems.push(...(Array.isArray(w.problems) ? w.problems.map(p => `review working: ${String(p).slice(0, 300)}`) : ["review working: failed"]));
      }
    }
    if (!problems.length) return { status: "accepted" as const, brief, working, retried: round > 0 };
    note = `\n\nYour previous choice was rejected for these reasons; choose again and fix them:\n${problems.join("\n")}`;
  }
  return { status: "rejected" as const, brief, working, retried: true, problems };
}

const counts = { accepted: 0, acceptedAfterRetry: 0, workingDropped: 0, rejected: 0, skipped: 0, failed: 0 };
let next = 0;
async function worker() {
  while (next < todo.length) {
    const row = todo[next++];
    try {
      const result = await prepare(row);
      if (result.status === "accepted") { result.retried ? counts.acceptedAfterRetry++ : counts.accepted++; if ("workingDropped" in result) counts.workingDropped++; }
      else if (result.status === "skipped") counts.skipped++; else counts.rejected++;
      appendFileSync(outPath, JSON.stringify({ slug: row.slug, sha: sha(row), kind: row.kind, bodyWords: words(row.body), model: SELECTOR, method: "extract", ...result }) + "\n");
    } catch (error) {
      counts.failed++;
      console.error(`failed ${row.slug}: ${error instanceof Error ? error.message.slice(0, 160) : "unknown"}`);
    }
    const finished = counts.accepted + counts.acceptedAfterRetry + counts.rejected + counts.skipped + counts.failed;
    if (finished % 200 === 0) console.error(`progress ${finished}/${todo.length}`, JSON.stringify(counts));
  }
}
await Promise.all(Array.from({ length: Math.max(1, concurrency) }, worker));
const cost = Object.entries(usage).reduce((sum, [model, tally]) => sum + (tally.input * (PRICE[model]?.[0] ?? 0) + tally.output * (PRICE[model]?.[1] ?? 0)) / 1e6, 0);
console.log(JSON.stringify({ selector: SELECTOR, judge: JUDGE, eligible: eligible.length, attempted: todo.length, ...counts, usage, estimatedUsd: Math.round(cost * 100) / 100 }, null, 1));
