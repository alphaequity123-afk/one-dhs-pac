import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

const root = new URL("../../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root));
const demos = JSON.parse(read("data/guide-demonstrations.json").toString()) as Array<{ id: string; steps: string[] }>;
const release = JSON.parse(read("data/media/guide-demonstrations-release.json").toString()) as {
  voice: string; figures: string[]; figure_hashes: Record<string,string>; entries: Array<{ id: string; duration: number; narration: string[]; files: Record<string, string> }>;
};
if (release.voice !== "Geffen" || release.figures.length !== 8 || new Set(release.figures).size !== 8) throw Error("The approved guide voice and eight figures must remain intact.");
if (demos.length !== 12 || release.entries.length !== 12) throw Error("Expected Ask plus eleven pathway demonstrations.");
for (const figure of release.figures) {
  if (!/^C[1-8]$/.test(figure) || createHash("sha256").update(read(`public/images/learning-guides/${figure}.png`)).digest("hex") !== release.figure_hashes[figure]) throw Error(`The approved guide figure has changed: ${figure}`);
}
for (const demo of demos) {
  const row = release.entries.find(r => r.id === demo.id);
  if (!row || row.duration < 30 || row.duration > 90 || JSON.stringify(row.narration) !== JSON.stringify(demo.steps)) throw Error(`Guide script or duration mismatch: ${demo.id}`);
  for (const ext of ["mp4", "png", "vtt", "txt"]) {
    const hash = createHash("sha256").update(read(`public/guide-videos/${demo.id}.${ext}`)).digest("hex");
    if (hash !== row.files[ext]) throw Error(`Guide media differs from reviewed release: ${demo.id}.${ext}`);
  }
  const captions = read(`public/guide-videos/${demo.id}.vtt`).toString();
  const transcript = read(`public/guide-videos/${demo.id}.txt`).toString();
  if (!captions.startsWith("WEBVTT") || demo.steps.some(s => !captions.includes(s) || !transcript.includes(s))) throw Error(`Guide captions and transcript do not match: ${demo.id}`);
}
console.log("Twelve Geffen guide videos, captions, transcripts and release hashes match.");
