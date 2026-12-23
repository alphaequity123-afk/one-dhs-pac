/**
 * Writes data/slide-courses.json: the slide courses both applications offer, in the order they are listed at
 * /learn/slides, with what the list and the search say about each. Run it after a course file in docs/slide-courses/
 * is added or changed. tests/slide-courses.test.ts stops when the list and the files differ.
 *
 * Usage: node scripts/slides/list.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
/** The courses, in the order they are listed. */
export const ORDER = JSON.parse(readFileSync(join(root, "docs/slide-courses/order.json"), "utf8"));

export function listing(base = root) {
  return ORDER.map(slug => {
    const { course } = JSON.parse(readFileSync(join(base, `docs/slide-courses/${slug}.slides.json`), "utf8"));
    if (course.slug !== slug) throw new Error(`${slug}.slides.json holds the course "${course.slug}".`);
    const slides = course.sections.flatMap(section => section.slides);
    return { slug, title: course.title, summary: course.summary, lessons: course.sections.length, slides: slides.length, ...(course.minutes ? { minutes: course.minutes } : {}) };
  });
}
/** Every file in public/ the courses name. One DHS leaves out some of One DSD's folders, and keeps these. */
export const media = (base = root) => [...new Set(ORDER.flatMap(slug => JSON.parse(readFileSync(join(base, `docs/slide-courses/${slug}.slides.json`), "utf8")).course.media.flatMap(item => (item.src ? [item.src.slice(1)] : []))))].sort();

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const courses = listing();
  writeFileSync(join(root, "data/slide-courses.json"), `${JSON.stringify({ courses, media: media() }, null, 1)}\n`);
  for (const course of courses) console.log(`${course.title}: ${course.lessons} lessons, ${course.slides} slides`);
}
