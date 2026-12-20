import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

/** Playback labels are "Watch" for video and "Listen" for audio (AGENTS.md; smoke report 2026-12-20, bug 13). */
describe("Playback labels", () => {
  it("says Watch for a step of the guide video, and the accessible name starts with the visible words", () => {
    const tutorial = read("components/full-tutorial.tsx");
    expect(tutorial).toContain(">Watch this step ({formatTime(scene.start)})</button>");
    expect(tutorial).toContain("aria-label={`Watch this step (${formatTime(scene.start)}): ${scene.chapter}, ${scene.title}, starts at ${spokenTime(scene.start)}`}");
    expect(tutorial).not.toMatch(/Play this step|aria-label=\{`Play /);
  });
  it("says Listen for audio", () => {
    expect(read("components/leadership-read-aloud.tsx")).toContain("<p>Listen to the core teaching. The text below is the same teaching.</p>");
    const lesson = read("app/learn/racism-and-antiracism/[id]/page.tsx");
    expect(lesson).toContain("<h3>Listen to {voice.character}’s perspective</h3>");
    expect(lesson).toContain("aria-label={`Listen to ${voice.character}`}");
    expect(read("app/learn/racism-and-antiracism/page.tsx")).toContain(">Listen to the eight colleagues consider a workplace decision</Link>");
  });
  it("leaves no Hear or Play label on these players", () => {
    for (const file of ["components/full-tutorial.tsx", "components/leadership-read-aloud.tsx", "components/program-walkthrough.tsx", "app/learn/racism-and-antiracism/[id]/page.tsx", "app/learn/racism-and-antiracism/page.tsx"])
      expect(read(file), file).not.toMatch(/>\s*(Hear|Play) [^<]*</);
  });
});
