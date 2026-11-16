/**
 * Tag every block item with the brief's competencies and the job families it is written for.
 *   node scripts/workforce/tag.ts [--limit N] [--sample N] [--concurrency N] [--batch N]
 * Reads data/blocks/*.json and data/kb/resources.jsonl. Appends to data/workforce/work/tags.jsonl, so a stopped run
 * resumes. `--pack` writes data/workforce/tags.json from the work file (no model calls).
 *
 * The model only chooses labels from fixed lists. Depth per family is not chosen by the model: it comes from the
 * brief's matrix (lib/workforce/matrix.ts), so the same competency always means the same order for a family.
 */
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { COMPETENCIES, COMPETENCY_IDS, JOB_FAMILIES, JOB_FAMILY_IDS, LEGACY_COMPETENCY_HINT, familyDepths, type CompetencyId, type JobFamilyId } from "../../lib/workforce/matrix.ts";

type Item = { id: string; legacy_id?: string; kind: string; title: string; topic: string; competency: string | null; skill: string | null; job_families: string[]; all_job_families: boolean };
type Row = { slug: string; legacy_id: string; title: string; summary: string; body: string };
type Tag = { id: string; sha: string; competencies: CompetencyId[]; written_for: JobFamilyId[] };

const args = process.argv.slice(2);
const option = (name: string) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const root = fileURLToPath(new URL("../../", import.meta.url));
const workDir = `${root}data/workforce/work/`;
mkdirSync(workDir, { recursive: true });
const outPath = `${workDir}tags.jsonl`;

const blocks = readdirSync(`${root}data/blocks`).filter(f => f.endsWith(".json") && !f.startsWith("_"))
  .map(f => JSON.parse(readFileSync(`${root}data/blocks/${f}`, "utf8")) as { id: string; name: string; items: Item[] });
const rows: Row[] = readFileSync(`${root}data/kb/resources.jsonl`, "utf8").trim().split("\n").map(line => JSON.parse(line));
const bySlug = new Map(rows.map(r => [r.slug, r]));
const byLegacy = new Map(rows.map(r => [r.legacy_id, r]));
const items = blocks.flatMap(b => b.items.map(item => ({ item, block: b.name })));

const clip = (text: string, n: number) => text.replace(/\s+/g, " ").trim().slice(0, n);
function describe({ item, block }: { item: Item; block: string }): string {
  const row = (item.legacy_id && byLegacy.get(item.legacy_id)) || bySlug.get(item.id);
  const text = row ? clip(row.summary || row.body, 520) : "";
  return [`id: ${item.id}`, `title: ${item.title}`, `kind: ${item.kind}; collection: ${block}`, item.skill ? `skills: ${item.skill}` : "",
    item.competency ? `earlier label: ${item.competency}` : "", text ? `text: ${text}` : ""].filter(Boolean).join("\n");
}
const shaOf = (entry: { item: Item; block: string }) => createHash("sha256").update(describe(entry)).digest("hex").slice(0, 16);

const done = new Map<string, Tag>();
if (existsSync(outPath)) for (const line of readFileSync(outPath, "utf8").split("\n")) if (line.trim()) { const t = JSON.parse(line) as Tag; done.set(`${t.id}:${t.sha}`, t); }

if (args.includes("--pack")) {
  const tags: Record<string, { competencies: CompetencyId[]; written_for: JobFamilyId[] }> = {};
  const missing: string[] = [];
  for (const entry of items) {
    const t = done.get(`${entry.item.id}:${shaOf(entry)}`);
    if (!t) {
      // Untagged: fall back to the earlier label so nothing is left without a competency, and record it.
      missing.push(entry.item.id);
      tags[entry.item.id] = { competencies: [LEGACY_COMPETENCY_HINT[entry.item.competency ?? ""] ?? "getting-work-done"], written_for: [] };
    } else tags[entry.item.id] = { competencies: t.competencies, written_for: t.written_for };
  }
  writeFileSync(`${root}data/workforce/tags.json`, JSON.stringify({ source: "DHS workforce and job competencies (2026-11-13), section 6", items: tags }, null, 0) + "\n");
  const counts: Record<string, Record<string, number>> = Object.fromEntries(JOB_FAMILY_IDS.map(f => [f, { deep: 0, practice: 0, awareness: 0 }]));
  for (const { item } of items) { const t = tags[item.id]; for (const [f, d] of Object.entries(familyDepths(t.competencies, t.written_for, { lookup: item.kind === "reference" && (item as { level?: string }).level === "reference" }))) counts[f][d]++; }
  console.log(JSON.stringify({ items: Object.keys(tags).length, untagged_fallback: missing.length, deep_by_family: counts }, null, 1));
  process.exit(0);
}

const key = process.env.OPENAI_API_KEY;
if (!key) throw new Error("OPENAI_API_KEY is not set.");
const MODEL = process.env.WORKFORCE_MODEL ?? "gpt-4.1-mini";
const concurrency = Number(option("concurrency") ?? 6);
const batchSize = Number(option("batch") ?? 15);
let todo = items.filter(entry => !done.has(`${entry.item.id}:${shaOf(entry)}`));
const sample = Number(option("sample") ?? 0);
if (sample) todo = todo.filter((_, i) => i % Math.max(1, Math.floor(todo.length / sample)) === 0).slice(0, sample);
todo = todo.slice(0, Number(option("limit") ?? Infinity));

const RULES = `You tag learning resources for the Minnesota Department of Human Services (about 2,400 staff) so each job family sees what fits its work first. For each resource, choose:

1. "competencies": one to three ids from the list below, the main one first. Choose by what the resource teaches the reader to do, not by words it mentions or words in a skill list. Add a second or third competency only if the resource spends real time on it; one or two well-supported competencies are better than three.
${COMPETENCIES.map(c => `- ${c.id}: ${c.title}. ${c.definition} (${c.skills.join(", ")})`).join("\n")}

2. "written_for": choose a family only when the title or stated audience names it, or the resource is a tool for that family's own tasks (for example a course for supervisors, a guide for eligibility workers, a tool for contract managers, a briefing for executives). A text that mentions a role (for example "the commissioner applies for waivers") is not written for that role. Job aids for anyone who runs meetings, plans engagement or works on a team are for staff in general: leave it empty. "For all staff; useful for supervisors" means supervisors at most. Never add a family just because it is loosely related. Never more than three.
${JOB_FAMILIES.map(f => `- ${f.id}: ${f.title} (${f.typical_roles})`).join("\n")}

Guidance:
- Tag by the work a resource fits anywhere in DHS, not by where it was written. Many resources come from the Disability Services Division (DSD); a DSD course on, for example, writing policy, running community engagement or supervising a team fits the same job families across the agency. Do not choose written_for because a resource names DSD.
- The platform is voluntary: people come to learn and apply equity in their work. Tag what a resource helps a person do, not what anyone is required to complete.
- Community briefs, culture profiles, cultural calendars, community organization directory entries, community and ethnic media outlets, cultural centers, community-serving nonprofits, histories of a country or people, and courses on working with a named community: tribes-community first. Add inclusion-humility for culture learning, and language-access when the group or outlet works in a language other than English.
- Community engagement planning, listening sessions and engagement guides: tribes-community first; leading-outside may be second.
- leading-outside only for formal work with outside institutions: coalitions, legislators, counties and lead agencies, federal partners, providers as contract partners, negotiation and political savvy. Never use it just because a resource mentions a community, a culture or something outside DHS.
- Intercultural communication between people (conversations, misunderstandings, assertive communication, feedback across cultures): leading-others first, inclusion-humility second.
- Workplace culture and norms (what a workplace rewards or values, white supremacy culture, culture change): inclusion-humility first, and leading-organization second for division-level change. getting-work-done is for procedures, project work and job aids that complete a task.
- leading-self only when the main activity is reflecting on your own identity, values, emotions or growth.
- Material on interpreters, translation, plain language or CLAS: language-access.
- Material on person-centered practice, disability services, Olmstead, ableism or informed choice: disability-inclusion.
- digital-access only for accessibility: accessible documents, meetings, captions, screen readers, WCAG, Section 508. Technology, algorithms or IT systems and their effect on groups of people: equity-analysis, with inclusion-humility.
- The Equity Analysis Toolkit, equity data, or reviewing a budget, hire, contract or policy for impact: equity-analysis.
- Hiring and retention: leading-others (talent development), or equity-analysis when the resource reviews hiring for impact. The HR family is enterprise-services.
- Bias, belonging, allyship, cultural awareness or humility in the workplace: inclusion-humility.
- Coaching, feedback, conflict and team trust: leading-others. Strategy and organizational change: leading-organization.
- Tag all entries of one kind in a collection the same way unless the content clearly differs (for example every cultural calendar entry).

Reply in JSON: {"tags": [{"id": "...", "competencies": ["..."], "written_for": ["..."]}]}`;

const PRICE: Record<string, [number, number]> = { "gpt-4.1-mini": [0.4, 1.6], "gpt-4.1": [2, 8], "gpt-4.1-nano": [0.1, 0.4] };
const usage = { input: 0, output: 0, calls: 0 };
async function call(input: string): Promise<Record<string, unknown>> {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ model: MODEL, store: false, instructions: RULES, input: input + "\n\nReply in JSON.", max_output_tokens: 3000, temperature: 0, text: { format: { type: "json_object" } } }),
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

const validCompetency = new Set<string>(COMPETENCY_IDS);
const validFamily = new Set<string>(JOB_FAMILY_IDS);
const batches: Array<typeof todo> = [];
for (let i = 0; i < todo.length; i += batchSize) batches.push(todo.slice(i, i + batchSize));
let written = 0, failed = 0, next = 0;
async function worker() {
  while (next < batches.length) {
    const batch = batches[next++];
    try {
      const reply = await call(batch.map(describe).join("\n\n---\n\n"));
      const got = new Map((Array.isArray(reply.tags) ? reply.tags : []).map((t: { id?: string }) => [String(t.id), t as { competencies?: unknown; written_for?: unknown }]));
      for (const entry of batch) {
        const t = got.get(entry.item.id);
        const competencies = (Array.isArray(t?.competencies) ? t!.competencies : []).map(String).filter(c => validCompetency.has(c)).slice(0, 3) as CompetencyId[];
        if (!competencies.length) { failed++; continue; }
        const written_for = Array.from(new Set((Array.isArray(t?.written_for) ? t!.written_for : []).map(String).filter(f => validFamily.has(f)))).slice(0, 3) as JobFamilyId[];
        appendFileSync(outPath, JSON.stringify({ id: entry.item.id, sha: shaOf(entry), competencies, written_for } satisfies Tag) + "\n");
        written++;
      }
    } catch (error) { failed += batch.length; console.error(error instanceof Error ? error.message : error); }
    if (next % 20 === 0) console.log(`batches ${next}/${batches.length}, tagged ${written}, failed ${failed}`);
  }
}
await Promise.all(Array.from({ length: concurrency }, worker));
const [pin, pout] = PRICE[MODEL] ?? [0, 0];
console.log(JSON.stringify({ model: MODEL, items: todo.length, tagged: written, failed, calls: usage.calls, cost_usd: Number(((usage.input * pin + usage.output * pout) / 1e6).toFixed(3)) }));
