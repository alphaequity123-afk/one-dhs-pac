/**
 * Runs the course platform's migration (supabase/migrations/0024_course_platform.sql) up and down on a throwaway
 * PostgreSQL 16 cluster: up, a second time up (it is safe to repeat), the rules each table keeps, down, and up and
 * down again. The cluster is removed at the end, whatever happens.
 *
 * Usage: node scripts/slides/check-migration.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { throwawayPostgres } from "./throwaway-postgres.mjs";

const up = readFileSync(new URL("../../supabase/migrations/0024_course_platform.sql", import.meta.url), "utf8");
const down = readFileSync(new URL("../../supabase/rollback/0024_course_platform.sql", import.meta.url), "utf8");
const postgres = createRequire(import.meta.url)("postgres");
const cluster = await throwawayPostgres();
let checks = 0;
const ok = (value, message) => { checks++; assert.ok(value, message); };
const tables = async db => (await db`select table_name from information_schema.tables where table_schema = 'public' and table_name like 'platform_%' order by 1`).map(row => row.table_name);
const refused = async (db, statement, message) => {
  let error;
  try { await db.unsafe(statement); } catch (caught) { error = caught; }
  ok(error, message);
};

try {
  const db = postgres(cluster.url, { max: 1, onnotice: () => {} });
  for (const round of [1, 2]) {
    await db.unsafe(up);
    await db.unsafe(up);
    assert.deepEqual(await tables(db), ["platform_course_versions", "platform_courses", "platform_media"], `round ${round}: up makes the three tables`);
    checks++;
    await db.unsafe(`insert into platform_courses (id, kind, slug, title, draft) values ('coursesone', 'slides', 'first-course', 'First course', '{"format":"slide-course"}')`);
    const [row] = await db`select unit, revision, deleted_at, shown_version from platform_courses where id = 'coursesone'`;
    ok(row.unit === "dsd" && row.revision === 1 && row.deleted_at === null && row.shown_version === null, `round ${round}: a new course is One DSD's, at revision 1`);
    await refused(db, `insert into platform_courses (id, unit, kind, slug, title, draft) values ('coursetwo1', 'dhs', 'slides', 'other-course', 'Other', '{}')`, `round ${round}: a row for One DHS is refused`);
    await refused(db, `insert into platform_courses (id, kind, slug, title, draft) values ('coursetwo1', 'slides', 'first-course', 'Same slug', '{}')`, `round ${round}: a second course with the same slug is refused`);
    await refused(db, `insert into platform_courses (id, kind, slug, title, draft) values ('coursetwo1', 'videos', 'video-course', 'Video', '{}')`, `round ${round}: an unknown kind is refused`);
    await db.unsafe(`insert into platform_course_versions (course_id, number, document, purpose) values ('coursesone', 1, '{}', 'published')`);
    await refused(db, `insert into platform_course_versions (course_id, number, document, purpose) values ('coursesone', 1, '{}', 'review')`, `round ${round}: a version number is used once`);
    await refused(db, `insert into platform_course_versions (course_id, number, document, purpose) values ('coursesone', 2, '{}', 'draft')`, `round ${round}: a version is published or for review`);
    await db.unsafe(`insert into platform_media (sha256, kind, type, bytes, width, height, name, alt) values ('${"a".repeat(64)}', 'picture', 'image/jpeg', 1000, 640, 360, 'photo.jpg', 'A photograph.')`);
    await refused(db, `insert into platform_media (sha256, kind, type, bytes, name) values ('${"a".repeat(64)}', 'picture', 'image/jpeg', 1000, 'again.jpg')`, `round ${round}: the same file is kept once`);
    await refused(db, `insert into platform_media (unit, sha256, kind, type, bytes, name) values ('dhs', '${"b".repeat(64)}', 'picture', 'image/jpeg', 1000, 'x.jpg')`, `round ${round}: media for One DHS is refused`);
    await db.unsafe(`delete from platform_courses where id = 'coursesone'`);
    const [{ count }] = await db`select count(*)::int as count from platform_course_versions`;
    ok(count === 0, `round ${round}: removing a course removes its versions`);
    await db.unsafe(down);
    assert.deepEqual(await tables(db), [], `round ${round}: down removes every platform table`);
    checks++;
    await db.unsafe(down);
  }
  await db.end();
  console.log(`${checks} checks passed on ${cluster.version}: the migration runs up and down cleanly.`);
} finally {
  cluster.stop();
}
