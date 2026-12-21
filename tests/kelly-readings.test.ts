import { existsSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import readings from "@/data/kelly-readings.json";
import { kellyRecording, readingFingerprint } from "@/lib/kelly-readings";
import { MODULES } from "@/lib/leadership/development/modules";
import { LESSONS } from "@/lib/racism/lessons";

/**
 * Owner, 2026-12-21: Kelly's readings are finished recordings in the application, so hearing her does not depend
 * on a voice service. A recording is used only for the exact words that were recorded.
 */
const pages = [
  ...MODULES.map(m => ({ id: `leadership-${m.id}`, text: [m.title, ...m.teaching].join("\n\n") })),
  ...LESSONS.map(m => ({ id: `racism-${m.id}`, text: [m.title, ...m.teaching].join("\n\n") })),
];

describe("Kelly's readings as recordings", () => {
  it("has a recording of the exact words on every leadership module and racism lesson", () => {
    expect(pages.length).toBe(36);
    for (const page of pages) {
      const src = kellyRecording(page.id, page.text);
      expect(src, page.id).toBe(`/audio/kelly-readings/${page.id}.mp3`);
      const file = `public${src}`;
      expect(existsSync(file), file).toBe(true);
      expect(statSync(file).size, file).toBeGreaterThan(20_000);
    }
  });

  it("has no recording left over for words that are no longer on a page", () => {
    expect(Object.keys(readings).sort()).toEqual(pages.map(page => page.id).sort());
  });

  it("offers no recording once the words change", () => {
    const page = pages[0];
    expect(kellyRecording(page.id, `${page.text} One more sentence.`)).toBeNull();
    expect(kellyRecording("no-such-reading", page.text)).toBeNull();
    expect(readingFingerprint("a")).not.toBe(readingFingerprint("b"));
  });

  it("each recording was checked against Kelly's voice and its length fits the words", () => {
    for (const page of pages) {
      const reading = (readings as Record<string, { seconds: number; voiceMatch: number; words: number }>)[page.id];
      expect(reading.voiceMatch, page.id).toBeGreaterThanOrEqual(0.93);
      expect(reading.words, page.id).toBe(page.text.split(/\s+/).filter(Boolean).length);
      const wordsPerSecond = reading.words / reading.seconds;
      expect(wordsPerSecond, page.id).toBeGreaterThan(1.5);
      expect(wordsPerSecond, page.id).toBeLessThan(3.6);
    }
  });

  it("plays the recording first and keeps Kelly's live voice, and no other, behind it", () => {
    const control = readFileSync("components/leadership-read-aloud.tsx", "utf8");
    expect(control).toContain("audio.src = recording");
    expect(control).toContain('"general"');
    expect(control).not.toMatch(/speechSynthesis|"john"|"owner"/);
    for (const page of ["app/learn/leadership/development/[id]/page.tsx", "app/learn/racism-and-antiracism/[id]/page.tsx"]) {
      expect(readFileSync(page, "utf8"), page).toContain("recording={kellyRecording(");
    }
  });
});
