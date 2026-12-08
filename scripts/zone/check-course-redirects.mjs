#!/usr/bin/env node
// Zone retirement, phase 2 part B. Checks the course mapping written by scripts/zone/export-courses.mjs against the
// generated catalog (data/kb/resources.jsonl; run `npm run kb:build` first). No database or network is used.
//
//   node scripts/zone/check-course-redirects.mjs
//
// Every course in data/courses/index.json must be exactly one of: a redirect whose course and lesson resources are
// published here with the matching legacy address, a page here with its data file, or a Tribal referral. Exit 1 if not.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const catalog = path.join(root, "data/kb/resources.jsonl");
if (!existsSync(catalog)) { console.error("data/kb/resources.jsonl is missing; run `npm run kb:build` first."); process.exit(2); }
const read = file => JSON.parse(readFileSync(path.join(root, "data/courses", file), "utf8"));
const index = read("index.json"), redirects = read("redirects.json");
const bySlug = new Map();
for (const line of readFileSync(catalog, "utf8").split("\n")) if (line.trim()) { const r = JSON.parse(line); bySlug.set(r.slug, r); }

const problems = [];
const legacy = href => (href ?? "").replace(/^\/c\//, "/courses/");
for (const course of index) {
  const mapped = Object.hasOwn(redirects, course.id);
  if (course.status === "redirect") {
    if (!mapped) { problems.push(`${course.id}: marked as a redirect but missing from redirects.json`); continue; }
    const target = redirects[course.id], top = bySlug.get(target.slug);
    if (!top || top.status !== "published" || top.parent_slug || legacy(top.legacy_href) !== `/courses/${course.id}`) problems.push(`${course.id}: /r/${target.slug} is not the published course resource`);
    for (const lesson of course.lessons) {
      const slug = target.lessons[lesson], child = bySlug.get(slug);
      if (!child || child.status !== "published" || child.parent_slug !== target.slug || legacy(child.legacy_href) !== `/courses/${course.id}/${lesson}`) problems.push(`${course.id}/${lesson}: /r/${slug} is not the published lesson resource`);
    }
  } else if (mapped) problems.push(`${course.id}: ${course.status} but also in redirects.json`);
  if (course.status === "ported" && !existsSync(path.join(root, "data/courses", course.kind === "rise" ? "rise" : "packs", `${course.id}.json`))) problems.push(`${course.id}: page data missing`);
}
for (const id of Object.keys(redirects)) if (!index.some(course => course.id === id)) problems.push(`${id}: in redirects.json but not in index.json`);
if (problems.length) { console.error(`${problems.length} problems in the course mapping:\n${problems.slice(0, 30).join("\n")}`); process.exit(1); }
const count = status => index.filter(course => course.status === status).length;
console.log(`Course mapping is consistent: ${count("redirect")} courses (${index.filter(c => c.status === "redirect").reduce((n, c) => n + c.lessons.length, 0)} lessons) redirect to /r/, ${count("ported")} are pages here, ${count("tribal-referral")} open the Tribal referral page.`);
