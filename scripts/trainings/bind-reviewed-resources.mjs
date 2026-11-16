/** Bind accepted written training review to exact generated search readings. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { TRAININGS } from '../../lib/trainings/catalog.generated.ts';
import { trainingResources } from '../../lib/kb/training-resources.ts';
const hash = text => createHash('sha256').update(text).digest('hex');
const reviewPath = 'data/editorial/reviews/2026-11-16-written-training-review.json';
const reviewBytes = readFileSync(reviewPath), review = JSON.parse(reviewBytes);
assert.equal(review.status, 'reviewed_written_training_revision');
for (const course of review.reports) {
  assert.equal(hash(readFileSync(`data/trainings/built/${course.training}.json`)), course.builtSha256);
  for (const receipt of course.reviewReceipts) assert.equal(hash(readFileSync(receipt.path)), receipt.sha256);
}
const generated = trainingResources(TRAININGS);
const imported = new Map(readFileSync('data/kb/resources.jsonl', 'utf8').trim().split('\n').map(line => {
  const row = JSON.parse(line); return [row.slug, row];
}));
const entries = generated.map(row => {
  const actual = imported.get(row.slug);
  assert.ok(actual);
  assert.deepEqual([actual.title, actual.summary, actual.body], [row.title, row.summary, row.body]);
  return { slug: row.slug, legacyId: row.legacy_id, route: row.legacy_href,
    readingSha256: hash(JSON.stringify([row.title, row.summary, row.body])),
    review: { status: 'accepted_written_training_revision', date: '2026-11-16', receipt: reviewPath,
      receiptSha256: hash(reviewBytes), scope: 'Generated reading, title and summary from the reviewed written course; recorded media and cited readings are separate.' } };
});
assert.equal(entries.length, 22);
writeFileSync('data/editorial/training-resource-reviews.json', JSON.stringify({ schemaVersion: 1, entries }, null, 2) + '\n');
console.log(JSON.stringify({ reviewedTrainingReadings: entries.length, mediaApprovalInferred: false }));
