/**
 * Courses the original application publishes that the export this catalog was built from does not hold
 * (one-codebase plan, step 4): written later, or rebuilt later (Equity vs. equality). Wording as written.
 *
 *   git -C <one-dsd clone> archive main lib/content/courses | tar -x -C <scratch>
 *   node scripts/curation/build-course-inventory.mjs --export <scratch> --out <scratch>/inventory.json
 *   node scripts/curation/build-added-courses.mjs --export <scratch> --inventory <scratch>/inventory.json --ref <commit>
 *
 * Two kinds of source:
 * - a course pack (lib/content/courses/authored there): its lessons go through lib/rise/from-pack.ts and its reading
 *   through course-reading.mjs, exactly as the exported courses do;
 * - a Rise course (lib/content/courses/rise there): its blocks are already Rise blocks; the few kinds this catalog's
 *   renderer does not draw are written as authored text with the same words (riseBlockToCatalog), and each lesson's
 *   reading is made from those very blocks. A lesson's discussion video keeps its address, captions and transcript.
 *
 * Writes data/kb/source/added-pack-courses.json.gz. scripts/kb/build-import.ts adds the courses to the catalog
 * (replacing a course the export holds, when its id is listed in REPLACES) and scripts/kb/build-rise.ts prepares
 * their lesson views.
 */
import { createJiti } from 'jiti';
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { joinReading, lessonReading } from './course-reading.mjs';
import { lessonToRise } from '../../lib/rise/from-pack.ts';
import { blockStrings, mapBlockStrings } from '../../lib/rise/text.ts';
import { courseFormat } from '../../lib/rise/classify.ts';

const args = process.argv.slice(2), value = name => { const at = args.indexOf(`--${name}`); if (at < 0) throw new Error(`Supply --${name}.`); return args[at + 1]; };
const root = value('export'), inventory = JSON.parse(readFileSync(value('inventory'), 'utf8')), ref = value('ref');

/** Course packs written after the export. */
export const PACK_COURSES = [
  'cn-building-a-navigator-role', 'cn-culture-in-informed-choice', 'cn-navigating-disability-services-with-a-family', 'cn-navigators-and-system-change',
  'cn-sustaining-the-navigator', 'cn-what-a-navigator-does', 'cn-working-alongside-a-navigator',
  'cw-everyday-norms', 'cw-learning-organization', 'cw-pace-pressure-decisions', 'cw-sustainable-pace', 'cw-trauma-informed-teams', 'cw-workload-burnout',
  'cpn-01-understanding-organizational-culture', 'cpn-02-how-culture-shapes-systems', 'cpn-03-okun-framework-reflective-tool',
  'cpn-04-accessibility-disability-justice-culture', 'cpn-05-building-cultures-of-belonging', 'cpn-06-awareness-to-action',
  'gc-accessibility-barrier-remediation', 'gc-accessibility-program-governance', 'gc-affirmative-action-workforce-goals', 'gc-civil-rights-federally-funded-programs',
  'gc-classification-pay-equity', 'gc-disability-employment-goals', 'gc-guardianship-supported-decisions', 'gc-integration-mandate-practice',
  'gc-mhra-public-services', 'gc-role-design-qualifications', 'gc-workforce-change-equity', 'gc-workforce-data-life-cycle',
];
/** Rise courses (file name there, course id). */
export const RISE_COURSES = [
  ...['01-authoritarian', '02-laissez-faire', '03-directive', '04-transactional', '05-procedural', '06-charismatic', '07-participative', '08-transformational',
    '09-adaptive-situational', '10-empowering', '11-shared', '12-servant', '13-coaching', '14-ethical', '15-transformative', '16-inclusive'].map(id => `ls-${id}`),
  'bf-01-most-things-can-be-worked-out', 'bf-02-the-first-conversation', 'bf-03-say-what-happened', 'bf-04-name-the-conflict-not-the-person',
  'bf-05-conflict-across-difference', 'bf-06-asking-for-help', 'bf-07-when-to-stop-and-route-it', 'wsc-01-what-this-framework-is', 'equity-vs-equality',
];
/** Courses the export holds in an earlier version; the import replaces them. */
export const REPLACES = ['dc-s3-equity-vs-equality'];

const sha = text => createHash('sha256').update(text).digest('hex');
const p = text => `<p>${text}</p>`;

/** One Rise block of the original as blocks this catalog's renderer draws, with the same words. */
export function riseBlockToCatalog(b) {
  switch (b.kind) {
    case 'text': return [{ kind: 'html', ...(b.heading ? { heading: b.heading } : {}), html: b.paragraphs.map(p).join('') }];
    case 'twoColumn': return [{ kind: 'html', html: b.columns.map(c => `<h4>${c.heading}</h4>${p(c.text)}`).join('') }];
    case 'note': return [{ kind: 'html', html: p(`<strong>${b.lead}</strong> ${b.text}`) }];
    case 'process': return [{ kind: 'html', heading: b.title, html: (b.intro ? p(b.intro) : '') + `<ol>${b.steps.map(s => `<li><strong>${s.title}</strong> ${s.body}</li>`).join('')}</ol>` }];
    case 'accordion': case 'tabs': case 'flashcards': {
      const { intro, ...rest } = b;
      return intro ? [{ kind: 'html', heading: b.heading, html: p(intro) }, { ...rest, heading: '' }] : [rest];
    }
    case 'scenario': {
      const lines = (b.lines ?? []).map(line => `${line.role}: ${line.text}`);
      return [
        ...(b.image ? [{ kind: 'image', image: { src: b.image.src, alt: b.image.alt } }] : []),
        { kind: 'scenario', title: b.title, setup: [b.setup, ...lines].join('\n\n'), question: b.question, options: b.options.map(o => ({ text: o.text, feedback: o.feedback, ...(o.best ? { best: true } : {}) })) },
      ];
    }
    case 'useAtWork': return [{ kind: 'html', heading: 'Use it at work', html: p(b.text) + p(`<a href="${b.href}">${b.step ? `${b.tool}: ${b.step}` : b.tool}</a>`)
      + (b.also ?? []).map(link => p(`<a href="${link.href}">${link.label}</a>`)).join('') }];
    case 'check': return [{ kind: 'check', heading: 'Check your understanding', question: b.question, options: b.options, right: b.right, wrong: b.wrong }];
    case 'image': return [{ kind: 'image', image: b.image, ...(b.caption ? { caption: b.caption } : {}) }];
    case 'statement': case 'numbered': case 'quote': case 'sorting': case 'continue': return [b];
    default: throw new Error(`Unmapped Rise block: ${b.kind}`);
  }
}

/** A lesson's reading, made from the blocks it is shown with (the order the page shows them). */
const riseReading = (blocks, sources) => joinReading([blocks.flatMap(blockStrings), 'Sources', sources.map(s => joinReading([s.title, s.note, s.href ? `(${s.href})` : '']))]);

/** A course pack's own course page reading (as scripts/curation/build-parent-reading.mjs selects it). */
function packCourseReading(pack) {
  const c = pack.course, out = [], seen = new Set();
  const add = v => { if (typeof v !== 'string' || !v.trim()) return; const key = v.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); if (seen.has(key)) return; seen.add(key); out.push(v.trim()); };
  const section = (heading, values) => { const usable = values.filter(v => typeof v === 'string' && v.trim()); if (usable.length) { add(heading); usable.forEach(add); } };
  add(c.subtitle);
  section('About this course', [c.scope]);
  section('Recorded introduction', [c.introTranscript]);
  section('Learning objectives', c.learning?.objectives ?? []);
  section('Practice and reflection', c.learning?.evidence ?? []);
  section('Applying the learning', [c.learning?.appliedNextStep]);
  section('Lesson sequence', (c.lessons ?? []).flatMap(l => [l.title, l.summary]));
  section('Sources', (pack.sources ?? []).map(s => [s.title, s.note, s.href ? `(${s.href})` : ''].filter(Boolean).join('\n')));
  return out.join('\n\n');
}

const require = createRequire(import.meta.url);
const jiti = createJiti(import.meta.url, { alias: { '@': root, 'server-only': fileURLToPath(new URL('./empty-module.mjs', import.meta.url)), zod: require.resolve('zod') } });
/** The page applies the reviewed source-link repairs (lib/kb/external-link-repairs.ts) to what it shows; they are
 * applied here first, so the lesson's reading, its blocks and the page all say the same. */
const { repairSourceLinks, repairedSourceUrl } = await jiti.import(fileURLToPath(new URL('../../lib/kb/external-link-repairs.ts', import.meta.url)));
const repairedSources = sources => sources.map(s => ({ ...s, href: s.href ? repairedSourceUrl(s.href) ?? '' : s.href }));
const repairedBlocks = blocks => blocks.map(block => mapBlockStrings(block, repairSourceLinks));
const packs = new Map(inventory.surfaces.map(surface => [surface.values.pack.course.id, surface.values.pack]));
const courses = [];
for (const id of PACK_COURSES) {
  const pack = packs.get(id);
  if (!pack) throw new Error(`No course pack for ${id}`);
  const c = pack.course;
  const lessons = c.lessons.map(lesson => { const rise = lessonToRise(lesson); const body = repairSourceLinks(lessonReading(lesson, pack));
    return { id: lesson.id, title: rise.title, summary: rise.summary, minutes: rise.minutes, body, readingSha256: sha(body), blocks: repairedBlocks(rise.blocks) }; });
  courses.push({ courseId: c.id, source: 'pack', title: c.title, eyebrow: c.seriesLabel ?? '', summary: c.subtitle, body: packCourseReading(pack), scope: c.scope,
    hero: { src: c.coverImage, alt: c.coverAlt }, sources: repairedSources(pack.sources ?? []), format: courseFormat(lessons.map(l => l.blocks)), lessons });
}
const { riseVideos } = await jiti.import(`${root}/lib/content/courses/rise/videos.ts`);
const videos = {};
for (const file of RISE_COURSES) {
  const module = await jiti.import(`${root}/lib/content/courses/rise/${file}.ts`);
  const c = Object.values(module).find(v => v && typeof v === 'object' && Array.isArray(v.sections));
  if (!c) throw new Error(`No Rise course in ${file}`);
  const sources = repairedSources(c.sources ?? []);
  const lessons = c.sections.flatMap(section => section.lessons.map(lesson => {
    const blocks = repairedBlocks(lesson.blocks.flatMap(riseBlockToCatalog));
    const body = riseReading(blocks, sources);
    const video = lesson.video ?? riseVideos[lesson.id];
    if (video) videos[`${c.id}/${lesson.id}`] = { src: video.src, captions: video.captions, poster: video.poster, seconds: video.seconds, transcript: video.transcript };
    return { id: lesson.id, title: lesson.title, summary: '', minutes: lesson.minutes, section: section.title, body, readingSha256: sha(body), blocks };
  }));
  const body = joinReading([c.summary, c.description, 'What you will be able to do', c.outcomes, 'Lessons', lessons.map(l => l.title), 'Sources', sources.map(s => joinReading([s.title, s.note, s.href ? `(${s.href})` : '']))]);
  courses.push({ courseId: c.id, source: 'rise', title: c.title, eyebrow: c.eyebrow ?? '', summary: c.summary, body, scope: c.description.join(' '),
    hero: c.cover, sources, format: courseFormat(lessons.map(l => l.blocks)), lessons });
}
const snapshot = { schemaVersion: 1, source: `one-dsd-people-access-culture main at ${ref}`, replaces: REPLACES,
  method: 'Wording as written. Course packs through lib/rise/from-pack.ts; Rise courses block by block (riseBlockToCatalog).', courses, videos };
const packed = gzipSync(Buffer.from(JSON.stringify(snapshot)), { level: 9 });
writeFileSync(new URL('../../data/kb/source/added-pack-courses.json.gz', import.meta.url), packed);
console.log(JSON.stringify({ courses: courses.length, lessons: courses.reduce((n, c) => n + c.lessons.length, 0), videos: Object.keys(videos).length, gzipBytes: packed.length }));
