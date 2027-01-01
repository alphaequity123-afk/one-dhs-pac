/** Fill missing passage vectors in bounded batches; preserve existing vectors and concurrent edits. */
import { verifyLimitedCoverage } from "../../lib/deploy/prepare-steps.ts";
import postgres from "postgres";
import { vertexConfigured, vertexEmbed, vertexSelected } from "../../lib/ask/vertex.ts";

type Batch = { data: Array<{ index: number; embedding: number[] }> };

const pause = (attempt: number) => new Promise(resolve => setTimeout(resolve, 2000 * (attempt + 1)));
const retryable = (status: number) => status === 429 || status >= 500;

async function openAiBatch(input: string[]): Promise<Batch> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const response = await fetch("https://api.openai.com/v1/embeddings", {
      method: "POST",
      headers: { authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ model: process.env.EMBEDDING_MODEL || "text-embedding-3-small", input }),
      signal: AbortSignal.timeout(90_000),
    });
    if (response.ok) return await response.json() as Batch;
    const status = response.status;
    // Distinguish a temporary request limit from an account block. Keep provider text and inputs out of logs.
    let wait = 0;
    if (status === 429) {
      const body = await response.json().catch(() => null) as { error?: { code?: string; type?: string } } | null;
      const markers = [body?.error?.code, body?.error?.type];
      if (markers.includes("insufficient_quota") || markers.includes("billing_hard_limit_reached")) {
        throw new Error("Passage embedding blocked by provider account quota (429).");
      }
      const retryMs = Number(response.headers.get("retry-after-ms")) || 1000 * Number(response.headers.get("retry-after"));
      wait = Number.isFinite(retryMs) && retryMs > 0 ? Math.ceil(retryMs) + 500 : 15_000 * (attempt + 1);
      if (wait > 180_000 || attempt === 4) throw new Error("Passage embedding still rate limited (429).");
      console.log("Indexing paused after a request limit. Retrying in " + Math.ceil(wait / 1000) + " seconds.");
    } else {
      await response.body?.cancel();
    }
    if (attempt === 4 || !retryable(status)) throw new Error(`Passage embedding failed (${status}).`);
    if (wait) await new Promise(resolve => setTimeout(resolve, wait));
    else await pause(attempt);
  }
  throw new Error("Passage embedding failed.");
}

async function vertexBatch(input: string[]): Promise<Batch> {
  for (let attempt = 0; ; attempt++) {
    try {
      return { data: (await vertexEmbed(input, "document")).map((embedding, index) => ({ index, embedding })) };
    } catch (error) {
      const status = (error as { status?: number }).status ?? 0;
      if (attempt === 4 || !retryable(status)) throw error;
      await pause(attempt * 3);
    }
  }
}

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set.");
const checkOnly = process.argv.includes("--check-only");
const limited = process.argv.includes("--limited-156");
if (limited && !checkOnly) throw new Error("Limited releases must use check-only mode.");
if (!checkOnly && (vertexSelected() ? !vertexConfigured() : !process.env.OPENAI_API_KEY)) throw new Error(`${vertexSelected() ? "VERTEX_PROJECT or GEMINI_API_KEY" : "OPENAI_API_KEY"} is required to prepare Ask's meaning index.`);
const db = postgres(url, { max: 2, prepare: false, onnotice: () => {}, ssl: /localhost|127\.0\.0\.1|host=\/tmp|\.railway\.internal|sslmode=disable/.test(url) ? false : "require" });
let embedded = 0;
try {
  const [counts] = await db<Array<{ resources: number; passages: number }>>`select
    (select count(*)::int from resources where status = 'published') as resources,
    (select count(*)::int from passages) as passages`;
  if (!counts.resources || !counts.passages) throw new Error("Knowledge base is empty; load the resources and passages first.");
  let cursor = 0;
  while (!limited) {
    const rows = await db<Array<{ id: number; heading: string; content: string; content_hash: string }>>`
      select id, heading, content, content_hash from passages where embedding is null and id > ${cursor} order by id limit 16`;
    if (!rows.length) break;
    if (checkOnly) throw new Error("Passages need indexing. Deployment check made no paid API calls; authorize indexing separately.");
    const input = rows.map(row => `${row.heading}\n${row.content}`);
    const result = vertexSelected() ? await vertexBatch(input) : await openAiBatch(input);
    if (result.data.length !== rows.length) throw new Error("Embedding response did not cover every requested passage.");
    const indexes = new Set<number>();
    for (const item of result.data) {
      if (!Number.isInteger(item.index) || !rows[item.index] || indexes.has(item.index) || item.embedding.length !== 1536 || item.embedding.some(value => !Number.isFinite(value))) throw new Error("Invalid passage embedding response.");
      indexes.add(item.index);
    }
    await db.begin(async tx => {
      for (const item of result.data) {
        const row = rows[item.index];
        const updated = await tx`update passages set embedding = ${`[${item.embedding.join(",")}]`}::vector
          where id = ${row.id} and content_hash = ${row.content_hash} and embedding is null returning id`;
        embedded += updated.length;
      }
    });
    cursor = Number(rows.at(-1)!.id);
    if (embedded % 512 === 0) console.log(`Indexed ${embedded} passages`);
  }
  const [remaining] = await db<Array<{ count: number }>>`select count(*)::int as count from passages where embedding is null`;
  if (limited) {
    const [coverage] = await db<Array<{ unreachable: number; empty_keywords: number }>>`select
      (select count(*)::int from resources r where r.status = 'published' and not exists
        (select 1 from passages p where p.resource_id = r.id)) as unreachable,
      (select count(*)::int from passages where embedding is null and (fts is null or length(fts) = 0)) as empty_keywords`;
    verifyLimitedCoverage(process.env.PAC_LIMITED_SEARCH, remaining.count, coverage.unreachable, coverage.empty_keywords);
  } else if (remaining.count) throw new Error(`${remaining.count} passages still need indexing; rerun after concurrent content changes finish.`);
  console.log(JSON.stringify({ publishedResources: counts.resources, passages: counts.passages, embedded, missing: remaining.count }));
} finally {
  await db.end();
}
