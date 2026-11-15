/**
 * Mark a course's media ready once the finished files exist.
 *   node scripts/media/mark-ready.ts <course-slug> --from <folder holding v1, v2 ...> [--base <url base>] [--check]
 * Each part folder (v1 for part 1, and so on) must hold video.mp4, audio.mp3, captions.vtt, transcript.txt, poster.png
 * and chapters.json ([{"title","start"}]). The chapters are copied into data/media/<course>.json and the part is marked
 * ready. Nothing is copied into the repository: the files are served from where --base points (default /media/<course>).
 * A part with a missing file stays not ready. --check reports without writing.
 */
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ChapterSchema, MediaManifestSchema } from "../../lib/media/manifest.ts";

const FILES = ["video.mp4", "audio.mp3", "captions.vtt", "transcript.txt", "poster.png", "chapters.json"] as const;
const args = process.argv.slice(2);
const course = args[0]?.startsWith("--") ? undefined : args[0];
const option = (name: string) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const from = option("from");
if (!course || !from) throw new Error("Usage: node scripts/media/mark-ready.ts <course-slug> --from <folder> [--base <url base>] [--check]");
const base = (option("base") ?? `/media/${course}`).replace(/\/+$/, "");
const path = fileURLToPath(new URL(`../../data/media/${course}.json`, import.meta.url));
const manifest = MediaManifestSchema.parse(JSON.parse(readFileSync(path, "utf8")));

const report: Record<string, unknown> = {};
for (const part of manifest.parts) {
  const folder = join(from, `v${part.part}`);
  const missing = FILES.filter(f => !existsSync(join(folder, f)) || statSync(join(folder, f)).size === 0);
  if (missing.length) { report[`part ${part.part}`] = { ready: false, missing }; part.ready = false; continue; }
  const chapters = ChapterSchema.array().min(1).parse(JSON.parse(readFileSync(join(folder, "chapters.json"), "utf8")));
  const url = (file: string) => `${base}/v${part.part}/${file}`;
  Object.assign(part, { ready: true, video: url("video.mp4"), audio: url("audio.mp3"), captions: url("captions.vtt"), transcript: url("transcript.txt"), poster: url("poster.png"), chapters });
  report[`part ${part.part}`] = { ready: true, chapters: chapters.length, video_mb: Math.round(statSync(join(folder, "video.mp4")).size / 1e6) };
}
const checked = MediaManifestSchema.parse(manifest);
if (!args.includes("--check")) writeFileSync(path, JSON.stringify(checked, null, 1) + "\n");
console.log(JSON.stringify({ course, base, written: !args.includes("--check"), ...report }, null, 1));
