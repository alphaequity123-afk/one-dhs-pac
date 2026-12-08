#!/usr/bin/env node
// Zone retirement, phase 2 part B. Copies the media files listed in data/courses/media-manifest.json from the original
// One DSD app to the shared Google Cloud Storage media bucket with `gcloud storage cp`, each under its manifest key
// (zone/<original public path>). Nothing is copied unless --run is given; without it the commands are only printed.
//
//   node scripts/zone/upload-course-media.mjs --original <path to the original app> --bucket gs://<bucket>          print
//   node scripts/zone/upload-course-media.mjs --original <path to the original app> --bucket gs://<bucket> --run    copy
//   add --later to copy the self-directed course player folder as well (about 2.4 GB)
//
// Uses your own gcloud sign-in; it reads no keys from this repository. Files are grouped by folder, so one command copies
// one folder's files. --no-clobber leaves objects that are already in the bucket unchanged.
// After the copy, set NEXT_PUBLIC_COURSE_MEDIA_BASE=/media/zone when building both sites.
import { existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const arg = name => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
const original = arg("--original") && path.resolve(arg("--original"));
const bucket = arg("--bucket")?.replace(/\/+$/, "");
const run = process.argv.includes("--run");
if (!original || !existsSync(path.join(original, "public")) || !/^gs:\/\/[a-z0-9][a-z0-9._-]{1,220}$/.test(bucket ?? "")) {
  console.error("Usage: node scripts/zone/upload-course-media.mjs --original <path to the original One DSD app> --bucket gs://<bucket> [--later] [--run]");
  process.exit(2);
}
const manifest = JSON.parse(readFileSync(path.join(root, "data/courses/media-manifest.json"), "utf8"));
const groups = new Map();
for (const file of manifest.files) {
  const source = path.join(original, file.source);
  if (!existsSync(source)) { console.error(`Missing in the original app: ${file.source}`); process.exit(1); }
  const folder = path.posix.dirname(file.key);
  groups.set(folder, [...(groups.get(folder) ?? []), source]);
}
const commands = [...groups].flatMap(([folder, sources]) => {
  const batches = [];
  for (let i = 0; i < sources.length; i += 40) batches.push(["storage", "cp", "--no-clobber", ...sources.slice(i, i + 40), `${bucket}/${folder}/`]);
  return batches;
});
if (process.argv.includes("--later")) for (const item of manifest.later ?? []) {
  commands.push(["storage", "cp", "--recursive", "--no-clobber", path.join(original, item.source, "*"), `${bucket}/${item.key}`]);
}
const quote = value => /[\s"']/.test(value) ? `"${value.replace(/"/g, '\\"')}"` : value;
console.log(`${manifest.count} files, ${(manifest.bytes / 1e6).toFixed(1)} MB, in ${commands.length} commands${run ? "" : " (not run; add --run to copy)"}.`);
for (const command of commands) {
  console.log(["gcloud", ...command].map(quote).join(" "));
  if (!run) continue;
  const result = spawnSync("gcloud", command, { stdio: "inherit", shell: process.platform === "win32" });
  if (result.status !== 0) { console.error("gcloud stopped with an error; nothing after this command was copied."); process.exit(result.status ?? 1); }
}
