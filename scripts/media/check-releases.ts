/** Build gate: an approved recording and its companion files must move together. */
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
import { checkIntroductionReleases } from "../../lib/media/training-introductions.ts";
import { TRAININGS } from "../../lib/trainings/catalog.generated.ts";
import { checkCoreReleases } from "./check-core-releases.ts";

const read = (path: string) => readFileSync(new URL(`../../data/media/${path}`, import.meta.url), "utf8");
const json = (path: string) => JSON.parse(read(path));
const hash = (text: string) => createHash("sha256").update(text).digest("hex");

export function checkReleases(manifest = json("assertive-communication.json")) {
  const release = json("releases/assertive-communication-v3.json");
  const chapterText = read("releases/assertive-communication-v3-chapters.json");
  const transcript = json("transcripts/assertive-communication-v3.json");
  const part = manifest.parts.find((p: { lesson_slug: string }) => p.lesson_slug === release.course);
  if (!part?.ready) throw new Error("Approved Part 2 recording must remain available.");
  const files: Record<string, string> = { video: "video.mp4", audio: "audio.mp3", captions: "captions.vtt", transcript: "transcript.txt", poster: "poster.png" };
  for (const [field, file] of Object.entries(files)) {
    const approved = release.files.find((f: { key: string }) => f.key.endsWith(`/${file}`));
    if (!approved || part[field] !== `/media/${approved.key}`) throw new Error(`Part 2 ${field} does not match its approved release.`);
  }
  const chapters = JSON.parse(chapterText);
  if (JSON.stringify(part.chapters) !== JSON.stringify(chapters)) throw new Error("Part 2 chapter titles or times do not match the recording.");
  for (const [name, text] of [["chapters.json", chapterText], ["transcript.txt", transcript.text]]) {
    const approved = release.files.find((f: { key: string }) => f.key.endsWith(`/${name}`));
    if (!approved || hash(text) !== approved.sha256) throw new Error(`Approved ${name} has changed.`);
  }
  const spoken = transcript.sections.map((s: { heading: string; paragraphs: string[] }) => [s.heading, ...s.paragraphs].join("\n\n")).join("\n\n");
  const normalized = transcript.text.replace(/\r\n/g, "\n");
  const body = normalized.slice(normalized.indexOf("\n\n") + 2).trimEnd();
  if (transcript.url !== part.transcript || spoken !== body) throw new Error("On-page transcript does not match the spoken recording.");
  if (JSON.stringify(transcript.sections.map((s: { heading: string }) => s.heading)) !== JSON.stringify(chapters.map((c: { title: string }) => c.title))) throw new Error("Transcript chapters do not match the recording.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  checkReleases();
  checkIntroductionReleases(TRAININGS);
  checkCoreReleases(TRAININGS);
  console.log("Approved media, chapter timings, and spoken transcript match.");
}
