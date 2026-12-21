/**
 * Build the structured lesson snapshot the Rise-style course view is made from.
 *
 *   node scripts/curation/build-lesson-blocks.mjs --source <inventory.json> [--source <earlier inventory.json> ...]
 *
 * Each inventory comes from scripts/curation/build-course-inventory.mjs. A lesson is taken from the first
 * inventory whose pack produces exactly the reading text already committed in course-lesson-reading.json.gz,
 * so the blocks and the reading always come from the very same pack. A lesson no inventory reproduces is
 * listed under "unmatched" and keeps the reading view. The reading snapshots are never rewritten here.
 *
 * Writes data/kb/source/course-lesson-blocks.json.gz and data/kb/source/course-format-classification.json,
 * and refreshes the table in docs/RISE-COURSE-FORMAT.md. Wording is copied from the packs as written.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { lessonReading } from './course-reading.mjs';
import { lessonToRise } from '../../lib/rise/from-pack.ts';
import { courseFormat, interactiveCounts, INTERACTIVE_COUNT_KINDS } from '../../lib/rise/classify.ts';

const args = process.argv.slice(2);
const sources = args.flatMap((arg, i) => arg === '--source' ? [args[i + 1]] : []);
if (!sources.length) throw new Error('Supply --source with the structured course inventory.');
const labels = args.flatMap((arg, i) => arg === '--label' ? [args[i + 1]] : []);
const file = name => new URL(`../../data/kb/source/${name}`, import.meta.url);
const sha = text => createHash('sha256').update(text).digest('hex');
const reading = JSON.parse(gunzipSync(readFileSync(file('course-lesson-reading.json.gz'))).toString('utf8'));
const readingByHref = new Map(reading.entries.map(entry => [entry.href, entry]));
const overrides = existsSync(file('course-format-overrides.json')) ? JSON.parse(readFileSync(file('course-format-overrides.json'), 'utf8')) : {};
for (const [id, value] of Object.entries(overrides)) if (value !== 'reading' && value !== 'interactive') throw new Error(`Override for ${id} must be "reading" or "interactive".`);

const courses = new Map(), taken = new Set(), used = sources.map(() => 0);
sources.forEach((path, sourceIndex) => {
  for (const surface of JSON.parse(readFileSync(path, 'utf8')).surfaces) {
    if (!surface.surfaceId.startsWith('course.')) continue;
    const pack = surface.values.pack, course = pack.course;
    for (const lesson of course.lessons ?? []) {
      const href = `/courses/${course.id}/${lesson.id}`, entry = readingByHref.get(href);
      if (!entry || taken.has(href)) continue;
      const body = lessonReading(lesson, pack);
      if (body !== entry.body) continue;
      taken.add(href); used[sourceIndex]++;
      if (!courses.has(course.id)) courses.set(course.id, {
        courseId: course.id, href: `/courses/${course.id}`, title: course.title, description: course.subtitle, scope: course.scope,
        hero: { src: course.coverImage, alt: course.coverAlt }, sources: pack.sources, lessons: [],
      });
      const rise = lessonToRise(lesson);
      courses.get(course.id).lessons.push({
        id: lesson.id, number: lesson.number, legacyId: entry.legacyId, href, title: rise.title, summary: rise.summary, minutes: rise.minutes,
        sourceSha256: entry.sourceSha256, readingSha256: sha(body), source: sourceIndex, blocks: rise.blocks,
      });
    }
  }
});
const unmatched = reading.entries.filter(entry => !taken.has(entry.href)).map(entry => entry.href);
const list = [...courses.values()].sort((a, b) => a.courseId.localeCompare(b.courseId));
for (const course of list) course.lessons.sort((a, b) => (a.number ?? 0) - (b.number ?? 0));
const snapshot = {
  schemaVersion: 1,
  method: 'Course pack blocks copied through lib/rise/from-pack.ts; wording as written. A lesson is included only when its pack reproduces the committed reading text (readingSha256).',
  inventories: sources.map((_, i) => ({ label: labels[i] ?? `inventory ${i + 1}`, lessons: used[i] })),
  courses: list, unmatched,
};
const packed = gzipSync(Buffer.from(JSON.stringify(snapshot)), { level: 9 });
writeFileSync(file('course-lesson-blocks.json.gz'), packed);

// Interactive or reading, from the blocks themselves; an owner's recorded choice (course-format-overrides.json) comes first.
const classification = list.map(course => {
  const blocks = course.lessons.map(lesson => lesson.blocks);
  const counts = interactiveCounts(blocks.flat());
  const interactiveBlocks = Object.values(counts).reduce((a, b) => a + b, 0);
  return { courseId: course.courseId, title: course.title, lessons: course.lessons.length, counts, interactiveBlocks,
    interactivePerLesson: Math.round(100 * interactiveBlocks / course.lessons.length) / 100,
    format: courseFormat(blocks, overrides[course.courseId]), decidedBy: overrides[course.courseId] ? 'owner override' : 'content' };
});
writeFileSync(file('course-format-classification.json'), JSON.stringify({
  schemaVersion: 1,
  method: 'A course is "interactive" when any lesson has a block the learner operates (check, reflection, sorting, scenario, flashcards, accordion or tabs); otherwise "reading". data/kb/source/course-format-overrides.json is honoured first.',
  totals: { courses: classification.length, interactive: classification.filter(c => c.format === 'interactive').length, reading: classification.filter(c => c.format === 'reading').length },
  courses: classification,
}, null, 1) + '\n');

const doc = new URL('../../docs/RISE-COURSE-FORMAT.md', import.meta.url);
if (existsSync(doc)) {
  const head = `| Course id | Title | Lessons | ${INTERACTIVE_COUNT_KINDS.join(' | ')} | Format | Decided by |\n|---|---|---:|${INTERACTIVE_COUNT_KINDS.map(() => '---:').join('|')}|---|---|`;
  const rows = classification.map(c => `| ${c.courseId} | ${c.title.replace(/\|/g, '\\|')} | ${c.lessons} | ${INTERACTIVE_COUNT_KINDS.map(kind => c.counts[kind]).join(' | ')} | ${c.format} | ${c.decidedBy} |`);
  const text = readFileSync(doc, 'utf8'), open = '<!-- BEGIN:course-format-table -->', close = '<!-- END:course-format-table -->';
  if (text.includes(open) && text.includes(close)) writeFileSync(doc, text.slice(0, text.indexOf(open) + open.length) + '\n' + [head, ...rows].join('\n') + '\n' + text.slice(text.indexOf(close)));
}
console.log(JSON.stringify({ courses: list.length, lessons: taken.size, perInventory: used, unmatched: unmatched.length, gzipBytes: packed.length,
  interactive: classification.filter(c => c.format === 'interactive').length, reading: classification.filter(c => c.format === 'reading').length }));
