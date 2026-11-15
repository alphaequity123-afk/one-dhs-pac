/**
 * Mark a course's media ready once the finished files exist.
 *   node scripts/media/mark-ready.ts <course-slug> --from <folder holding v1, v2 ...> [--base <url base>] [--check]
 * Use --part 2 --version 3 when a part has a newer recording. Each version folder must hold video.mp4, audio.mp3, captions.vtt, transcript.txt, poster.png
 * and chapters.json ([{"title","start"}]). The chapters are copied into data/media/<course>.json and the part is marked
 * ready. Nothing is copied into the repository: the files are served from where --base points (default /media/<course>).
 * Missing files leave existing media unchanged. --check reports without writing.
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
const selectedPart = option("part") ? Number(option("part")) : undefined;
const version = option("version") ? Number(option("version")) : undefined;
if ([selectedPart, version].some(n => n !== undefined && (!Number.isInteger(n) || n < 1)) || (version !== undefined && selectedPart === undefined))
  throw new Error("Use positive integers for --part and --version; --version requires --part.");
if (!course || !from) throw new Error("Usage: node scripts/media/mark-ready.ts <course-slug> --from <folder> [--base <url base>] [--check]");
const base = (option("base") ?? `/media/${course}`).replace(/\/+$/, "");
const path = fileURLToPath(new URL(`../../data/media/${course}.json`, import.meta.url));
const manifest = MediaManifestSchema.parse(JSON.parse(readFileSync(path, "utf8")));

const report: Record<string, unknown> = {};
for (const part of manifest.parts) {
  if (selectedPart !== undefined && part.part !== selectedPart) continue;
  const nextVersion = version ?? part.part;
  const currentVersion = Number(part.video.match(/\/v(\d+)\/video\.mp4$/)?.[1]);
  if (part.ready && currentVersion > nextVersion) throw new Error(`Refusing to downgrade part ${part.part} from v${currentVersion} to v${nextVersion}. Select the intended --part and --version.`);
  const folder = join(from, `v${nextVersion}`);
  const missing = FILES.filter(f => !existsSync(join(folder, f)) || statSync(join(folder, f)).size === 0);
  if (missing.length) { report[`part ${part.part}`] = { unchanged: true, missing }; continue; }
  const chapters = ChapterSchema.array().min(1).parse(JSON.parse(readFileSync(join(folder, "chapters.json"), "utf8")));
  const url = (file: string) => `${base}/v${nextVersion}/${file}`;
  Object.assign(part, { ready: true, video: url("video.mp4"), audio: url("audio.mp3"), captions: url("captions.vtt"), transcript: url("transcript.txt"), poster: url("poster.png"), chapters });
  report[`part ${part.part}`] = { ready: true, chapters: chapters.length, video_mb: Math.round(statSync(join(folder, "video.mp4")).size / 1e6) };
}
const checked = MediaManifestSchema.parse(manifest);
if (!args.includes("--check")) writeFileSync(path, JSON.stringify(checked, null, 1) + "\n");
console.log(JSON.stringify({ course, base, written: !args.includes("--check"), ...report }, null, 1));
