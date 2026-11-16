import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';

// Update the retained queue without inventing the missing historical source-map input.
// Current editorial acceptance comes only from the separately validated coverage ledger.
const root = new URL('../../', import.meta.url);
const read = path => JSON.parse(gunzipSync(readFileSync(new URL(path, root))));
const queue = read('data/editorial/review-work-queues.json.gz');
const coverage = read('data/editorial/coverage.json.gz');
const reviewed = new Map(coverage.entries.map(entry => [entry.slug, entry]));
const previous = new Map(queue.entries.map(entry => [entry.slug, entry]));
const rows = readFileSync(new URL('data/kb/resources.jsonl', root), 'utf8').split('\n').filter(Boolean).map(JSON.parse);
if (rows.length !== reviewed.size || previous.size > rows.length) throw Error('Coverage or inventory mismatch; regenerate coverage first.');
queue.entries = rows.map(row => {
  const receipt = reviewed.get(row.slug);
  if (!receipt) throw Error(`Missing coverage: ${row.slug}`);
  const digest = createHash('sha256').update(row.body).digest('hex');
  let entry = previous.get(row.slug);
  if (!entry) {
    if (!row.legacy_id.startsWith('training:')) throw Error(`Unclassified new resource: ${row.slug}`);
    entry = { slug: row.slug, legacyId: row.legacy_id, kind: row.kind, route: `/r/${row.slug}`,
      queue: 'authored_learning_editorial_review', sourceMapping: 'generated_training_identity',
      canonicalRoute: row.legacy_href,
      bodyAction: 'Review the full canonical training and role simulation; keep the generated reading synchronized with its transcript.',
      metadataAction: 'Review title, summary and audience labels with the full training.',
      sourceBoundary: 'Preserve cited source identities, assessments and their correctness; generated text is not editorial acceptance.',
      editorialAcceptanceInferred: false };
  }
  const accepted = ['reviewed_revision_ready', 'reviewed_retained_as_appropriate'].includes(receipt.status);
  if (entry.editorialReviewAccepted && !accepted) throw Error(`Previous acceptance requires reconciliation: ${row.slug}`);
  return { ...entry, bodySha256: digest, editorialReviewAccepted: accepted,
    ...(receipt.reviewedWrittenTraining && accepted ? { queue: 'accepted_written_training_revision' } : {}),
    ...(receipt.retainedEditorialReview && accepted ? { queue: 'retained_after_complete_editorial_read' } : {}),
    ...(entry.bodySha256 && entry.bodySha256 !== digest ? { previousBodySha256: entry.bodySha256, bodyChangedSinceQueueSnapshot: true } : {}) };
});
const count = key => Object.fromEntries([...new Set(queue.entries.map(entry => entry[key]))].map(value => [value, queue.entries.filter(entry => entry[key] === value).length]));
queue.summary = { ...queue.summary, inventory: rows.length, queueCounts: count('queue'), mappingCounts: count('sourceMapping'),
  acceptedWrittenTrainingVersions: queue.entries.filter(entry => entry.queue === 'accepted_written_training_revision').length,
  retainedEditorialResources: queue.entries.filter(entry => entry.editorialReviewAccepted && entry.queue === 'retained_after_complete_editorial_read').length,
  totalEditoriallyReviewed: queue.entries.filter(entry => entry.editorialReviewAccepted).length,
  authoredOrMixedPagesStillRequiringReview: queue.entries.filter(entry => !entry.editorialReviewAccepted && entry.queue !== 'recorded_transcript_fidelity_not_prose_rewrite').length };
writeFileSync(new URL('data/editorial/review-work-queues.json.gz', root), gzipSync(JSON.stringify(queue), { level: 9 }));
writeFileSync(new URL('data/editorial/review-work-queues-summary.json', root), JSON.stringify(queue.summary, null, 2) + '\n');
console.log(JSON.stringify({ inventory: queue.summary.inventory, reviewed: queue.summary.totalEditoriallyReviewed, pending: rows.length - queue.summary.totalEditoriallyReviewed }));
