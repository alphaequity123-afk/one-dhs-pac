/** Exercise real owner functions with disposable records in the isolated integration database. */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { sql } from "../../lib/db.js";
import { changeStatus, editResource, getPublishedResource } from "../../lib/kb/resources.js";
import { reindexResource } from "../../lib/kb/reindex.js";

const db = sql();
const [identity] = await db`select current_database() as name`;
assert.equal(identity.name, "pac_integration_20261116", "Refuse to change a production database");
const parent = randomUUID(), child = randomUUID(), archived = randomUUID();
const slug = `workflow-check-${parent}`;
const findings: string[] = [];
try {
  await db`insert into resources (id, slug, kind, title, body, status) values
    (${parent}, ${slug}, 'course', 'Workflow fixture', 'Original workflow wording.', 'draft'),
    (${child}, ${slug + '-lesson'}, 'lesson', 'Fixture lesson', 'Original lesson wording.', 'draft'),
    (${archived}, ${slug + '-archived'}, 'lesson', 'Archived fixture', 'Archived wording.', 'archived')`;
  await db`update resources set parent_id = ${parent} where id in (${child}, ${archived})`;
  assert.equal((await changeStatus(parent, "publish", "integration-check")).changed, 2);
  assert.ok(await getPublishedResource(slug));
  assert.equal(await getPublishedResource(slug + '-archived'), undefined);
  findings.push("Publishing includes draft lessons and preserves explicitly archived lessons.");

  await editResource(parent, { title: "Reviewed workflow fixture", summary: "", body: "Zebracobalt is the corrected contact route for this disposable test.", tier: null, outcome_area_id: null, source_url: null }, "integration-check", "Disposable workflow validation");
  const [prior] = await db`select body from resource_revisions where resource_id = ${parent}`;
  assert.equal(prior.body, "Original workflow wording.");
  const hits = await db`select * from search_passages('zebracobalt', null, 10) where resource_id = ${parent}`;
  assert.ok(hits.length);
  const [childPassage] = await db`select heading from passages where resource_id = ${child} limit 1`;
  assert.equal(childPassage.heading, "Reviewed workflow fixture · Fixture lesson");
  findings.push("Editing preserves the previous version and makes the correction retrievable.");
  findings.push("Renaming a course updates the course context in its lessons' search passages.");

  await db`update resources set body = 'Violetcopper replaces the previous contact route in this disposable test.' where id = ${parent}`;
  const outage = await reindexResource(db, parent, async () => { throw new Error("Simulated provider outage"); }, { allowEmbeddingRetry: true });
  assert.equal(outage.embeddingPending, true);
  const stale = await db`select * from search_passages('zebracobalt', null, 10) where resource_id = ${parent}`;
  const fresh = await db`select * from search_passages('violetcopper', null, 10) where resource_id = ${parent}`;
  assert.equal(stale.length, 0);
  assert.ok(fresh.length);
  findings.push("An embedding outage removes stale wording and leaves corrected wording searchable.");

  assert.equal((await changeStatus(parent, "unpublish", "integration-check")).changed, 2);
  assert.equal(await getPublishedResource(slug), undefined);
  assert.equal((await db`select * from search_passages('violetcopper', null, 10) where resource_id = ${parent}`).length, 0);
  assert.equal((await changeStatus(parent, "archive", "integration-check")).changed, 2);
  assert.equal((await changeStatus(parent, "restore", "integration-check")).changed, 3);
  assert.equal(await getPublishedResource(slug), undefined);
  findings.push("Unpublish and archive remove public access and retrieval; restore stays unpublished.");
  console.log(JSON.stringify({ database: identity.name, findings, passed: findings.length }));
} finally {
  await db`delete from resources where id in (${child}, ${archived}, ${parent})`;
  const [remaining] = await db`select count(*)::int as n from resources where id in (${child}, ${archived}, ${parent})`;
  assert.equal(remaining.n, 0);
  console.log("Disposable workflow records removed.");
  await db.end();
}
