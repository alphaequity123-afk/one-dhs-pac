/**
 * A knowledge-base database for tests: this repository's own migrations applied to an in-memory PostgreSQL.
 * The test engine has no pgvector, so `vector` is a plain number array with a cosine-distance `<=>` operator
 * and no HNSW index. That makes meaning search exact, which is what a comparison of two search functions needs.
 * No network, no paid service.
 */
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const MIGRATIONS = fileURLToPath(new URL("../../supabase/migrations/", import.meta.url));
export const SEARCH_ARGUMENTS = "text, vector, integer, resource_tier[], text[], text, text[], text";

const withoutPgvector = (sql: string) => sql
  .replace(/create extension if not exists vector;/gi, "")
  .replace(/vector\(1536\)/g, "vector")
  .replace(/^create index[^;]*using hnsw[^;]*;/gim, "");

export function migration(name: string): string {
  return readFileSync(MIGRATIONS + name, "utf8");
}

/** Migrations 0001 to 0009 (the search function before this change) applied, plus the table the migration runner keeps. */
export async function knowledgeBase(): Promise<PGlite> {
  const db = new PGlite({ extensions: { pg_trgm } });
  await db.exec(`create domain vector as float8[];
    create function vector_cosine_distance(a float8[], b float8[]) returns float8 language sql immutable as $$
      select 1 - sum(x * y) / nullif(sqrt(sum(x * x)) * sqrt(sum(y * y)), 0) from unnest(a, b) as t(x, y) $$;
    create operator <=> (leftarg = float8[], rightarg = float8[], function = vector_cosine_distance);
    create table app_migrations (name text primary key, applied_at timestamptz not null default now());`);
  for (const name of readdirSync(MIGRATIONS).filter(f => f.endsWith(".sql")).sort()) {
    if (name.slice(0, 4) > "0009") break;
    await db.exec(withoutPgvector(migration(name)));
    await db.query("insert into app_migrations (name) values ($1)", [name]);
  }
  return db;
}

/**
 * The 0009 function with one change: where it left the order of exactly tied passages to chance, ties go by passage
 * id. Nothing else differs, so it returns what 0009 returns with every tie settled the same way each time.
 */
export function previousSearchWithSettledTies(): string {
  const original = migration("0009_rank_candidate_boosts.sql");
  const settled = original
    .replace("public.search_passages(", "public.search_passages_0009_settled(")
    .replace("to_tsquery('english', keyword_query), 1) desc) as rnk", "to_tsquery('english', keyword_query), 1) desc, p.id) as rnk")
    .replace("row_number() over (order by p.embedding <=> query_embedding) as rnk", "row_number() over (order by p.embedding <=> query_embedding, p.id) as rnk")
    .replace("order by p.embedding <=> query_embedding limit 120", "order by p.embedding <=> query_embedding, p.id limit 120")
    .replace("  order by score desc\n  limit match_count", "  order by score desc, passage_id\n  limit match_count");
  // Five replacements, each of which must have found its place.
  const changed = settled.split("\n").filter((line, i) => line !== original.split("\n")[i]).length;
  if (changed !== 5) throw new Error(`Expected to settle ties in five places of 0009, changed ${changed}.`);
  return settled;
}

/** Keep the 0009 function under another name, then put the new one in its place, as the migration runner would. */
export async function applySearchMigration(db: PGlite, name = "0022_search_passages_index_first.sql"): Promise<void> {
  await db.exec(previousSearchWithSettledTies());
  await db.exec(`alter function search_passages(${SEARCH_ARGUMENTS}) rename to search_passages_0009`);
  await db.exec(migration(name));
  await db.query("insert into app_migrations (name) values ($1)", [name]);
}

/** A small repeatable random source, so the corpus is the same on every run. */
export function seeded(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

export const DIMENSIONS = 12;
export function unitVector(random: () => number): number[] {
  const v = Array.from({ length: DIMENSIONS }, () => random() * 2 - 1);
  const n = Math.sqrt(v.reduce((a, x) => a + x * x, 0));
  return v.map(x => Number((x / n).toFixed(6)));
}
export const vectorText = (v: number[]) => `{${v.join(",")}}`;

export type Corpus = { resources: number; passages: number; published: number };

/**
 * A synthetic catalog: courses with lessons, readings, drafts and archived items, four tiers, five collections,
 * four blocks, priorities and job-family tags. Words are made-up tokens whose frequency falls off steeply, so some
 * questions match a handful of passages and others match most of them.
 */
export async function loadCorpus(db: PGlite, options: { topLevel?: number; seed?: number } = {}): Promise<Corpus> {
  const random = seeded(options.seed ?? 20261220);
  const pick = <T,>(items: T[]) => items[Math.floor(random() * items.length)];
  const tiers = ["foundational", "intermediate", "advanced", "reference"];
  const collections = ["col-a", "col-b", "col-c", "col-d", "col-e"];
  const blocks = ["block-1", "block-2", "block-3", "block-4"];
  const priorities = [null, null, null, "starting_point", "important", "retire_candidate"];
  await db.exec(collections.map(c => `insert into collections (id, title) values ('${c}', '${c}');`).join("")
    + blocks.map(b => `insert into blocks (id, name) values ('${b}', '${b}');`).join("")
    + `insert into job_families (id, title) values ('fam-a', 'Family A'), ('fam-b', 'Family B');`);
  // Word k is used about 1/(k+1) as often as the commonest word.
  const word = () => `term${Math.min(399, Math.floor(1 / (random() * 0.999 + 0.0025)) - 1)}`;
  const text = (words: number) => Array.from({ length: words }, word).join(" ");
  const topLevel = options.topLevel ?? 420;
  let resources = 0, passages = 0, published = 0;
  const resourceRows: string[] = [], passageRows: string[] = [], familyRows: string[] = [];
  const uuid = (n: number) => `00000000-0000-4000-8000-${n.toString(16).padStart(12, "0")}`;
  const addResource = (parent: number | null, status: string) => {
    const n = ++resources;
    if (status === "published") published++;
    const priority = pick(priorities);
    resourceRows.push(`('${uuid(n)}', 'res-${n}', '${parent ? "lesson" : "course"}', 'Resource ${n}', ${parent ? `'${uuid(parent)}'` : "null"}, '${pick(tiers)}', '${pick(collections)}', '${pick(blocks)}', ${priority ? `'${priority}'` : "null"}, ${random() < 0.2}, '${status}')`);
    const r = random();
    if (!parent && r < 0.35) familyRows.push(`('${uuid(n)}', '${r < 0.2 ? "fam-a" : "fam-b"}', '${pick(["deep", "practice", "awareness"])}', ${random() < 0.1})`);
    const count = 1 + Math.floor(random() * 5);
    for (let ordinal = 0; ordinal < count; ordinal++) {
      passages++;
      // About one passage in forty has no vector yet, as after a deployment that loaded content without embedding it.
      const embedding = random() < 0.025 ? "null" : `'${vectorText(unitVector(random))}'`;
      passageRows.push(`('${uuid(n)}', ${ordinal}, '${text(2 + Math.floor(random() * 3))}', '${text(20 + Math.floor(random() * 90))}', 'h${passages}', ${embedding})`);
    }
    return n;
  };
  for (let i = 0; i < topLevel; i++) {
    const roll = random();
    const status = roll < 0.9 ? "published" : roll < 0.95 ? "draft" : "archived";
    const parent = addResource(null, status);
    const lessons = random() < 0.45 ? 1 + Math.floor(random() * 4) : 0;
    for (let j = 0; j < lessons; j++) addResource(parent, random() < 0.93 ? "published" : "draft");
  }
  await db.exec(`insert into resources (id, slug, kind, title, parent_id, tier, collection_id, block_id, priority, all_job_families, status) values ${resourceRows.join(",")};`);
  await db.exec(`insert into resource_job_families (resource_id, job_family_id, depth, written_for) values ${familyRows.join(",")};`);
  for (let at = 0; at < passageRows.length; at += 400)
    await db.exec(`insert into passages (resource_id, ordinal, heading, content, content_hash, embedding) values ${passageRows.slice(at, at + 400).join(",")};`);
  await db.exec("analyze");
  return { resources, passages, published };
}
