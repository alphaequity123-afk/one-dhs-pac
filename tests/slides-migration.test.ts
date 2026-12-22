/**
 * The course platform's migration, up and down, on the in-memory PostgreSQL the other database tests use. The same
 * steps run on a throwaway PostgreSQL 16 cluster in scripts/slides/check-migration.mjs.
 */
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const up = readFileSync(new URL("../supabase/migrations/0024_course_platform.sql", import.meta.url), "utf8");
const down = readFileSync(new URL("../supabase/rollback/0024_course_platform.sql", import.meta.url), "utf8");
const tables = async (db: PGlite) => (await db.query<{ name: string }>(`select table_name as name from information_schema.tables where table_schema = 'public' and table_name like 'platform_%' order by 1`)).rows.map(row => row.name);

describe("migration 0024: the course store", () => {
  it("runs up twice, keeps its rules, and runs down", async () => {
    const db = new PGlite();
    await db.exec(up);
    await db.exec(up);
    expect(await tables(db)).toEqual(["platform_course_versions", "platform_courses", "platform_media"]);
    await db.exec(`insert into platform_courses (id, kind, slug, title, draft) values ('coursesone', 'slides', 'first-course', 'First course', '{}')`);
    const row = (await db.query<{ unit: string; revision: number }>("select unit, revision from platform_courses")).rows[0];
    expect(row).toEqual({ unit: "dsd", revision: 1 });
    await expect(db.exec(`insert into platform_courses (id, unit, kind, slug, title, draft) values ('coursetwo1', 'dhs', 'slides', 'b-course', 'B', '{}')`)).rejects.toThrow();
    await expect(db.exec(`insert into platform_courses (id, kind, slug, title, draft) values ('coursetwo1', 'slides', 'first-course', 'B', '{}')`)).rejects.toThrow();
    await expect(db.exec(`insert into platform_media (unit, sha256, kind, type, bytes, name) values ('dhs', '${"a".repeat(64)}', 'picture', 'image/png', 1, 'a.png')`)).rejects.toThrow();
    await db.exec(`insert into platform_course_versions (course_id, number, document, purpose) values ('coursesone', 1, '{}', 'published')`);
    await db.exec(`delete from platform_courses`);
    expect((await db.query("select * from platform_course_versions")).rows).toEqual([]);
    await db.exec(down);
    expect(await tables(db)).toEqual([]);
    await db.exec(up);
    expect(await tables(db)).toHaveLength(3);
    await db.close();
  });
});
