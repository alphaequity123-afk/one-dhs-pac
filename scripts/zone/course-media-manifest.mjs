#!/usr/bin/env node
// Zone retirement, phase 2 part B. Lists every media file the moved course pages use (covers, lesson pictures, audio,
// video, captions), where it is in the original One DSD app, and the key it gets in the shared media bucket.
// Course pages build media addresses with lib/media/course-media.ts; once the files are in the bucket under these keys,
// setting NEXT_PUBLIC_COURSE_MEDIA_BASE=/media/zone serves them through app/media/[...path]/route.ts.
//
//   node scripts/zone/course-media-manifest.mjs --original <path to the original app>   write the manifest
//   node scripts/zone/course-media-manifest.mjs --check                                  exit 1 if a page uses a file
//                                                                                        the manifest does not list
// Writes data/courses/media-manifest.json. The self-directed course player (public/learning/self-directed) stays in
// the original app for now; it is listed as a later step with its file count and size only.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const target = path.join(root, "data/courses/media-manifest.json");
const arg = name => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };

/** Every site path to a media file in the moved course data, without query strings. */
export function courseMediaPaths() {
  const found = new Set();
  const pattern = /(?<![\w.:/])\/(?:images|learning|learning-media|audio|videos)\/[^\s"'()<>?#]+\.(?:mp3|mp4|m4a|webm|vtt|webp|jpg|jpeg|png|svg|gif)/gi;
  const walk = value => {
    if (typeof value === "string") for (const match of value.matchAll(pattern)) found.add(decodeURIComponent(match[0]));
    else if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === "object") Object.values(value).forEach(walk);
  };
  for (const folder of ["packs", "rise"]) {
    const dir = path.join(root, "data/courses", folder);
    for (const file of readdirSync(dir).sort()) walk(JSON.parse(readFileSync(path.join(dir, file), "utf8")));
  }
  // Scenario lines in the newer course structure show the speaker's picture (components/courses/rise-course.tsx).
  for (let cast = 1; cast <= 8; cast++) found.add(`/images/cast/C${cast}.webp`);
  return [...found].sort();
}

function folderSize(dir) {
  let files = 0, bytes = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) { const inner = folderSize(full); files += inner.files; bytes += inner.bytes; }
    else { files++; bytes += statSync(full).size; }
  }
  return { files, bytes };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes("--check")) {
    const manifest = JSON.parse(readFileSync(target, "utf8"));
    const listed = new Set(manifest.files.map(file => file.path));
    const missing = courseMediaPaths().filter(p => !listed.has(p));
    if (missing.length) { console.error(`${missing.length} media files used by course pages are not in data/courses/media-manifest.json, for example ${missing.slice(0, 3).join(", ")}. Rerun with --original.`); process.exit(1); }
    console.log(`data/courses/media-manifest.json lists all ${listed.size} media files the course pages use.`);
  } else {
    const original = arg("--original") && path.resolve(arg("--original"));
    if (!original || !existsSync(path.join(original, "public"))) { console.error("Usage: node scripts/zone/course-media-manifest.mjs --original <path to the original One DSD app> | --check"); process.exit(2); }
    const missing = [];
    const files = courseMediaPaths().flatMap(p => {
      const source = path.join(original, "public", p);
      if (!existsSync(source)) { missing.push(p); return []; }
      return [{ path: p, source: `public${p}`, key: `zone${p}`, bytes: statSync(source).size }];
    });
    const player = path.join(original, "public/learning/self-directed");
    const later = existsSync(player) ? [{ source: "public/learning/self-directed/", key: "zone/learning/self-directed/", ...folderSize(player),
      note: "The self-directed course player stays in the original app for now; links to it fall through there. Upload it as one folder when it moves." }] : [];
    const bytes = files.reduce((sum, file) => sum + file.bytes, 0);
    writeFileSync(target, JSON.stringify({ keyPrefix: "zone", count: files.length, bytes, missing, files, later }, null, 1) + "\n");
    console.log(`Wrote ${files.length} media files (${(bytes / 1e6).toFixed(1)} MB) to data/courses/media-manifest.json${missing.length ? `; ${missing.length} not found in the original` : ""}.`);
  }
}
