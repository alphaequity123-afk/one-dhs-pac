/**
 * Tag every block item with the DHS administrations, offices or divisions it is specifically about.
 *   node scripts/workforce/areas.ts [--limit N] [--sample N] [--concurrency N] [--batch N]
 *   node scripts/workforce/areas.ts --pack      writes data/workforce/areas.json (no model calls)
 * An item with no area applies across the agency. Appends to data/workforce/work/area-tags.jsonl, so a stopped run resumes.
 */
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { AREAS, AREA_IDS, type AreaId } from "../../lib/workforce/areas.ts";

type Item = { id: string; legacy_id?: string; kind: string; title: string; skill: string | null };
type Row = { slug: string; legacy_id: string; title: string; summary: string; body: string };
type AreaTag = { id: string; sha: string; areas: AreaId[] };

const args = process.argv.slice(2);
const option = (name: string) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const root = fileURLToPath(new URL("../../", import.meta.url));
const workDir = `${root}data/workforce/work/`;
mkdirSync(workDir, { recursive: true });
const outPath = `${workDir}area-tags.jsonl`;

const blocks = readdirSync(`${root}data/blocks`).filter(f => f.endsWith(".json") && !f.startsWith("_")).sort()
  .map(f => JSON.parse(readFileSync(`${root}data/blocks/${f}`, "utf8")) as { name: string; items: Item[] });
const rows: Row[] = readFileSync(`${root}data/kb/resources.jsonl`, "utf8").trim().split("\n").map(line => JSON.parse(line));
const bySlug = new Map(rows.map(r => [r.slug, r]));
const byLegacy = new Map(rows.map(r => [r.legacy_id, r]));
const items = blocks.flatMap(b => b.items.map(item => ({ item, block: b.name })));

const clip = (text: string, n: number) => text.replace(/\s+/g, " ").trim().slice(0, n);
function describe({ item, block }: { item: Item; block: string }): string {
  const row = (item.legacy_id && byLegacy.get(item.legacy_id)) || bySlug.get(item.id);
  // Summary, then the body without its repeated title and summary, so the content decides.
  const summary = row ? clip(row.summary ?? "", 400) : "";
  let body = row ? clip(row.body ?? "", 2000) : "";
  if (body.startsWith(item.title)) body = body.slice(item.title.length).trim();
  if (summary && body.startsWith(summary.slice(0, 120))) body = body.slice(summary.length).trim();
  const text = clip(`${summary} ${body}`, 1000);
  return [`id: ${item.id}`, `title: ${item.title}`, `kind: ${item.kind}; collection: ${block}`, text ? `text: ${text}` : ""].filter(Boolean).join("\n");
}
const shaOf = (entry: { item: Item; block: string }) => createHash("sha256").update(describe(entry)).digest("hex").slice(0, 16);

const done = new Map<string, AreaTag>();
if (existsSync(outPath)) for (const line of readFileSync(outPath, "utf8").split("\n")) if (line.trim()) { const t = JSON.parse(line) as AreaTag; done.set(`${t.id}:${t.sha}`, t); }

if (args.includes("--pack")) {
  const out: Record<string, AreaId[]> = {};
  let missing = 0;
  const counts: Record<string, number> = { "agency-wide": 0 };
  for (const entry of items) {
    const t = done.get(`${entry.item.id}:${shaOf(entry)}`);
    if (!t) { missing++; continue; }
    out[entry.item.id] = [...t.areas];
    if (!t.areas.length) counts["agency-wide"]++;
    for (const a of t.areas) counts[a] = (counts[a] ?? 0) + 1;
  }
  // Corrections an independent reviewer confirmed, applied over the model's tags.
  const overridesPath = `${root}data/workforce/overrides.json`;
  const overrides = existsSync(overridesPath) ? JSON.parse(readFileSync(overridesPath, "utf8")) as { areas?: Record<string, AreaId[]> } : {};
  for (const [id, value] of Object.entries(overrides.areas ?? {})) if (out[id]) out[id] = value;
  writeFileSync(`${root}data/workforce/areas.json`, JSON.stringify({ source: "DHS organization, from DHS workforce and job competencies (2026-11-13), section 1", items: out }) + "\n");
  console.log(JSON.stringify({ items: Object.keys(out).length, untagged: missing, counts }, null, 1));
  process.exit(0);
}

const key = process.env.OPENAI_API_KEY;
if (!key) throw new Error("OPENAI_API_KEY is not set.");
const MODEL = process.env.WORKFORCE_MODEL ?? "gpt-4.1-mini";
const concurrency = Number(option("concurrency") ?? 8);
const batchSize = Number(option("batch") ?? 15);
let todo = items.filter(entry => !done.has(`${entry.item.id}:${shaOf(entry)}`));
const sample = Number(option("sample") ?? 0);
if (sample) todo = todo.filter((_, i) => i % Math.max(1, Math.floor(todo.length / sample)) === 0).slice(0, sample);
todo = todo.slice(0, Number(option("limit") ?? Infinity));

const RULES = `You place learning resources for the Minnesota Department of Human Services (about 2,400 staff) in the parts of the agency they are specifically about, so each administration can see what concerns its work and staff can find related work across administrations.

For each resource choose "areas": zero to three ids from this list.
${AREAS.map(a => `- ${a.id}: ${a.title}${a.parent ? ` (a division inside ${AREAS.find(p => p.id === a.parent)!.title})` : ""}. ${a.about}`).join("\n")}

Rules:
- Choose an area only when the resource is specifically about that area's programs, rules, services, populations or own work, so it would not apply the same way elsewhere. Most resources apply across the agency: leave "areas" empty for them.
- Many resources were written by the Disability Services Division (DSD). A DSD course whose practice applies anywhere in DHS (supervising, inclusion, engagement, plain language, equity analysis, communication) is agency-wide: leave it empty, even if it names DSD. Choose dsd only for DSD's own programs, waivers, services, policies, manual pages, teams and partners.
- Disability waivers, home and community-based services, the Community-Based Services Manual, lead agencies for disability services: dsd. Aging services and nursing facilities: adsa.
- Medicaid or MinnesotaCare eligibility, health care coverage and access: health-care. Mental health, substance use, crisis services: behavioral-health. Homelessness and housing supports: hhss. Licensing, background studies, investigations, maltreatment, program integrity, fraud: oig.
- Community briefs, culture profiles, cultural calendars and community organization listings are agency-wide unless the text ties them to one area's program.
- The DHS Equity Policy and the Equity Analysis Toolkit are agency-wide; choose equity-inclusion only for that office's own work (equity committees, the policy's administration). Tribal consultation and government-to-government work: indian-policy.
- Human resources, hiring, onboarding, workforce development: employee-culture. Budgets, contracts and grants: finance. Legislative, county and federal relations: communications-external.
- Person-centered practice, dignity of risk, informed choice and disability inclusion taught for staff in general are agency-wide; dsd only when the resource is about DSD's own programs or rules.
- Data about a disability waiver service, or a manual page for it: dsd. A manual page or rule that describes licensing actions also takes oig.
- Outside councils, Centers for Independent Living and advocacy organizations are not DSD's own: no dsd unless the text ties them to a DSD program.
- A resource about several areas' shared work may take up to three. Never choose an area only because a word in the text matches it.

Reply in JSON: {"tags": [{"id": "...", "areas": ["..."]}]}`;

const PRICE: Record<string, [number, number]> = { "gpt-4.1-mini": [0.4, 1.6], "gpt-4.1": [2, 8] };
const usage = { input: 0, output: 0, calls: 0 };
async function call(input: string): Promise<Record<string, unknown>> {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ model: MODEL, store: false, instructions: RULES, input: input + "\n\nReply in JSON.", max_output_tokens: 2000, temperature: 0, text: { format: { type: "json_object" } } }),
      signal: AbortSignal.timeout(120_000),
    }).catch(error => ({ ok: false, status: 0, text: async () => String(error) }) as unknown as Response);
    if (!response.ok) {
      if (attempt < 5 && [0, 408, 429, 500, 502, 503, 504].includes(response.status)) { await new Promise(r => setTimeout(r, 2000 * 2 ** attempt)); continue; }
      throw new Error(`request failed (${response.status}): ${(await response.text()).slice(0, 200)}`);
    }
    const reply = await response.json() as { output?: Array<{ content?: Array<{ type: string; text?: string }> }>; usage?: { input_tokens: number; output_tokens: number } };
    usage.input += reply.usage?.input_tokens ?? 0; usage.output += reply.usage?.output_tokens ?? 0; usage.calls++;
    const text = (reply.output ?? []).flatMap(o => o.content ?? []).filter(p => p.type === "output_text").map(p => p.text ?? "").join("");
    try { return JSON.parse(text) as Record<string, unknown>; } catch { if (attempt < 2) continue; throw new Error("reply was not JSON"); }
  }
}

const valid = new Set<string>(AREA_IDS);
const batches: Array<typeof todo> = [];
for (let i = 0; i < todo.length; i += batchSize) batches.push(todo.slice(i, i + batchSize));
let written = 0, failed = 0, next = 0;
async function worker() {
  while (next < batches.length) {
    const batch = batches[next++];
    try {
      const reply = await call(batch.map(describe).join("\n\n---\n\n"));
      const got = new Map((Array.isArray(reply.tags) ? reply.tags : []).map((t: { id?: string }) => [String(t.id), t as { areas?: unknown }]));
      for (const entry of batch) {
        const t = got.get(entry.item.id);
        if (!t || !Array.isArray(t.areas)) { failed++; continue; }
        const areas = Array.from(new Set(t.areas.map(String).filter(a => valid.has(a)))).slice(0, 3) as AreaId[];
        appendFileSync(outPath, JSON.stringify({ id: entry.item.id, sha: shaOf(entry), areas } satisfies AreaTag) + "\n");
        written++;
      }
    } catch (error) { failed += batch.length; console.error(error instanceof Error ? error.message : error); }
  }
}
await Promise.all(Array.from({ length: concurrency }, worker));
const [pin, pout] = PRICE[MODEL] ?? [0, 0];
console.log(JSON.stringify({ model: MODEL, items: todo.length, tagged: written, failed, calls: usage.calls, cost_usd: Number(((usage.input * pin + usage.output * pout) / 1e6).toFixed(3)) }));
