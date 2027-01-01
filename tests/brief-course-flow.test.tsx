import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { existsSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { CommunityLesson } from "@/components/community-lesson";
import lessons from "@/data/community-lessons.json";
import briefs from "@/data/blocks/ref-community-briefs.json";

it("places the course inside the brief and keeps Tribal guidance independent", () => {
  const routes = new Map(Object.entries(lessons));
  for (const { id, title } of briefs.items) {
    const course = routes.get(id.replace(/^community-/, ""));
    const html = renderToStaticMarkup(createElement(CommunityLesson, { slug: id, title, goals: null }));
    if (!course) {
      expect(html).toContain("Tribal relations and consultation");
      expect(html).not.toContain("<iframe");
      continue;
    }
    expect(html).toContain('src="' + course.href + '?brief=1&amp;edition=original"');
    expect(html).toContain("Full screen");
    if (course.draft) expect(html).toContain('loading="lazy"');
  }
});

it("gives each practice decision its own described image and a route back to the audio", () => {
  for (const [slug, item] of Object.entries(lessons)) {
    const reading = "extra" in item ? item.extra : item.href;
    if (typeof reading !== "string" || !reading.startsWith("/learning/practice-")) continue;
    const file = new URL("../public" + reading, import.meta.url);
    const html = readFileSync(file, "utf8");
    const sceneData = html.match(/^const decisionScenes=(.+);$/m)?.[1];
    expect(sceneData, slug).toBeDefined();
    const scenes = JSON.parse(sceneData!) as [string, string][];
    expect(scenes, slug).toHaveLength(6);
    expect(new Set(scenes.map(([src]) => src)).size, slug).toBe(6);
    for (const [src, alt] of scenes) {
      expect(src).not.toContain("equity-toolkit-player/people");
      expect(alt.trim(), slug).not.toBe("");
      expect(existsSync(new URL(src, file)), slug + " " + src).toBe(true);
    }
    expect(html.includes("Resume audio guide"), slug).toBe(true);
    expect(html.includes("Play the audio guide"), slug).toBe(true);
    expect(html.includes("Read and practice"), slug).toBe(true);
  }
});

