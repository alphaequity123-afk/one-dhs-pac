import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { CANONICAL_PASSAGES_SQL, canonicalTerms, orderCanonical, type CanonicalRow } from "../lib/ask/canonical-evidence";
import { matchCanonicalSources } from "../lib/ask/canonical-sources";

/**
 * The read of a canonical source by its slug, run against a real Postgres engine in memory.
 * It needs no vector search, so it is exercised here exactly as the application sends it.
 */
let db: PGlite;
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const readFor = async (question: string, ...slugs: string[]) => (await db.query<CanonicalRow>(CANONICAL_PASSAGES_SQL, [slugs.join(","), canonicalTerms(question, matchCanonicalSources(question)).join(" | ")])).rows;
const read = (...slugs: string[]) => readFor("", ...slugs);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create type resource_status as enum ('draft', 'published', 'archived');
    create type resource_tier as enum ('foundational', 'practice', 'reference');
    create table resources (id uuid primary key, slug text not null unique, kind text not null, title text not null, summary text not null default '', body text not null default '',
      collection_id text, parent_id uuid references resources(id), position int not null default 0, tier resource_tier, source_url text, status resource_status not null default 'draft');
    create index resources_parent_idx on resources (parent_id, position);
    create table passages (id bigserial primary key, resource_id uuid not null references resources(id), ordinal int not null, heading text not null default '', content text not null,
      fts tsvector generated always as (setweight(to_tsvector('english', coalesce(heading, '')), 'A') || setweight(to_tsvector('english', content), 'B')) stored, unique (resource_id, ordinal));
    create index passages_resource_idx on passages (resource_id);
    insert into resources (id, slug, kind, title, summary, body, parent_id, position, tier, status) values
      ('${id(1)}', 'community-hmong', 'community_brief', 'Hmong Minnesotans', 'A starting point.', 'Brief body.', null, 0, 'reference', 'published'),
      ('${id(2)}', 'community-hmong--history', 'community_section', 'History', '', 'History body.', '${id(1)}', 2, 'reference', 'published'),
      ('${id(3)}', 'community-hmong--language', 'community_section', 'Language', '', 'Language body.', '${id(1)}', 1, 'reference', 'published'),
      ('${id(4)}', 'community-hmong--draft', 'community_section', 'Draft part', '', 'Not published.', '${id(1)}', 3, 'reference', 'draft'),
      ('${id(5)}', 'community-rural', 'community_brief', 'Rural and Greater Minnesota (place, not a race)', 'Place, not a race.', 'Distance and broadband shape access.', null, 0, 'reference', 'published'),
      ('${id(6)}', 'community-karen', 'community_brief', 'Karen Minnesotans', '', 'Archived body.', null, 0, 'reference', 'archived'),
      ('${id(7)}', 'community-karen--part', 'community_section', 'Part', '', 'Part body.', '${id(6)}', 1, 'reference', 'published'),
      ('${id(8)}', 'cultural-intelligence-hmong', 'course', 'Cultural intelligence: Hmong', '', 'Older guide.', null, 0, 'practice', 'published'),
      ('${id(9)}', 'cultural-intelligence-hmong--art', 'lesson', 'Art', '', 'Older guide: art.', '${id(8)}', 1, 'practice', 'published');
    insert into passages (resource_id, ordinal, heading, content)
      select '${id(1)}', n, 'Section ' || n, 'Hmong brief passage ' || n from generate_series(0, 11) n;
    insert into passages (resource_id, ordinal, heading, content)
      select '${id(2)}', n, 'History ' || n, 'History passage ' || n from generate_series(0, 4) n;
    insert into passages (resource_id, ordinal, heading, content) values
      ('${id(3)}', 0, 'Language', 'Language passage 0'), ('${id(4)}', 0, 'Draft', 'Draft passage about history and language'),
      ('${id(7)}', 0, 'Part', 'Part of an archived brief'), ('${id(9)}', 0, 'Art', 'Art passage');`);
}, 30000);
afterAll(async () => { await db?.close(); });

describe("reading a canonical source by slug", () => {
  it("returns the brief's own opening passages when the question adds no words of its own", async () => {
    const rows = await read("community-hmong");
    expect(rows.map(row => row.slug)).toEqual(Array(8).fill("community-hmong"));
    expect(rows.map(row => row.ordinal)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });
  it("adds the passages of its published child pages that share a word with the question, after the brief", async () => {
    const rows = await readFor("What does the Hmong community brief say about history and language?", "community-hmong");
    expect(rows.slice(0, 8).every(row => row.slug === "community-hmong")).toBe(true);
    const pages = rows.slice(8);
    expect(new Set(pages.map(row => row.slug))).toEqual(new Set(["community-hmong--language", "community-hmong--history"]));
    expect(pages.every(row => row.parent_title === "Hmong Minnesotans" && Number(row.child) === 1)).toBe(true);
    expect(rows.map(row => row.slug)).not.toContain("community-hmong--draft");
  });
  it("never returns another resource, however similar its name", async () => {
    const slugs = new Set((await read("community-hmong")).map(row => row.slug));
    expect([...slugs].filter(slug => slug.startsWith("cultural-intelligence"))).toEqual([]);
  });
  it("returns a published brief that has no indexed passages, from its own summary and text", async () => {
    const rows = await read("community-rural");
    expect(rows).toHaveLength(1);
    expect(rows[0].passage_id).toBeNull();
    expect(rows[0].content).toBe("Place, not a race.\n\nDistance and broadband shape access.");
    const question = "What barriers to services does the rural Minnesota brief describe?";
    expect(orderCanonical(rows, matchCanonicalSources(question), question)[0]).toMatchObject({ slug: "community-rural", canonicalSource: "community-rural" });
  });
  it("returns nothing for an archived brief, or for the pages under it", async () => {
    expect(await read("community-karen")).toEqual([]);
  });
  it("reads several sources in the order they were asked for, and ignores a slug that does not exist", async () => {
    const rows = await read("community-rural", "community-missing", "community-hmong");
    const own = rows.filter(row => Number(row.child) === 0).map(row => row.slug);
    expect([...new Set(own)]).toEqual(["community-rural", "community-hmong"]);
    expect(rows.length).toBeLessThanOrEqual(64);
  });
  it("orders what the database returns so the brief leads and the most relevant passages follow", async () => {
    const question = "What does the Hmong community brief say about history?";
    const ordered = orderCanonical(await readFor(question, "community-hmong"), matchCanonicalSources(question), question);
    expect(ordered).toHaveLength(6);
    expect(ordered[0].slug).toBe("community-hmong");
    expect(ordered.map(passage => passage.slug)).toContain("community-hmong--history");
    expect(ordered.every(passage => passage.passageId > 0)).toBe(true);
  });
});
