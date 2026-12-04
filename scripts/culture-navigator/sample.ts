/**
 * Measures generated Culture Navigator situations on a sample, outside the application.
 *
 *   npm run kb:build                                   (once, so data/kb/resources.jsonl exists)
 *   node --env-file-if-exists=.env.local scripts/culture-navigator/sample.ts --n 20 --unit dhs
 *   node scripts/culture-navigator/sample.ts --fake    (no credentials: checks the plumbing only)
 *
 * Uses the same generator, checks and verifier as the application, and the same model settings
 * (AI_PROVIDER=vertex or gemini, otherwise OPENAI_API_KEY). Sources come from the built knowledge base by keyword,
 * so no database is needed. Prints the pass rate, the mean score and why candidates were rejected.
 * Synthetic requests only; nothing about a person is read or written.
 */
import { createReadStream, existsSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { LAYERS, SKILLS } from "../../lib/culture-navigation/model.ts";
import { generateSituation, retrievalQuery, type GenerateRequest, type GenerateSource, type Model } from "../../lib/culture-navigation/generate.ts";
import { fakeModel, fakeSources, goodCandidate } from "../../lib/culture-navigation/fake.ts";
import { JOB_FAMILIES } from "../../lib/workforce/matrix.ts";
import { VERTEX_MODELS, vertexConfigured, vertexRespond, vertexSelected } from "../../lib/ask/vertex.ts";

const arg = (name: string) => { const at = process.argv.indexOf(`--${name}`); return at >= 0 ? process.argv[at + 1] ?? "" : undefined; };
const count = Math.max(1, Math.min(200, Number(arg("n") ?? 12) || 12));
const unit = arg("unit") === "dsd" ? "dsd" : "dhs";
const fake = process.argv.includes("--fake");
const out = arg("out");

type Resource = { slug: string; title: string; summary: string; body: string; kind: string; status: string; parent_slug: string | null };
async function loadResources(): Promise<Resource[]> {
  const path = new URL("../../data/kb/resources.jsonl", import.meta.url);
  if (!existsSync(path)) throw new Error("data/kb/resources.jsonl is missing. Run `npm run kb:build` first.");
  const resources: Resource[] = [];
  for await (const line of createInterface({ input: createReadStream(path) })) { if (line.trim()) { const r = JSON.parse(line) as Resource; if (r.status === "published" && r.body) resources.push(r); } }
  return resources;
}

/** A plain keyword match over the built knowledge base: close enough to the application's search to measure the generator. */
function localSources(resources: Resource[], request: GenerateRequest): GenerateSource[] {
  const terms = [...new Set(retrievalQuery(request).toLowerCase().match(/[a-z]{4,}/g) ?? [])];
  const titles = new Map(resources.map(r => [r.slug, r.title]));
  const scored = resources.map(r => { const head = `${r.title} ${r.summary}`.toLowerCase(), body = r.body.slice(0, 6000).toLowerCase(); return { r, score: terms.reduce((sum, term) => sum + (head.includes(term) ? 3 : 0) + (body.includes(term) ? 1 : 0), 0) + (/^community_/.test(r.kind) ? 1 : 0) }; });
  return scored.sort((a, b) => b.score - a.score).slice(0, 8).map(({ r }, i) => {
    const brief = r.kind === "community_brief" || r.kind === "community_section";
    return { n: i + 1, href: `/r/${r.slug}`, brief, title: brief && r.parent_slug && titles.get(r.parent_slug) ? `${titles.get(r.parent_slug)}: ${r.title}` : r.title, text: r.body.replace(/\s+/g, " ").trim().slice(0, 1600) };
  });
}

async function openaiRespond(model: string, request: Parameters<Model>[0]): Promise<string> {
  const response = await fetch("https://api.openai.com/v1/responses", { method: "POST", headers: { authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "content-type": "application/json" }, signal: AbortSignal.timeout(request.timeoutMs),
    body: JSON.stringify({ model, instructions: request.instructions, input: request.input, max_output_tokens: request.maxOutputTokens, text: { format: { type: "json_object" } }, store: false }) });
  if (!response.ok) throw new Error(`OpenAI /responses failed with ${response.status}`);
  const reply = await response.json() as { output_text?: string; output?: Array<{ content?: Array<{ type: string; text?: string }> }> };
  return reply.output_text ?? (reply.output ?? []).flatMap(item => item.content ?? []).filter(part => part.type === "output_text").map(part => part.text ?? "").join("");
}

function realModel(): Model {
  if (vertexSelected()) {
    if (!vertexConfigured()) throw new Error("AI_PROVIDER is set to Google, but its project or key is not. Set it, or run with --fake.");
    const name = process.env.CULTURE_NAVIGATOR_MODEL || VERTEX_MODELS.answer();
    return request => vertexRespond({ model: name, ...request });
  }
  if (!process.env.OPENAI_API_KEY) throw new Error("No model credentials found. Set AI_PROVIDER and its settings, or OPENAI_API_KEY, or run with --fake.");
  const name = process.env.CULTURE_NAVIGATOR_MODEL || process.env.ASK_MODEL || "gpt-5.6-sol";
  return request => openaiRespond(name, request);
}

const resources = fake ? [] : await loadResources();
const model = fake ? null : realModel();
const families = [undefined, ...JOB_FAMILIES.map(f => f.title)];
const runs: Array<{ layer: string; skill: string; workArea?: string; ok: boolean; score: number | null; attempts: number; calls: number; reasons: string[]; title?: string }> = [];
for (let i = 0; i < count; i++) {
  const request: GenerateRequest = { layer: LAYERS[i % LAYERS.length].id, unit, skill: SKILLS[i % SKILLS.length].id, workArea: families[i % families.length] };
  const sources = fake ? fakeSources() : localSources(resources, request);
  // In --fake mode every third request starts with a candidate that names a group, to show a rejection and a retry.
  const bad = { ...goodCandidate(), situation: { ...goodCandidate().situation, summary: "Somali families always defer to elders, so plan the meeting around that." } };
  const result = await generateSituation(request, { sources, model: model ?? fakeModel(i % 3 === 2 ? [bad, goodCandidate()] : [goodCandidate()]) });
  runs.push({ layer: request.layer, skill: request.skill!, workArea: request.workArea, ok: result.ok, score: result.ok ? result.score : result.scores.at(-1) ?? null, attempts: result.attempts, calls: result.calls, reasons: result.history.flat(), title: result.ok ? result.situation.title : undefined });
  console.log(`${String(i + 1).padStart(3)}  ${result.ok ? "accepted" : "rejected"}  score ${runs.at(-1)!.score ?? "-"}  attempts ${result.attempts}  ${request.layer} / ${request.skill}${result.ok ? `  "${result.situation.title}"` : `  ${result.reasons[0] ?? ""}`}`);
}

const accepted = runs.filter(r => r.ok);
const scores = runs.map(r => r.score).filter((s): s is number => s !== null);
const reasons = new Map<string, number>();
for (const r of runs) for (const reason of r.reasons) { const key = reason.split(":")[0]; reasons.set(key, (reasons.get(key) ?? 0) + 1); }
console.log(`\nRequests: ${runs.length}${fake ? " (fake model: plumbing only, not a quality measure)" : ""}`);
console.log(`Accepted: ${accepted.length} (${Math.round(100 * accepted.length / runs.length)}%)`);
console.log(`Accepted on the first attempt: ${accepted.filter(r => r.attempts === 1).length}`);
console.log(`Mean score of the last candidate per request: ${scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1) : "-"}`);
console.log(`Model calls: ${runs.reduce((sum, r) => sum + r.calls, 0)}`);
console.log(reasons.size ? `Reasons candidates were set aside (including ones replaced on the second attempt):\n${[...reasons].sort((a, b) => b[1] - a[1]).map(([reason, n]) => `  ${n}  ${reason}`).join("\n")}` : "No candidate was set aside.");
console.log("An accepted situation has passed the automatic checks and the verifier. Read a sample yourself before relying on the rate.");
if (out) { writeFileSync(out, JSON.stringify({ at: new Date().toISOString(), unit, fake, runs }, null, 2)); console.log(`Wrote ${out}`); }
