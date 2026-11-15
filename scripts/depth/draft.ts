/**
 * Draft the Brief and Working versions of each reading, check each against its full text, and keep a running cost.
 *   node scripts/depth/draft.ts [--limit N] [--sample N] [--kinds a,b] [--concurrency N] [--model id]
 * Reads data/kb/resources.jsonl (run kb:build first). Appends to data/depth/work/drafts.jsonl, so a stopped run resumes.
 * A draft that fails its checks is written again once with the problems named; if it still fails it is recorded as
 * rejected and the page keeps showing the reading's existing summary.
 */
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { WORKING_MIN_BODY_WORDS, checkDepthDraft, type DepthDraft } from "../../lib/depth/check.ts";
import { responsibleWording } from "../../lib/kb/responsible-wording.ts";

type Row = { slug: string; legacy_id: string; kind: string; title: string; summary: string; body: string; parent_slug: string | null; status: string };
const args = process.argv.slice(2);
const option = (name: string) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const root = fileURLToPath(new URL("../../", import.meta.url));
const key = process.env.OPENAI_API_KEY;
if (!key) throw new Error("OPENAI_API_KEY is not set.");
const model = option("model") ?? process.env.DEPTH_MODEL ?? "gpt-4.1-mini";
const concurrency = Number(option("concurrency") ?? 8);
const limit = Number(option("limit") ?? Infinity);
const sample = Number(option("sample") ?? 0);
const kinds = option("kinds")?.split(",");
// Prices in US dollars per million tokens, used only for the running estimate printed at the end.
const PRICE: Record<string, [number, number]> = { "gpt-4.1-mini": [0.4, 1.6], "gpt-4.1": [2, 8], "gpt-4.1-nano": [0.1, 0.4] };

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;
export const depthSha = (row: { title: string; summary: string; body: string }) => createHash("sha256").update(JSON.stringify([row.title, row.summary, row.body])).digest("hex");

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
const todo = eligible.filter(row => !done.has(`${row.slug}:${depthSha(row)}`)).slice(0, limit);

const INSTRUCTIONS = `You prepare two shorter versions of a staff learning reading for the Minnesota Department of Human Services. Colleagues read the Brief first and open the Working version, then the Full text, only when they need more.

Rules:
- Use only what the full text says. Add no facts, numbers, names, examples, rules, links or advice that are not in it. Keep every condition, exception and qualifier attached to any rule you mention. Use names, numbers and quotations exactly as the full text gives them.
- Brief: the point of the reading and what a colleague does with it, in 40 to 70 words, as two to four short sentences. State the content itself; never open by describing the reading ("This lesson covers...").
- Working: what a colleague needs in order to act: the steps, conditions, key distinctions, and one example if the text has one. 120 to 220 words, and never more than half the length of the full text. Short paragraphs; a numbered list only for real steps. Do not repeat the Brief word for word.
- Plain, direct language for experienced colleagues. No system language about participation, saving, recording, credit, or what is optional or voluntary. For whoever holds a responsibility say "the person or area responsible", never "office". Do not write "AI", "tutor", "we", "us" or "our". No headings, no markup symbols, no web addresses.
- Never characterize a person or group by identity. Keep the text's own cautions about assumptions.
- If the full text is a practice exercise or a knowledge check, say what the exercise asks the colleague to work out; do not give away the answers.

Reply in JSON: {"brief": "...", "working": "..."}`;

const usage = { input: 0, output: 0, calls: 0 };
async function write(row: Row, correction?: string): Promise<DepthDraft> {
  const parent = row.parent_slug ? titles.get(row.parent_slug) : undefined;
  const short = words(row.body) < WORKING_MIN_BODY_WORDS;
  const input = `${parent ? `Part of: ${parent}\n` : ""}Title: ${row.title}\nKind: ${row.kind.replace(/_/g, " ")}\n${short ? 'This reading is short: write the Brief only and set "working" to an empty string.\n' : ""}\nFull text:\n${row.body.slice(0, 48_000)}${correction ? `\n\nYour previous reply was rejected for these reasons; write both versions again and fix them:\n${correction}` : ""}\n\nReply in JSON.`;
  for (let attempt = 0; ; attempt++) {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ model, store: false, instructions: INSTRUCTIONS, input, max_output_tokens: 900, text: { format: { type: "json_object" } } }),
      signal: AbortSignal.timeout(90_000),
    }).catch(error => ({ ok: false, status: 0, text: async () => String(error) }) as unknown as Response);
    if (!response.ok) {
      if (attempt < 5 && [0, 408, 429, 500, 502, 503, 504].includes(response.status)) { await new Promise(resolve => setTimeout(resolve, 2000 * 2 ** attempt)); continue; }
      throw new Error(`request failed (${response.status}): ${(await response.text()).slice(0, 200)}`);
    }
    const reply = await response.json() as { output?: Array<{ content?: Array<{ type: string; text?: string }> }>; usage?: { input_tokens: number; output_tokens: number } };
    usage.input += reply.usage?.input_tokens ?? 0; usage.output += reply.usage?.output_tokens ?? 0; usage.calls++;
    const text = (reply.output ?? []).flatMap(item => item.content ?? []).filter(part => part.type === "output_text").map(part => part.text ?? "").join("");
    const parsed = JSON.parse(text) as Partial<DepthDraft>;
    const clean = (value: unknown) => responsibleWording(String(value ?? "").replace(/\r/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim());
    return { brief: clean(parsed.brief), working: short ? "" : clean(parsed.working) };
  }
}

const counts = { accepted: 0, acceptedAfterRetry: 0, rejected: 0, failed: 0 };
let next = 0;
async function worker() {
  while (next < todo.length) {
    const row = todo[next++];
    const sha = depthSha(row);
    try {
      let draft = await write(row);
      let check = checkDepthDraft(draft, { title: row.title, body: row.body, summary: row.summary, parentTitle: row.parent_slug ? titles.get(row.parent_slug) : null });
      let retried = false;
      if (!check.ok) { retried = true; draft = await write(row, check.problems.join("\n")); check = checkDepthDraft(draft, { title: row.title, body: row.body, summary: row.summary, parentTitle: row.parent_slug ? titles.get(row.parent_slug) : null }); }
      if (check.ok) retried ? counts.acceptedAfterRetry++ : counts.accepted++; else counts.rejected++;
      appendFileSync(outPath, JSON.stringify({ slug: row.slug, sha, kind: row.kind, status: check.ok ? "accepted" : "rejected", problems: check.ok ? undefined : check.problems, brief: draft.brief, working: draft.working, model, bodyWords: words(row.body) }) + "\n");
    } catch (error) {
      counts.failed++;
      console.error(`failed ${row.slug}: ${error instanceof Error ? error.message.slice(0, 160) : "unknown"}`);
    }
    const finished = counts.accepted + counts.acceptedAfterRetry + counts.rejected + counts.failed;
    if (finished % 200 === 0) console.error(`progress ${finished}/${todo.length}`, JSON.stringify(counts));
  }
}
await Promise.all(Array.from({ length: Math.max(1, concurrency) }, worker));
const [inPrice, outPrice] = PRICE[model] ?? [0, 0];
console.log(JSON.stringify({ model, eligible: eligible.length, attempted: todo.length, ...counts, usage, estimatedUsd: Math.round((usage.input * inPrice + usage.output * outPrice) / 10_000) / 100 }, null, 1));
