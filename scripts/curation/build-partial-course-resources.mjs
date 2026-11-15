/** Serialize only independently accepted common-instruction corrections, never whole-course acceptance. */
import { readFileSync, writeFileSync } from 'node:fs';
import { courseReadingTarget } from '../../lib/kb/course-reading-target.ts';
import { createHash } from 'node:crypto';
const args = process.argv.slice(2), at = args.indexOf('--source');
if (at < 0) throw new Error('Supply the canonical source inventory.');
const inventory = JSON.parse(readFileSync(args[at + 1], 'utf8'));
const root = new URL('../../', import.meta.url);
const partial = JSON.parse(readFileSync(new URL('data/editorial/course-partial-field-revisions.json', root), 'utf8'));
const accepted = JSON.parse(readFileSync(new URL('data/editorial/course-field-revisions.json', root), 'utf8'));
const fullIds = new Set(accepted.courses.map(c => c.courseId));
const rows = readFileSync(new URL('data/kb/resources.jsonl', root), 'utf8').split('\n').filter(Boolean).map(JSON.parse);
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const allowed = new Set(['course.learning.appliedNextStep', 'course.governance.toolkitQuestion', 'jobAid.use.doNext']);
const revisions = [];
for (const course of partial.courses) {
  if (course.review.status !== 'accepted' || fullIds.has(course.courseId)) throw new Error('Partial review overlaps a full review or lacks acceptance.');
  const pack = inventory.surfaces.find(s => s.surfaceId === `course.${course.courseId}`)?.values.pack;
  if (!pack || hash(pack) !== course.sourceSha256) throw new Error(`Partial course source changed: ${course.courseId}`);
  if (course.changes.length !== 3 || new Set(course.changes.map(c => c.path.join('.'))).size !== 3) throw new Error('Unexpected partial scope.');
  for (const change of course.changes) {
    if (!allowed.has(change.path.join('.'))) throw new Error('Partial change exceeds the accepted instruction paths.');
    let value = pack;
    for (const key of change.path) value = value[key];
    if (value !== change.before) throw new Error(`Partial field changed: ${course.courseId}`);
  }
  const first = course.changes[0];
  if (!course.changes.every(c => c.before === first.before && c.after === first.after)) throw new Error('Common instruction changes diverged.');
  const row = courseReadingTarget(rows, `/courses/${course.courseId}`, 'course');
  // The source-faithful parent serializer deduplicates these identical instructions.
  if (!row || row.body.split(first.before).length !== 2) throw new Error(`Partial reading missing or ambiguous: ${course.courseId}`);
  revisions.push({ slug: row.slug, courseId: course.courseId, beforeSha256: hash([row.title, row.summary, row.body]),
    title: row.title, summary: row.summary, body: row.body.replace(first.before, () => first.after),
    acceptedCanonicalFieldCount: 3, scope: 'partial_instruction_fields_only',
    review: { status: 'accepted', date: course.review.date, method: course.review.method } });
}
writeFileSync(new URL('data/editorial/partial-course-resource-revisions.json', root), JSON.stringify({ schemaVersion: 1, revisions }, null, 2) + '\n');
console.log(JSON.stringify({ partiallyRevisedCourseParents: revisions.length, acceptedInstructionFields: revisions.length * 3, additionalWholeCourseAcceptances: 0 }));
