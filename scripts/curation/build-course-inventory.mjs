/**
 * Build the structured course inventory the reading and block snapshots are made from.
 *
 *   git -C <one-dsd clone> archive main lib/content/courses | tar -x -C <scratch>
 *   node scripts/curation/build-course-inventory.mjs --export <scratch> --out <scratch>/inventory.json
 *
 * Reads a clean export of the original application's course packs (never its working tree), validates every
 * pack with that application's own contract and writes { surfaces: [{ surfaceId: "course.<id>", values: { pack } }] }.
 * Nothing is rewritten; the packs are copied as they are.
 */
import { createJiti } from 'jiti';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const args = process.argv.slice(2), value = name => { const at = args.indexOf(`--${name}`); if (at < 0) throw new Error(`Supply --${name}.`); return args[at + 1]; };
const root = value('export'), out = value('out');
const require = createRequire(import.meta.url);
const jiti = createJiti(import.meta.url, { alias: { 'server-only': fileURLToPath(new URL('./empty-module.mjs', import.meta.url)), zod: require.resolve('zod') } });
const { CoursePackSchema } = await jiti.import(`${root}/lib/content/courses/contract.ts`);
const { AUTHORED_COURSE_PACKS } = await jiti.import(`${root}/lib/content/courses/authored/index.ts`);
const recovered = JSON.parse(readFileSync(`${root}/lib/content/courses/recovered.json`, 'utf8'));
const packs = [...recovered, ...AUTHORED_COURSE_PACKS].map(pack => CoursePackSchema.parse(pack));
writeFileSync(out, JSON.stringify({ surfaces: packs.map(pack => ({ surfaceId: `course.${pack.course.id}`, values: { pack } })) }));
console.log(JSON.stringify({ packs: packs.length, lessons: packs.reduce((n, pack) => n + pack.course.lessons.length, 0) }));
