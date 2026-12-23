/**
 * Migration 0022 replaces search_passages. These tests run the previous function (0009) and the new one side by
 * side on the same synthetic catalog and require the same results. They prove the logic; they cannot prove speed
 * or index use, because the test engine has no pgvector (see docs/PERFORMANCE.md for the measurements, and the
 * optional test at the end for a real PostgreSQL).
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import type { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { fuseHits } from "@/lib/ask/retrieve";
import { applySearchMigration, knowledgeBase, loadCorpus, seeded, unitVector, vectorText, SEARCH_ARGUMENTS, type Corpus } from "./helpers/kb-test-database";

type Hit = { passage_id: number; resource_id: string; score: number; keyword_rank: number | null; semantic_rank: number | null };
type Options = { keywords?: string; vector?: number[] | null; count?: number; tiers?: string[] | null; collections?: string[] | null; family?: string | null; blocks?: string[] | null; area?: string | null };

let db: PGlite;
let corpus: Corpus;

const list = (values?: string[] | null) => values ? `{${values.join(",")}}` : null;

async function search(fn: string, o: Options): Promise<Hit[]> {
  const result = await db.query<Hit>(
    `select passage_id::int as passage_id, resource_id, score, keyword_rank::int as keyword_rank, semantic_rank::int as semantic_rank
     from ${fn}($1, $2::vector, $3, $4::resource_tier[], $5::text[], $6, $7::text[], $8)`,
    [o.keywords ?? "", o.vector ? vectorText(o.vector) : null, o.count ?? 40, list(o.tiers), list(o.collections), o.family ?? null, list(o.blocks), o.area ?? null]);
  return result.rows;
}

/** The value each branch ranks by, read straight from the tables. */
async function metrics(ids: number[], o: Options): Promise<Map<number, { keyword: number | null; distance: number | null }>> {
  if (!ids.length) return new Map();
  const result = await db.query<{ id: number; keyword: number | null; distance: number | null }>(
    `select p.id::int as id,
       case when $2 <> '' then ts_rank_cd(p.fts, to_tsquery('english', $2), 1)::float8 end as keyword,
       case when $3::vector is not null then (p.embedding <=> $3::vector)::float8 end as distance
     from passages p where p.id = any($1::bigint[])`, [`{${ids.join(",")}}`, o.keywords ?? "", o.vector ? vectorText(o.vector) : null]);
  return new Map(result.rows.map(row => [row.id, row]));
}

const close = (a: number, b: number) => Math.abs(a - b) <= 1e-12 * Math.max(1, Math.abs(a), Math.abs(b));

/**
 * The same passages, ranks and scores as 0009. The only thing 0009 left open was the order of passages whose rank
 * values are exactly equal; the comparison is with 0009 as written except that those ties go by passage id
 * (tests/helpers/kb-test-database.ts), which is how the new function settles them.
 */
async function expectSame(o: Options) {
  const [before, after, original] = await Promise.all([search("search_passages_0009_settled", o), search("search_passages", o), search("search_passages_0009", o)]);
  expect(after.map(h => h.passage_id)).toEqual(before.map(h => h.passage_id));
  expect(after.map(h => [h.resource_id, h.keyword_rank, h.semantic_rank])).toEqual(before.map(h => [h.resource_id, h.keyword_rank, h.semantic_rank]));
  after.forEach((hit, i) => expect(close(hit.score, before[i].score), `score ${i + 1}: ${hit.score} and ${before[i].score}`).toBe(true));
  // And against 0009 exactly as written: the same number of results, differing only where passages are tied.
  expect(after.length).toBe(original.length);
  const originalIds = new Set(original.map(h => h.passage_id));
  const different = after.filter(h => !originalIds.has(h.passage_id)).length;
  expect(different).toBeLessThanOrEqual(Math.ceil(after.length * 0.1));
  return { before, after };
}

beforeAll(async () => {
  db = await knowledgeBase();
  corpus = await loadCorpus(db);
  await applySearchMigration(db);
}, 120_000);
afterAll(async () => { await db?.close(); });

const random = seeded(77);
const questionVector = () => unitVector(random);
// From one matching passage to most of the catalog, joined by "or" (Ask) and by "and" (search suggestions).
const KEYWORDS = ["term250 | term311", "term40 | term41 | term42", "term9 | term120", "term5 | term6 | term7 | term8", "term3 & term4", "term2 & term30", "term60", "term1 | term399"];

describe("search_passages after migration 0022", () => {
  it("is built on a catalog large enough to mean something", () => {
    expect(corpus.passages).toBeGreaterThan(2000);
    expect(corpus.published).toBeLessThan(corpus.resources);
  });

  it("keeps the signature, result columns and volatility of 0009", async () => {
    const { rows } = await db.query<{ proname: string; args: string; result: string; provolatile: string; prolang: string }>(
      `select p.proname, pg_get_function_identity_arguments(p.oid) as args, pg_get_function_result(p.oid) as result, p.provolatile, l.lanname as prolang
       from pg_proc p join pg_language l on l.oid = p.prolang where p.proname in ('search_passages', 'search_passages_0009') order by p.proname`);
    expect(rows).toHaveLength(2);
    expect(rows[0].args).toBe(rows[1].args);
    expect(rows[0].result).toBe(rows[1].result);
    expect(rows[0].provolatile).toBe(rows[1].provolatile);
    expect(rows[0].prolang).toBe("sql");
    // Defaults still let scripts call it with three arguments.
    expect((await db.query("select * from search_passages('term5', null, 5)")).rows.length).toBeGreaterThan(0);
  });

  it("raises the index's candidate limit for this function only, above the 180 it asks for", async () => {
    const { rows } = await db.query<{ proconfig: string[] | null }>(`select proconfig from pg_proc where oid = 'search_passages(${SEARCH_ARGUMENTS})'::regprocedure`);
    const setting = rows[0].proconfig?.find(value => value.startsWith("hnsw.ef_search="));
    expect(Number(setting?.split("=")[1])).toBeGreaterThanOrEqual(180);
    expect((await db.query<{ value: string | null }>("select current_setting('hnsw.ef_search', true) as value")).rows[0].value ?? "").toBe("");
  });

  it("returns the same keyword results as 0009", async () => {
    for (const keywords of KEYWORDS) {
      const { after } = await expectSame({ keywords, vector: null, count: 500 });
      expect(after.every(hit => hit.keyword_rank !== null && hit.semantic_rank === null)).toBe(true);
      expect(after.length).toBeLessThanOrEqual(120);
    }
  });

  it("returns the same meaning results as 0009, with all 120 candidates", async () => {
    for (let i = 0; i < 6; i++) {
      const { after } = await expectSame({ keywords: "", vector: questionVector(), count: 500 });
      expect(after).toHaveLength(120);
      expect(after.every(hit => hit.semantic_rank !== null && hit.keyword_rank === null)).toBe(true);
    }
  });

  it("returns the same combined results as 0009, with and without a job family", async () => {
    for (const keywords of KEYWORDS) {
      const vector = questionVector();
      await expectSame({ keywords, vector, count: 40 });
      await expectSame({ keywords, vector, count: 40, family: "fam-a" });
      await expectSame({ keywords, vector, count: 8, family: "fam-b", area: "no-such-area" });
    }
  });

  it("gives the same results when Ask runs the keyword half and the meaning half at the same time and joins them", async () => {
    const text = (hits: Hit[]) => hits.map(h => ({ ...h, passage_id: String(h.passage_id), keyword_rank: h.keyword_rank === null ? null : String(h.keyword_rank), semantic_rank: h.semantic_rank === null ? null : String(h.semantic_rank) }));
    for (const keywords of [...KEYWORDS, ""]) for (const family of [null, "fam-a"]) {
      const vector = questionVector();
      const whole = text(await search("search_passages", { keywords, vector, count: 40, family }));
      const joined = fuseHits(text(await search("search_passages", { keywords, vector: null, count: 120, family })), text(await search("search_passages", { keywords: "", vector, count: 120, family })), 40);
      // Exact ties may be written in either order by the last digit of the database's own sum; the scores settle that.
      const order = (hits: typeof joined) => [...hits].sort((a, b) => Math.round(b.score * 1e12) - Math.round(a.score * 1e12) || Number(a.passage_id) - Number(b.passage_id));
      expect(joined.map(h => h.score.toFixed(12))).toEqual(order(whole).map(h => h.score.toFixed(12)));
      const lowest = Math.round(joined.at(-1)!.score * 1e12);
      const settled = (hits: typeof joined) => order(hits).filter(h => Math.round(h.score * 1e12) > lowest).map(h => [h.passage_id, h.resource_id, h.keyword_rank, h.semantic_rank]);
      expect(settled(joined)).toEqual(settled(whole));
    }
  });

  it("returns the same results as 0009 under tier, collection and block filters", async () => {
    const filters: Options[] = [{ tiers: ["foundational"] }, { collections: ["col-a", "col-c"] }, { blocks: ["block-2"] }, { tiers: ["advanced", "reference"], collections: ["col-e"], blocks: ["block-1", "block-4"] }, { collections: ["no-such-collection"] }];
    for (const filter of filters) for (const keywords of KEYWORDS.slice(0, 4)) {
      const { after } = await expectSame({ ...filter, keywords, vector: questionVector(), count: 60 });
      if (filter.collections?.[0] === "no-such-collection") expect(after).toHaveLength(0);
    }
  });

  it("never returns a passage of a resource that is not published, or that has no vector for meaning search", async () => {
    const hits = await search("search_passages", { keywords: "term0 | term1 | term2", vector: questionVector(), count: 500 });
    const { rows } = await db.query<{ status: string; embedded: boolean; id: number }>(
      "select p.id::int as id, r.status::text as status, p.embedding is not null as embedded from passages p join resources r on r.id = p.resource_id where p.id = any($1::bigint[])", [`{${hits.map(h => h.passage_id).join(",")}}`]);
    expect(rows.every(row => row.status === "published")).toBe(true);
    const embedded = new Map(rows.map(row => [row.id, row.embedded]));
    expect(hits.filter(h => h.semantic_rank !== null).every(h => embedded.get(h.passage_id))).toBe(true);
  });

  it("returns nothing for no keywords and no vector, and ignores a keyword query with no usable words", async () => {
    expect(await search("search_passages", { keywords: "", vector: null })).toHaveLength(0);
    expect(await search("search_passages", { keywords: "the", vector: null })).toHaveLength(0);
  });

  it("gives the same answer every time, ties included", async () => {
    const o = { keywords: "term0 | term1", vector: questionVector(), count: 40 };
    const first = await search("search_passages", o);
    for (let i = 0; i < 3; i++) expect(await search("search_passages", o)).toEqual(first);
  });

  it("can answer the keyword step from the text index", async () => {
    await db.exec("set enable_seqscan = off");
    const plan = (await db.query<{ "QUERY PLAN": string }>("explain select p.id from passages p where p.fts @@ to_tsquery('english', 'term250 | term311')")).rows.map(row => row["QUERY PLAN"]).join("\n");
    await db.exec("reset enable_seqscan");
    expect(plan).toContain("passages_fts_idx");
  });
});

describe("a question that matches most of the catalog", () => {
  // The commonest made-up words appear in most passages, which is what "team", "first" or "work" do in the real catalog.
  const broad = "term0 | term1 | term2 | term3";

  it("is still ranked over every match, exactly as in 0009", async () => {
    const matched = (await db.query<{ n: number }>(
      "select count(*)::int as n from passages p join resources r on r.id = p.resource_id where r.status = 'published' and p.fts @@ to_tsquery('english', $1)", [broad])).rows[0].n;
    expect(matched).toBeGreaterThan(2000);
    const { after } = await expectSame({ keywords: broad, vector: null, count: 500 });
    expect(after).toHaveLength(120);
    // The best keyword match overall is first: no candidate was dropped before ranking.
    const best = (await db.query<{ id: number }>(
      `select p.id::int as id from passages p join resources r on r.id = p.resource_id
       where r.status = 'published' and p.fts @@ to_tsquery('english', $1) order by ts_rank_cd(p.fts, to_tsquery('english', $1), 1) desc, p.id limit 1`, [broad])).rows[0].id;
    expect(after.find(hit => hit.keyword_rank === 1)?.passage_id).toBe(best);
    await expectSame({ keywords: broad, vector: questionVector(), count: 40, family: "fam-a" });
  });
});

describe("the migration file", () => {
  const sql = readFileSync(new URL("../supabase/migrations/0022_search_passages_index_first.sql", import.meta.url), "utf8");
  const rollback = readFileSync(new URL("../supabase/rollback/0022_restore_search_passages_0009.sql", import.meta.url), "utf8");
  const previous = readFileSync(new URL("../supabase/migrations/0009_rank_candidate_boosts.sql", import.meta.url), "utf8");

  it("says plainly that it has not run in production, how to check it and how to undo it", () => {
    expect(sql).toContain("NOT YET RUN AGAINST THE PRODUCTION DATABASE");
    expect(sql).toMatch(/explain \(analyze, buffers\)/i);
    expect(sql).toContain("supabase/rollback/0022_restore_search_passages_0009.sql");
  });

  it("takes meaning candidates from the vector index before any join", () => {
    const nearest = sql.slice(sql.indexOf("nearest as materialized"), sql.indexOf("sem as ("));
    expect(nearest).toMatch(/from passages p\s+where/);
    expect(nearest).not.toMatch(/\bjoin\b/);
    expect(nearest).toMatch(/order by p\.embedding <=> query_embedding\s+limit 180/);
  });

  it("keeps the rollback identical to the 0009 function", () => {
    const body = (text: string) => text.slice(text.indexOf("CREATE OR REPLACE FUNCTION")).trim();
    expect(body(rollback)).toBe(body(previous));
  });
});

// Optional: PERF_DATABASE_URL names a real PostgreSQL with pgvector and this schema loaded (never production).
describe.skipIf(!process.env.PERF_DATABASE_URL)("on a real PostgreSQL with pgvector", () => {
  it("reads 180 nearest passages from the HNSW index", async () => {
    const postgres = (await import("postgres")).default;
    const real = postgres(process.env.PERF_DATABASE_URL!, { max: 1, prepare: false, onnotice: () => {} });
    try {
      const [{ embedding }] = await real<{ embedding: string }[]>`select embedding::text as embedding from passages where embedding is not null limit 1`;
      const plan = await real.begin(async tx => {
        await tx.unsafe("set local hnsw.ef_search = 400");
        return tx.unsafe("explain (analyze) select p.id from passages p where p.embedding is not null order by p.embedding <=> $1::vector limit 180", [embedding]);
      });
      const text = plan.map(row => row["QUERY PLAN"]).join("\n");
      expect(text).toContain("Index Scan using passages_embedding_idx");
      expect(text).toMatch(/Limit .*rows=180 /);
    } finally { await real.end(); }
  }, 60_000);
});
