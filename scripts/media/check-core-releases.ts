/** Bind published core recordings to the reviewed words, cast and slide text. */
import { createHash } from "node:crypto";
import { z } from "zod";
import releases from "../../data/media/training-core-releases.json" with { type: "json" };
import { MEDIA_MANIFESTS, MediaPartSchema, type MediaManifest } from "../../lib/media/manifest.ts";

type Scene = { id: string; figure: string; narration: string; on_screen: string[] };
type Training = { id: string; title: string; segments: { id: string; title: string; scenes: Scene[] }[]; closing: Scene };
const sha256 = z.string().regex(/^[a-f0-9]{64}$/);
export const CoreReleaseSchema = z.object({
  course: z.enum(["cultural-humility", "psychological-safety"]),
  sourceContentSha256: sha256,
  sourceFingerprint: sha256,
  profileId: z.literal("one-dsd-selected-preview-podcast-voices-v1"),
  wordReview: z.literal("accepted"),
  part: MediaPartSchema,
  files: z.array(z.object({ name: z.string(), sha256, bytes: z.number().int().positive(), liveVerified: z.literal(true) }).strict()).length(6),
}).strict();
export type CoreRelease = z.infer<typeof CoreReleaseSchema>;
const courses = ["cultural-humility", "psychological-safety"];
const names = ["video.mp4", "audio.mp3", "captions.vtt", "transcript.txt", "poster.png", "chapters.json"];
export function coreContentHash(training: Training, part: number) {
  if (part !== 1 && part !== 2) throw Error("Core recording part must be 1 or 2.");
  const scene = ({ id, figure, narration, on_screen }: Scene) => ({ id, figure, narration, on_screen });
  const segments = (part === 1 ? training.segments.slice(0, 3) : training.segments.slice(3))
    .map(s => ({ id: s.id, title: s.title, scenes: s.scenes.map(scene) }));
  return createHash("sha256").update(JSON.stringify({ id: training.id, title: training.title, part, segments,
    closing: part === 2 ? scene(training.closing) : null })).digest("hex");
}
export function checkCoreReleases(trainings: Training[], manifests: MediaManifest[] = MEDIA_MANIFESTS,
  entries: CoreRelease[] = CoreReleaseSchema.array().parse(releases.entries)) {
  const seen = new Set<string>();
  for (const row of entries) {
    CoreReleaseSchema.parse(row);
    const key = `${row.course}/${row.part.part}`;
    if (seen.has(key)) throw Error(`Duplicate core recording: ${key}`);
    seen.add(key);
    const training = trainings.find(t => t.id === row.course);
    const part = manifests.find(m => m.course === row.course)?.parts.find(p => p.part === row.part.part);
    if (!training || !part?.ready || JSON.stringify(part) !== JSON.stringify(row.part)) throw Error(`Core manifest differs from accepted release: ${key}`);
    if (coreContentHash(training, part.part) !== row.sourceContentSha256) throw Error(`Core recording source has changed: ${key}`);
    if (part.lesson_slug !== `${row.course}--part-${part.part}`) throw Error(`Core lesson differs: ${key}`);
    if (new Set(row.files.map(f => f.name)).size !== 6 || names.some(name => !row.files.some(f => f.name === name))) throw Error(`Missing core companion file: ${key}`);
    const prefix = part.video.slice(0, -"video.mp4".length);
    if (!new RegExp(`^/media/${row.course}/v[1-9][0-9]*/$`).test(prefix)) throw Error(`Invalid core media revision: ${key}`);
    for (const [field, name] of Object.entries({ video: "video.mp4", audio: "audio.mp3", captions: "captions.vtt", transcript: "transcript.txt", poster: "poster.png" })) {
      if (part[field as keyof typeof part] !== prefix + name) throw Error(`Core companions use different revisions: ${key}`);
    }
    const titles = (part.part === 1 ? training.segments.slice(0, 3) : training.segments.slice(3)).map(s => s.title);
    if (part.part === 2) titles.push("Closing");
    if (JSON.stringify(part.chapters.map(c => c.title)) !== JSON.stringify(titles)) throw Error(`Core chapters differ from source: ${key}`);
  }
  for (const manifest of manifests.filter(m => courses.includes(m.course))) {
    for (const part of manifest.parts.filter(p => p.ready)) {
      if (!seen.has(`${manifest.course}/${part.part}`)) throw Error(`Ready core recording lacks acceptance: ${manifest.course}/${part.part}`);
    }
  }
}
