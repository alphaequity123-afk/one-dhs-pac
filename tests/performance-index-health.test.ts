/**
 * GET /api/health/index: counts that show whether the knowledge base is completely indexed. The counting runs on
 * this repository's own schema in an in-memory database; the route is checked for what it reveals and how it limits itself.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { applySearchMigration, knowledgeBase, loadCorpus, type Corpus } from "./helpers/kb-test-database";
import { indexHealth, parseSlugs, slugHealth, MAX_SLUGS, type Run } from "../lib/kb/index-health";

vi.mock("server-only", () => ({}));
const database = vi.hoisted(() => ({ configured: true, statements: [] as string[], begin: vi.fn() }));
vi.mock("@/lib/db", () => ({ databaseConfigured: () => database.configured, sql: () => ({ begin: database.begin }) }));

let db: PGlite;
let corpus: Corpus;
const run: Run = async (text, params = []) => (await db.query(text, params.map(p => Array.isArray(p) ? `{${p.join(",")}}` : p))).rows as never;

beforeAll(async () => {
  db = await knowledgeBase();
  corpus = await loadCorpus(db, { topLevel: 60 });
  await applySearchMigration(db);
  // A few links between published resources, one resource with no passages, and one link to a draft.
  await db.exec(`
    insert into resource_links (from_id, to_id, kind)
      select a.id, b.id, 'related' from resources a join resources b on b.slug = 'res-' || (substring(a.slug from 5)::int + 1)
      where a.parent_id is null and b.parent_id is null and a.status = 'published' and b.status = 'published' and substring(a.slug from 5)::int % 3 = 0;
    insert into resources (slug, kind, title, status) values ('new-and-unindexed', 'reading', 'New', 'published');`);
}, 120_000);
afterAll(async () => { await db?.close(); });

describe("the counts", () => {
  it("match the database", async () => {
    const health = await indexHealth(run);
    const one = async (text: string) => Number((await db.query<{ n: number }>(text)).rows[0].n);
    expect(health.published_resources).toBe(corpus.published + 1);
    expect(health.passages).toBe(corpus.passages);
    expect(health.published_resources_without_passages).toBe(1);
    expect(health.passages_without_embedding).toBe(await one("select count(*) n from passages where embedding is null"));
    expect(health.passages_without_embedding).toBeGreaterThan(0);
    expect(health.published_resources_with_unembedded_passages).toBe(await one("select count(distinct p.resource_id) n from passages p join resources r on r.id = p.resource_id where p.embedding is null and r.status = 'published'"));
    expect(health.graph_edges).toBe(await one("select count(*) n from resource_links l join resources a on a.id = l.from_id join resources b on b.id = l.to_id where a.status = 'published' and b.status = 'published'"));
    expect(health.graph_edges).toBeGreaterThan(0);
    expect(health.published_top_level_resources).toBe(await one("select count(*) n from resources where status = 'published' and parent_id is null"));
    expect(health.published_top_level_resources_without_edges).toBeGreaterThan(0);
    expect(health.published_top_level_resources_without_edges).toBeLessThan(health.published_top_level_resources);
    expect(health.newest_resource_update).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(health.newest_migration).toBe("0022_search_passages_index_first.sql");
    expect(health.migrations_applied).toBe(9);
  });

  it("are numbers, a time and a migration file name, and nothing else", async () => {
    const health = await indexHealth(run);
    for (const [key, value] of Object.entries(health)) {
      if (key === "newest_resource_update" || key === "newest_migration") expect(typeof value === "string" || value === null).toBe(true);
      else expect(Number.isInteger(value), key).toBe(true);
    }
    expect(JSON.stringify(health)).not.toMatch(/term\d|Resource \d|res-\d/);
  });

  it("report a database that has never been migrated as having no migrations, not as an error", async () => {
    const without: Run = async (text, params) => { if (text.includes("app_migrations")) throw new Error('relation "app_migrations" does not exist'); return run(text, params); };
    expect(await indexHealth(without)).toMatchObject({ migrations_applied: 0, newest_migration: null });
  });
});

describe("named resources", () => {
  it("says for each whether it is published and indexed", async () => {
    const draft = (await db.query<{ slug: string }>("select slug from resources where status = 'draft' limit 1")).rows[0].slug;
    const good = (await db.query<{ slug: string; n: number; e: number }>(
      "select r.slug, count(p.id)::int n, count(p.embedding)::int e from resources r join passages p on p.resource_id = r.id where r.status = 'published' group by r.slug having count(p.id) > 1 limit 1")).rows[0];
    const result = await slugHealth(run, [good.slug, "new-and-unindexed", draft, "no-such-resource"]);
    expect(result).toEqual([
      { slug: good.slug, found: true, published: true, passages: good.n, embedded_passages: good.e },
      { slug: "new-and-unindexed", found: true, published: true, passages: 0, embedded_passages: 0 },
      expect.objectContaining({ slug: draft, found: true, published: false }),
      { slug: "no-such-resource", found: false, published: false, passages: 0, embedded_passages: 0 },
    ]);
    expect(await slugHealth(run, [])).toEqual([]);
  });

  it("accepts up to 80 well-formed slugs and refuses anything else", () => {
    expect(parseSlugs(null)).toEqual([]);
    expect(parseSlugs("")).toEqual([]);
    expect(parseSlugs("community-hmong, training-cultural-humility-all-staff,community-hmong")).toEqual(["community-hmong", "training-cultural-humility-all-staff"]);
    expect(parseSlugs(Array.from({ length: MAX_SLUGS }, (_, i) => `s-${i}`).join(","))).toHaveLength(80);
    expect(parseSlugs(Array.from({ length: MAX_SLUGS + 1 }, (_, i) => `s-${i}`).join(","))).toBeNull();
    for (const bad of ["Community-Hmong", "a b", "a';drop table resources;--", "../etc", "-leading", "a".repeat(121), "ok,%27"]) expect(parseSlugs(bad), bad).toBeNull();
  });
});

describe("the route", () => {
  const load = async () => { vi.resetModules(); return (await import("../app/api/health/index/route")).GET; };
  beforeEach(() => {
    vi.unstubAllEnvs(); vi.stubEnv("PAC_UNIT", "dsd");
    database.configured = true; database.statements = [];
    database.begin.mockReset().mockImplementation(async (mode: string, work: (tx: unknown) => Promise<unknown>) => {
      database.statements.push(`begin ${mode}`);
      return work({ unsafe: async (text: string, params: unknown[] = []) => { database.statements.push(text.trim().split("\n")[0]); return text.startsWith("set local") ? [] : run(text, params); } });
    });
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  it("answers without sign-in with the counts, the build and the automation setting", async () => {
    vi.stubEnv("K_REVISION", "one-dsd-2027-00042-abc"); vi.stubEnv("QUALITY_AUTOMATION", "off");
    const GET = await load();
    const response = await GET(new Request("http://test.local/api/health/index"));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const body = await response.json();
    expect(body).toMatchObject({ build: "one-dsd-2027-00042-abc", unit: "dsd", quality_automation: "off", database_configured: true, status: "incomplete" });
    expect(body.index.published_resources_without_passages).toBe(1);
    expect(body.measured_at).toMatch(/^\d{4}-/);
    expect(body.resources).toBeUndefined();
    expect(Object.keys(body).sort()).toEqual(["build", "database_configured", "index", "measured_at", "quality_automation", "status", "unit"]);
  });

  it("reads in one read-only transaction with a statement limit set first", async () => {
    const GET = await load();
    await GET(new Request("http://test.local/api/health/index"));
    expect(database.statements[0]).toBe("begin read only");
    expect(database.statements[1]).toMatch(/^set local statement_timeout = \d{3,4}$/);
    expect(Number(database.statements[1].split("= ")[1])).toBeLessThanOrEqual(3000);
    expect(database.statements.filter(s => /insert|update|delete|create|alter|drop/i.test(s))).toEqual([]);
  });

  it("keeps the result for a few minutes, so repeated checks do not reach the database", async () => {
    const GET = await load();
    await GET(new Request("http://test.local/api/health/index"));
    await Promise.all([GET(new Request("http://test.local/api/health/index")), GET(new Request("http://test.local/api/health/index"))]);
    expect(database.begin).toHaveBeenCalledTimes(1);
    const source = readFileSync(new URL("../app/api/health/index/route.ts", import.meta.url), "utf8");
    expect(source).toMatch(/KEEP_MS = 5 \* 60_000/);
  });

  it("reports QUALITY_AUTOMATION as on unless it is switched off", async () => {
    const GET = await load();
    expect((await (await GET(new Request("http://test.local/api/health/index"))).json()).quality_automation).toBe("on");
  });

  it("answers for named resources, and refuses a malformed list before touching the database", async () => {
    const GET = await load();
    const ok = await (await GET(new Request("http://test.local/api/health/index?slugs=new-and-unindexed,no-such-resource"))).json();
    expect(ok.resources).toEqual([
      { slug: "new-and-unindexed", found: true, published: true, passages: 0, embedded_passages: 0 },
      { slug: "no-such-resource", found: false, published: false, passages: 0, embedded_passages: 0 },
    ]);
    const calls = database.begin.mock.calls.length;
    const bad = await GET(new Request("http://test.local/api/health/index?slugs=a';select%201"));
    expect(bad.status).toBe(400);
    expect(database.begin.mock.calls.length).toBe(calls);
  });

  it("says unavailable, with the build, when the database cannot be reached or is not configured", async () => {
    database.begin.mockReset().mockRejectedValue(new Error("connect ECONNREFUSED"));
    let GET = await load();
    let response = await GET(new Request("http://test.local/api/health/index"));
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ status: "unavailable", index: null, build: expect.any(String) });
    // A failure is not retried on every request either.
    await GET(new Request("http://test.local/api/health/index"));
    expect(database.begin).toHaveBeenCalledTimes(1);
    database.configured = false;
    GET = await load();
    response = await GET(new Request("http://test.local/api/health/index"));
    expect(response.status).toBe(503);
    expect((await response.json()).database_configured).toBe(false);
  });
});
