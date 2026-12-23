import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FullTutorial } from "../components/full-tutorial";
import scenes from "../data/one-dhs-workflows-transcript.json";
import chapters from "../data/one-dhs-workflows-chapters.json";

const root = new URL("../", import.meta.url);
const read = (file: string) => readFileSync(new URL(file, root), "utf8");
describe("equivalent tutorial access", () => {
  it("keeps every spoken passage in both the written tutorial and synchronized captions", () => {
    const text = read("public/guide-videos/one-dhs-workflows.txt");
    const captions = read("public/guide-videos/one-dhs-workflows.vtt").split(/\r?\n/).map(line => line.trim()).filter(line => line && line !== "WEBVTT" && !line.includes(" --> ")).join(" ");
    expect(scenes).toHaveLength(47);
    for (const scene of scenes) {
      expect(text).toContain(scene.narration);
      expect(captions).toContain(scene.narration);
      for (const point of scene.bullets) expect(text).toContain(point);
    }
  });
  it("retains concrete spoken feedback for all three scenarios", () => {
    const review = scenes.filter(scene => scene.title === "Step 2: Review the answer");
    expect(review).toHaveLength(3);
    expect(review[0].narration).toContain("offer more than one way to contribute");
    expect(review[1].narration).toContain("eighteen-percentage-point difference");
    expect(review[2].narration).toContain("checking understanding and preferences");
    for (const scene of review) expect(scene.narration).not.toContain("notice these three points");
  });
  it("keeps chapter and step links aligned with the revised recording", () => {
    expect(scenes[0].start).toBe(0);
    for (let i = 1; i < scenes.length; i++) expect(scenes[i].start).toBeGreaterThan(scenes[i - 1].start);
    for (const chapter of chapters) expect(chapter.start).toBe(scenes.find(scene => scene.chapter === chapter.title)?.start);
  });
  it("offers all steps in structured HTML without requiring playback", () => {
    const markup = renderToStaticMarkup(createElement(FullTutorial));
    expect((markup.match(/<h5>/g) ?? []).length).toBe(47);
    // The narrated video with standing guides is gone (owner, 2026-12-23); every teaching point stays as text.
    expect(markup).not.toContain("<video");
    for (const scene of scenes) for (const point of scene.bullets) expect(markup).toContain(point.replace(/&/g, "&amp;").replace(/'/g, "&#x27;").replace(/"/g, "&quot;"));
  });
});
