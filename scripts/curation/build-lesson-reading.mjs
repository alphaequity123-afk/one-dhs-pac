import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { lessonReading } from './course-reading.mjs';
const args = process.argv.slice(2), at = args.indexOf('--source');
if (at < 0) throw new Error('Supply --source with the structured course inventory.');
const surfaces = JSON.parse(readFileSync(args[at + 1], 'utf8')).surfaces;
const exported = gunzipSync(readFileSync(new URL('../../data/kb/source/one-dsd-export.jsonl.gz', import.meta.url))).toString('utf8').split('\n').filter(Boolean).map(line => JSON.parse(line));
const byHref = new Map(exported.filter(doc => doc.type === 'course_lesson').map(doc => [doc.href, doc]));
const entries = [], unmatched = [];
for (const surface of surfaces) {
  if (!surface.surfaceId.startsWith('course.')) continue;
  const pack = surface.values.pack;
  for (const lesson of pack.course.lessons ?? []) {
    const href = `/courses/${pack.course.id}/${lesson.id}`, doc = byHref.get(href);
    if (!doc) { unmatched.push(href); continue; }
    entries.push({ legacyId: doc.id, href, sourceSha256: createHash('sha256').update(doc.text ?? '').digest('hex'), body: lessonReading(lesson, pack) });
  }
}
const snapshot = { schemaVersion: 1, method: 'Source-field selection and activity labels only; no prose or assessment-answer rewrite.', entries, unmatched };
writeFileSync(new URL('../../data/kb/source/course-lesson-reading.json.gz', import.meta.url), gzipSync(Buffer.from(JSON.stringify(snapshot)), { level: 9 }));
console.log(JSON.stringify({ structuredLessons: entries.length, unmatched: unmatched.length }));
