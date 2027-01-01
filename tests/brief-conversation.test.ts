import guidance from "@/data/community-guidance-voices.json";
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import communities from "@/data/blocks/ref-community-briefs.json";
import lives from "@/data/community-contributions.json";
import research from "@/data/disability-conversations.json";
import courses from "@/data/community-lessons.json";

describe("Community reading and disability conversations", () => {
  it("provides a distinct question, evidence, local connections and support at all 32 conclusions", () => {
    const ids = communities.items.map(item => item.id.slice("community-".length)).sort();
    expect(ids.length).toBe(32);
    expect(Object.keys(lives).sort()).toEqual(ids);
    expect(Object.keys(research.briefs).sort()).toEqual(ids);
    expect(new Set(Object.values(research.briefs).map(r => r.ask)).size).toBe(ids.length);
    for (const [id, item] of Object.entries(research.briefs)) {
      expect(item.accounts).toHaveLength(2);
      expect(item.limits.length).toBeGreaterThan(35);
      expect(item.ask.endsWith("?")).toBe(true);
      expect(item.reading.length).toBeGreaterThan(0);
      expect(item.help).toContain("hub");
      expect(item.help.length).toBeGreaterThan(1);
      const supports = item.help.map(key => research.supports[key as keyof typeof research.supports]);
      for (const [label, url] of [...supports, ...item.reading, ...lives[id as keyof typeof lives].links]) {
        expect(label.trim().length).toBeGreaterThan(0);
        expect(new URL(url).protocol).toBe("https:");
      }
    }
  });

  it("gives every brief a featured community connection and the statewide council", () => {
    for (const [id, item] of Object.entries(research.briefs)) {
      const entry = lives[id as keyof typeof lives];
      expect(entry.links).toContainEqual([entry.feature.label, entry.feature.href]);
      expect(entry.feature.note.length).toBeGreaterThan(45);
      expect(item.help.filter(k => k === "mcd")).toHaveLength(1);
    }
    expect(research.supports.mcd.slice(0, 2)).toEqual(["Minnesota Council on Disability", "https://www.disability.state.mn.us/technical-assistance/"]);
    expect(Object.keys(guidance).sort()).toEqual(Object.keys(lives).sort());
    for (const [slug, voice] of Object.entries(guidance)) {
      expect(voice.cues.length).toBeGreaterThan(4);
      expect(voice.src).toBe("/learning/community-voices/" + slug + ".mp3");
      expect(existsSync("public" + voice.src)).toBe(true);
    }
  });

  it("keeps the optional community stories outside the continuous lessons", () => {
    for (const [slug, item] of Object.entries(courses)) {
      const file = item.href.replace(/mexican-american\/index.html$/, "mexican-american/course.json");
      const html = readFileSync("public" + file, "utf8");
      const words = guidance[slug as keyof typeof guidance].cues.map(cue => cue.text).join(" ");
      expect(html.includes(words.slice(0, 100)), slug).toBe(false);
      if (!("extra" in item) || typeof item.extra !== "string" || !item.extra.startsWith("/learning/practice-")) continue;
      const timeline=readFileSync("public"+item.href.replace(/index\.html$/, "course.js"), "utf8");
      expect(timeline.includes(words.slice(0, 100)), slug).toBe(false);
      const { guide } = JSON.parse(readFileSync("public"+item.extra,"utf8").match(/^const COURSE=(.+);\r?$/m)![1]);
      expect(guide.sections).toHaveLength(17);
      for (let i = 0; i < 6; i++) {
        expect(guide.sections[i + 3].target).toBe("case-" + i);
        expect(guide.sections[i + 10].target).toBe("chapter-" + i);
      }
    }
  });

  it("pairs each community with its own recording and timed transcript", () => {
    const digests = new Set<string>();
    const scripts = new Set<string>();
    for (const [id, { narration }] of Object.entries(research.briefs)) {
      const { src, cues } = narration;
      expect(src).toBe(id === "hmong" ? "/learning/what-matters-to-you.mp3" : "/learning/disability-conversations/" + id + ".mp3");
      const audio = readFileSync("public" + src);
      expect(audio.length).toBeGreaterThan(40000);
      digests.add(createHash("sha256").update(audio).digest("hex"));
      expect(cues.length).toBeGreaterThan(1);
      for (const [index, cue] of cues.entries()) {
        expect(cue.start).toBeGreaterThan(index === 0 ? -1 : cues[index - 1].start);
        expect(cue.text.trim()).toBeTruthy();
      }
      const words = cues.map(cue => cue.text).join(" ");
      expect(words).not.toMatch(/pull up a chair/i);
      if (id === "hmong") expect(words).toMatch(/^Before you go, think about/);
      scripts.add(words);
    }
    expect(digests.size).toBe(32);
    expect(scripts.size).toBe(32);
  });

  it("keeps Hmong pictures, chapter navigation, transcript and both tracks synchronized", () => {
    const file = new URL("../public" + courses.hmong.href, import.meta.url);
    const html = readFileSync(file, "utf8");
    const radio = JSON.parse(html.match(/const radio=(\{.*\})/)![1]);
    const images = JSON.parse(html.match(/const photos=(\{.*?\})[;\s]/)![1]);
    const assignedImages = radio.scenes.flat().map((entry: { photo: string }) => images[entry.photo]);
    expect(assignedImages.every((src: string) => /^media\/[\w.-]+$/.test(src))).toBe(true);
    expect(new Set(assignedImages).size).toBe(assignedImages.length);
    expect(html).not.toContain("e211d0faebad4114e522");
    let time = 0;
    for (let i=0;i<radio.sections.length;i++) {
      const s=radio.sections[i];
      expect(s.start).toBeCloseTo(time,3);
      expect(s.marks.length).toEqual(radio.speech[i].length);
      for (const [j, entry] of radio.scenes[i].entries()) {
        expect(entry.time).toBeCloseTo(time+(j?s.marks[entry.at-1]:0),3);
        expect(images[entry.photo]).toMatch(/\.(jpg|webp|png)$/i);
        expect(existsSync(new URL(images[entry.photo],file))).toBe(true);
        expect(radio.alt[entry.photo]?.trim()).toBeTruthy();
      }
      let prev=-1;
      for (const [at] of s.cues) {
        expect(at).toBeGreaterThan(prev);
        expect(at).toBeLessThanOrEqual(s.duration);
        prev=at;
      }
      time+=s.duration;
    }
    expect(time).toBeCloseTo(radio.length,3);
    for(const path of Object.values<string>(radio.tracks))expect(existsSync(new URL(path,file))).toBe(true);
    expect(radio.speech[1].join(" ")).toContain("Asian American and white");
    expect(guidance.hmong.cues.map(cue => cue.text).join(" ")).toContain("Kaohly Her");
    expect(radio.speech[2][0]).toContain("farmers market");
    expect(JSON.stringify([radio.speech,radio.sections,radio.scenes])).not.toContain("bunch of flowers");
    expect(radio.scenes[2][radio.tasks[2].scene].title).toBe("First light at the print shop");
  });
});
