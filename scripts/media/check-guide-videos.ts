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

const complete = JSON.parse(read("data/media/one-dhs-workflows-release.json").toString()) as Record<string,string>;
for (const [field, file] of Object.entries({mp4:"one-dhs-workflows.mp4",vtt:"one-dhs-workflows.vtt",txt:"one-dhs-workflows.txt",png:"one-dhs-workflows.png",chapters:"one-dhs-workflows-chapters.json"})) {
  const hash = createHash("sha256").update(read(`public/guide-videos/${file}`)).digest("hex");
  if (hash !== complete[field]) throw Error(`Complete tutorial media differs from verified release: ${file}`);
}
console.log("Complete tutorial and companion files match their release hashes.");

// One DSD's copy: the same tutorial with One DSD on the slides and in the closing line (chapters are shared).
const dsd = JSON.parse(read("data/media/one-dsd-workflows-release.json").toString()) as Record<string,string>;
for (const [field, file] of Object.entries({mp4:"one-dsd-workflows.mp4",vtt:"one-dsd-workflows.vtt",txt:"one-dsd-workflows.txt",png:"one-dsd-workflows.png",chapters:"one-dhs-workflows-chapters.json"})) {
  const hash = createHash("sha256").update(read(`public/guide-videos/${file}`)).digest("hex");
  if (hash !== dsd[field]) throw Error(`One DSD tutorial media differs from verified release: ${file}`);
}
if (read("public/guide-videos/one-dsd-workflows.vtt").toString().includes("One DHS")) throw Error("One DSD tutorial captions still name One DHS");
console.log("One DSD tutorial copy matches its release hashes.");
