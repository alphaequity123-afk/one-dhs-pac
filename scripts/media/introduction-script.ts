/**
 * Builds the recording script for the program introduction from data/program-introduction.json,
 * so the script and the written page can never drift apart.
 *
 *   node scripts/media/introduction-script.ts [outDir]
 *
 * Writes a Markdown script (segment, runtime, direction, what is on screen, the words to say) and a
 * narration-only plain text file for the teleprompter.
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import introductionData from "../../data/program-introduction.json" with { type: "json" };
import type { ProgramIntroduction } from "../../lib/program-introduction/types.ts";

const introduction = introductionData as ProgramIntroduction;
const outDir = process.argv[2] ?? "docs";
const WPM = 135; // measured speaking pace for a narrated piece of this kind

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, "0")}`;

let elapsed = 0;
const rows: string[] = [];
for (const s of introduction.segments) {
  const count = words(s.narration);
  const seconds = (count / WPM) * 60;
  rows.push([
    `## ${s.number}. ${s.title}`,
    "",
    `**Runs about ${clock(seconds)}** · starts about ${clock(elapsed)} · ${count} words`,
    "",
    `**How to deliver it.** ${s.delivery ?? "—"}`,
    "",
    `**On screen.** ${s.onScreen ?? "—"}`,
    "",
    "**Say this.**",
    "",
    s.narration,
    "",
    `**Pages named in this segment.** ${s.links.map(l => `${l.label} (${l.href})`).join(" · ")}`,
    "",
  ].join("\n"));
  elapsed += seconds;
}

const total = words(introduction.segments.map(s => s.narration).join(" "));
const script = [
  "# People, Access and Culture — the program introduction",
  "",
  "**Recording script.** Twelve segments, " + introduction.segments.length + " takes.",
  `Total narration ${total} words — about ${clock((total / WPM) * 60)} at ${WPM} words a minute.`,
  "",
  "Each segment is a separate take, so any one of them can be re-recorded without touching the rest.",
  "Record them in order: the piece builds, and segment 2 sets the tone everything after it depends on.",
  "",
  "The words under **Say this** are the script. The written version of this introduction on the site",
  "uses the same text, so what a person reads is what they hear.",
  "",
  "---",
  "",
  ...rows,
].join("\n");

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "PROGRAM-INTRODUCTION-SCRIPT.md"), script);
writeFileSync(join(outDir, "PROGRAM-INTRODUCTION-NARRATION.txt"),
  introduction.segments.map(s => `[${s.number}. ${s.title}]\n\n${s.narration}\n`).join("\n"));

console.log(`Wrote the script and the narration-only text to ${outDir}/ — ${total} words, about ${clock((total / WPM) * 60)}.`);
