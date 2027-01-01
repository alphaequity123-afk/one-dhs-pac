import { describe, expect, it } from "vitest";
import { readFileSync, statSync } from "node:fs";
import chapters from "@/data/equity-toolkit/visit-story.json";

const time = (stamp: string) => stamp.split(":").reduce((s, part) => s * 60 + Number(part), 0);

describe("A date to count on", () => {
  it("connects the opening, preparation and six steps to the whole course", () => {
    expect(chapters.map(c => c.slug)).toEqual([
      "the-call", "the-table", "outcome", "evidence", "engagement", "choice", "plan", "follow-up",
    ]);
    expect(chapters.flatMap(c => c.related.map(t => t.n))).toEqual(Array.from({length:14}, (_,i) => i+1));
  });

  it.each(chapters)("keeps $label in sync with its recording", ({lesson, choices, paras}) => {
    expect(choices).toHaveLength(2);
    expect(choices[0][1]).not.toEqual(choices[1][1]);
    expect(statSync("public" + lesson.file).size).toBeGreaterThan(1000);
    expect(lesson.scenes[0].at).toBe(0);
    let previous = -1;
    for (const cue of lesson.scenes) {
      expect(cue.at).toBeGreaterThan(previous);
      expect(cue.at).toBeLessThan(lesson.duration);
      previous = cue.at;
      if (cue.image) {
        expect(cue.alt.trim()).toBeTruthy();
        expect(statSync("public" + cue.image).size).toBeGreaterThan(0);
      }
    }
    const captions = readFileSync("public" + lesson.track, "utf8");
    const cues = [...captions.matchAll(/([\d:.]+) --> ([\d:.]+)/g)];
    expect(cues.length).toBeGreaterThan(1);
    let end = 0;
    for (const [,start, finish] of cues) {
      expect(time(start)).toBeGreaterThanOrEqual(end);
      expect(time(finish)).toBeGreaterThan(time(start));
      end = time(finish);
    }
    expect(end).toBeLessThanOrEqual(lesson.duration + .05);
    const words = (s:string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
    expect(words(captions.replace(/^WEBVTT|\[.*?\]|[\d:.]+ --> [\d:.]+/gm,""))).toBe(words(paras.join(" ")));
  });
});

