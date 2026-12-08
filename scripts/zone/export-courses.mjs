#!/usr/bin/env node
// Zone retirement, phase 2 part B. Reads the original One DSD app's courses (as the original serves them from its code,
// without database publications) and decides, for each course, whether its full content is already a published
// resource here (/r/<slug>, found in the generated catalog data/kb/resources.jsonl by its legacy address) or needs a
// page of its own.
//
//   node scripts/zone/export-courses.mjs --original <path to the original app> [--sanitize-html <folder>]
//
// Writes:
//   data/courses/redirects.json   course id -> { slug, lessons: { lessonId: lessonSlug } } for courses whose every
//                                 lesson is on /r/ (at least 90 percent of each lesson's distinct words appear in the
//                                 published lesson resource or resources with the same legacy address)
//   data/courses/packs/<id>.json  the other courses, ready to render (lesson markup sanitized, links updated, image
//                                 replacements and withheld photos applied, objectives computed)
//   data/courses/rise/<id>.json   courses built in the newer lesson structure (always rendered here)
//   data/courses/index.json       every course id the original app answers and what this app does with it
//
// Run `npm run kb:build` first. Uses no database, network or paid service. Loading the original's TypeScript needs
// jiti (installed with the build tools). After writing, check with: node scripts/zone/course-redirect-map.mjs --check
import { createJiti } from "jiti";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const arg = name => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
const original = arg("--original") && path.resolve(arg("--original"));
if (!original || !existsSync(path.join(original, "lib/content/courses/recovered.json"))) {
  console.error("Usage: node scripts/zone/export-courses.mjs --original <path to the original One DSD app>");
  process.exit(2);
}
const catalogPath = path.join(root, "data/kb/resources.jsonl");
if (!existsSync(catalogPath)) { console.error("data/kb/resources.jsonl is missing; run `npm run kb:build` first."); process.exit(2); }

const out = path.join(root, "data/courses");
const stub = path.join(out, ".server-only-stub.cjs");
mkdirSync(out, { recursive: true });
writeFileSync(stub, "module.exports = {};\n");
const nm = path.join(root, "node_modules");
// The original renders lesson markup through sanitize-html, which this app does not install. Point --sanitize-html at
// a folder that has it (for example: npm install --prefix <folder> sanitize-html@2.18.1).
const sanitizer = arg("--sanitize-html") ? path.resolve(arg("--sanitize-html"), "node_modules/sanitize-html") : path.join(original, "node_modules/sanitize-html");
if (!existsSync(sanitizer)) { console.error("sanitize-html was not found; pass --sanitize-html <folder with node_modules/sanitize-html>."); process.exit(2); }
const jiti = createJiti(import.meta.url, {
  alias: { "@/": original.replace(/\\/g, "/") + "/", "server-only": stub, zod: path.join(nm, "zod"), "sanitize-html": sanitizer },
  interopDefault: true, fsCache: false,
});
const courses = p => path.join(original, "lib/content/courses", p);
try {
  const { AUTHORED_COURSE_PACKS } = await jiti.import(courses("authored/index.ts"));
  const recovered = await jiti.import(courses("recovered.json"), { default: true });
  const { withHistoricalCourseEditorial, historicalIntroductionLink } = await jiti.import(courses("historical-course-editorial.ts"));
  const { withCourseCover } = await jiti.import(courses("cover-overrides.ts"));
  const { coursePackWithoutWikipedia } = await jiti.import(courses("source-cleanup.ts"));
  // published.ts itself loads the original's database layer, so its render helpers are repeated below (same rules).
  const { externalSourceHref } = await jiti.import(path.join(original, "lib/content/external-readings.ts"));
  const sanitizeHtml = await jiti.import(sanitizer, { default: true });
  const { retiredFeatureDestination } = await jiti.import(path.join(original, "lib/program/retired-features.ts"));
  const helpers = renderHelpers({ externalSourceHref, sanitizeHtml, retiredFeatureDestination });
  const { courseLink, courseText, sanitizedLesson, lessonObjectives, courseSummary } = helpers;
  const { lessonImageOverrides } = await jiti.import(courses("lesson-image-overrides.ts"));
  const { duplicateLessonImageKeys } = await jiti.import(courses("lesson-image-repeat-suppression.ts"));
  const { isRetiredCulturalWorkshop, REFERRAL_ONLY_COURSE_IDS } = await jiti.import(path.join(original, "lib/program/retired-features.ts"));
  const { riseCourse } = await jiti.import(courses("rise/index.ts"));
  const { riseCourses } = await jiti.import(courses("rise/courses.ts"));
  const podcasts = JSON.parse(readFileSync(courses("completed-podcasts.json"), "utf8"));
  writeAll({ AUTHORED_COURSE_PACKS, recovered, withHistoricalCourseEditorial, historicalIntroductionLink, withCourseCover, coursePackWithoutWikipedia,
    courseLink, courseText, sanitizedLesson, lessonObjectives, courseSummary, lessonImageOverrides, duplicateLessonImageKeys, isRetiredCulturalWorkshop,
    REFERRAL_ONLY_COURSE_IDS, riseCourse, riseCourses, podcasts });
} finally {
  rmSync(stub, { force: true });
}

/**
 * The original's lib/content/courses/published.ts render helpers, repeated without its database imports. One change:
 * outside sources open at the publisher (with the original's reviewed replacements), not in the original app's own
 * reading viewer (/source-reading/...), which is not moved.
 */
function renderHelpers({ externalSourceHref, sanitizeHtml, retiredFeatureDestination }) {
  const courseText = value => typeof value === "string" ? sanitizeHtml(value, { allowedTags: [], allowedAttributes: {} })
    : Array.isArray(value) ? value.map(courseText).join(" ")
    : value && typeof value === "object" ? Object.entries(value).filter(([key]) => !["href", "src", "id", "type", "coverImage", "introAudio"].includes(key)).map(([, child]) => courseText(child)).join(" ")
    : "";
  function courseLink(href) {
    if (/^https?:\/\//.test(href)) { const source = externalSourceHref(href); if (!source) return undefined; href = source; }
    const retiredDestination = retiredFeatureDestination(href);
    if (retiredDestination) return retiredDestination;
    if (href === "#" || !href) return undefined;
    const retired = { "/blueprint": "/about", "/communities": "/minnesota-communities", "/communities/from-the-list": "/minnesota-communities", "/professional-support": "/support", "https://one-dhs-equity-resource.vercel.app/equal-opportunity-access": "/courses/equal-opportunity-in-employment" };
    const repaired = { "https://www.ada.gov/topics/title-i/": "https://www.eeoc.gov/disability-discrimination-and-employment-decisions", "https://philanos.org/resources/Documents/Conference%202020/Pre-Read%20PDFs/Continuum_AntiRacist.pdf": "https://www.cacgrants.org/assets/ce/Documents/continuum.pdf" };
    const base = href.split(/[?#]/)[0];
    const replacement = retired[base] ?? repaired[base];
    if (replacement) return replacement + href.slice(base.length);
    if (href.startsWith("/c/")) return href.replace(/^\/c\//, "/courses/");
    if (href.startsWith("/ci/")) return href.replace(/^\/ci\//, "/courses/cultural-intelligence-");
    if (/^(?:\/(?!\/)|#[a-zA-Z0-9_-]|https:\/\/)/.test(href) && ![...href].some(ch => ch.charCodeAt(0) <= 32 || ch === String.fromCharCode(92))) return href;
    return undefined;
  }
  const safeCourseMarkup = value => sanitizeHtml(value, { allowedTags: ["p", "br", "strong", "em", "b", "i", "ul", "ol", "li", "blockquote", "h2", "h3", "h4", "a", "code", "sup", "sub"], allowedAttributes: { a: ["href", "title"] }, allowedSchemes: ["https"], allowProtocolRelative: false,
    transformTags: { a: (_tag, attributes) => ({ tagName: "a", attribs: courseLink(attributes.href ?? "") ? { href: courseLink(attributes.href) } : {} }) } });
  const visit = value => typeof value === "string" ? safeCourseMarkup(value) : Array.isArray(value) ? value.map(visit) : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([key, child]) => [key, visit(child)])) : value;
  function lessonObjectives(lesson) {
    if (lesson.learning?.objectives) return lesson.learning.objectives;
    const first = lesson.learning?.objective ?? `Apply ${lesson.title} to a decision in your work.`;
    const scenario = lesson.scenario, practical = lesson.blocks.find(block => block.type === "artifact"), takeaways = lesson.learning?.takeaways ?? [];
    return [first,
      scenario ? `Compare the responses to this question and explain your choice: ${courseText(scenario.prompt)}` : `Explain the practical significance of this lesson's central point: ${courseText(takeaways[0] ?? lesson.summary)}`,
      practical ? `Draft ${courseText(practical.title).replace(/^A /, "a ")} for your work, including ${practical.fields.slice(0, 3).map(field => courseText(field.label).toLowerCase()).join(", ")}.` : `Document a next step for ${courseText(lesson.title)}: ${courseText(lesson.learning?.appliedNextStep ?? lesson.transfer?.prompt ?? lesson.summary)}`,
    ];
  }
  return { courseText, courseLink, sanitizedLesson: visit, lessonObjectives, courseSummary: pack => courseText(pack.course.subtitle || pack.course.introTranscript || pack.course.title) };
}

function writeAll(o) {
  const link = href => o.courseLink(href ?? "");
  const deep = (value, fn) => typeof value === "string" ? fn(value) : Array.isArray(value) ? value.map(v => deep(v, fn)) : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, deep(v, fn)])) : value;

  const words = s => new Set(s.toLowerCase().match(/[a-z0-9']+/g) ?? []);
  const plain = v => typeof v === "string" ? v.replace(/<[^>]+>/g, " ") : Array.isArray(v) ? v.map(plain).join(" ") : v && typeof v === "object" ? Object.entries(v).filter(([k]) => !["src", "href", "id", "type", "audio", "poster", "captions"].includes(k)).map(([, x]) => plain(x)).join(" ") : "";
  const byHref = new Map();
  for (const line of readFileSync(catalogPath, "utf8").split("\n")) {
    if (!line.trim()) continue;
    const r = JSON.parse(line);
    if (r.status !== "published" || !/^\/(courses|c)\//.test(r.legacy_href ?? "")) continue;
    const key = r.legacy_href.replace(/^\/c\//, "/courses/");
    (byHref.get(key) ?? byHref.set(key, []).get(key)).push(r);
  }
  /** The published resource and lesson resources that carry this course in full, or undefined. */
  function covered(id, lessons) {
    const top = (byHref.get(`/courses/${id}`) ?? []).filter(r => !r.parent_slug);
    if (top.length !== 1) return undefined;
    const map = {};
    for (const lesson of lessons) {
      const parts = (byHref.get(`/courses/${id}/${lesson.id}`) ?? []).filter(r => r.parent_slug === top[0].slug).sort((a, b) => a.position - b.position);
      if (!parts.length) return undefined;
      const have = words(parts.map(r => `${r.title} ${r.summary} ${r.body}`).join(" "));
      const need = [...words(plain(lesson))];
      if (need.length && need.filter(w => have.has(w)).length / need.length < 0.9) return undefined;
      map[lesson.id] = parts[0].slug;
    }
    return { slug: top[0].slug, lessons: map };
  }
  // Labelled "From the Disability Services Division" on One DHS: courses whose title, series or summary names the
  // division, courses written by One DSD alone (not jointly with One DHS), and newer-structure courses that speak
  // about One DSD.
  const dsdText = /\bDSD\b|Disability Services Division/;
  const dsdAuthor = /^One DSD\b/;
  // Owner wording rules (2026-12-07): the site is never called a "program". Course topics about public programs keep
  // their wording; only sentences that name this site are changed here, for display.
  const REWORDING = [
    ["The program does not turn a reflection map or learning concept into a character score or gate to participation.", "This course does not turn a reflection map or learning concept into a character score or a gate to participation."],
    ["The program's description of the style, its effects and practical guardrails, on which this course is built.", "This site's description of the style, its effects and practical guardrails, on which this course is built."],
    ["Bring one current piece of work into the application workspace.", "Choose one current piece of work."],
    ["The One DSD consultant leads the program and offers guidance, knowledge and feedback.", "The One DSD consultant offers guidance, knowledge and feedback."],
  ];
  // In these courses "this program" always means the site (for example "This program does not score employees").
  const reword = text => REWORDING.reduce((value, [from, to]) => value.replaceAll(from, to), text)
    .replace(/\bThis program\b/g, "This course").replace(/\bthis program\b/g, "this course");
  const riseIds = new Set(o.riseCourses.map(c => c.id));
  const index = [], redirects = {};
  rmSync(path.join(out, "packs"), { recursive: true, force: true });
  rmSync(path.join(out, "rise"), { recursive: true, force: true });
  mkdirSync(path.join(out, "packs"));
  mkdirSync(path.join(out, "rise"));

  for (const raw of [...o.recovered, ...o.AUTHORED_COURSE_PACKS]) {
    const id = raw.course.id;
    if (riseIds.has(id)) continue; // the newer structure answers at the same address
    const lessons = raw.course.lessons.map(l => ({ id: l.id, title: l.title }));
    if (o.REFERRAL_ONLY_COURSE_IDS.has(id)) { index.push({ id, kind: "pack", status: "tribal-referral", lessons }); continue; }
    if (o.isRetiredCulturalWorkshop(raw.course)) { index.push({ id, kind: "pack", status: "retired-workshop", lessons }); continue; }
    const pack = o.withCourseCover(o.coursePackWithoutWikipedia(o.withHistoricalCourseEditorial(raw)));
    const found = covered(id, pack.course.lessons);
    if (found) { redirects[id] = found; index.push({ id, kind: "pack", status: "redirect", lessons }); continue; }
    const podcast = o.podcasts[id];
    const c = pack.course;
    const podcastStyle = !!podcast || /^(ei-|cv-|cw-)/.test(id);
    const course = {
      id, title: c.title, seriesLabel: c.seriesLabel, summary: o.courseSummary(pack), duration: c.duration,
      cover: { src: c.coverImage, alt: c.coverAlt },
      intro: podcast ? { audio: podcast.src, transcript: podcast.transcript, seconds: podcast.seconds, podcast: true }
        : c.introAudio || c.introTranscript ? { audio: c.introAudio || undefined, transcript: c.introTranscript || undefined, podcast: podcastStyle } : undefined,
      introduction: o.historicalIntroductionLink(id) ?? undefined,
      learning: c.learning,
      scope: /^sm-/.test(id) ? c.scope : undefined,
      fromDsd: dsdText.test([c.title, c.seriesLabel, c.subtitle].join(" ")) || dsdAuthor.test(c.author) || undefined,
      lessons: c.lessons.map(lesson => {
        const safe = o.sanitizedLesson(lesson);
        const blocks = safe.blocks.map((block, i) => {
          if (block.type !== "image") return block;
          const replacement = o.lessonImageOverrides[block.src];
          const next = replacement ? { ...block, src: replacement.src, alt: replacement.alt, caption: replacement.caption ?? block.caption } : block;
          return o.duplicateLessonImageKeys.has(`${id}|${lesson.id}|${i}`) ? { ...next, withheld: true } : next;
        });
        return { ...safe, blocks, summary: safe.summary, objectives: o.lessonObjectives(lesson) };
      }),
      jobAid: pack.jobAid,
      sources: pack.sources.map(s => ({ title: s.title, note: s.note, href: link(s.href) })),
    };
    writeFileSync(path.join(out, "packs", `${id}.json`), JSON.stringify(deep(course, reword), null, 1) + "\n");
    index.push({ id, kind: "pack", status: "ported", lessons });
  }
  for (const listed of o.riseCourses) {
    const course = o.riseCourse(listed.id);
    const lessons = course.sections.flatMap(s => s.lessons).map(l => ({ id: l.id, title: l.title }));
    const fromDsd = dsdText.test([course.title, course.eyebrow, course.summary].join(" ")) || /\bOne DSD\b/.test(JSON.stringify(course)) || undefined;
    writeFileSync(path.join(out, "rise", `${course.id}.json`), JSON.stringify(deep({ ...course, intents: undefined, fromDsd }, reword), null, 1) + "\n");
    index.push({ id: course.id, kind: "rise", status: "ported", lessons });
  }
  index.sort((a, b) => a.id.localeCompare(b.id));
  writeFileSync(path.join(out, "redirects.json"), JSON.stringify(Object.fromEntries(Object.entries(redirects).sort(([a], [b]) => a.localeCompare(b))), null, 1) + "\n");
  writeFileSync(path.join(out, "index.json"), JSON.stringify(index.map(({ id, kind, status, lessons }) => ({ id, kind, status, lessons: lessons.map(l => l.id) })), null, 0).replace(/\},\{/g, "},\n{") + "\n");
  const count = s => index.filter(c => c.status === s).length;
  console.log(`${index.length} courses: ${count("redirect")} redirect to /r/, ${count("ported")} ported (${index.filter(c => c.kind === "rise").length} in the newer structure), ${count("tribal-referral")} Tribal referral, ${count("retired-workshop")} retired workshop.`);
}
