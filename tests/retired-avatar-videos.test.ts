import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Owner decision, 2026-12-20: the avatar videos of the program owner are retired. No page shows them, their
 * posters or a promise of them. The recordings, captions and transcripts stay in place for possible reuse as
 * audio-only introductions; docs/RETIRED-AVATAR-VIDEOS.md lists them.
 */
const root = fileURLToPath(new URL("..", import.meta.url));
const read = (path: string) => readFileSync(join(root, path), "utf8");
const has = (path: string) => existsSync(join(root, path));
function files(dir: string, keep: (name: string) => boolean): string[] {
  if (!has(dir)) return [];
  return readdirSync(join(root, dir)).flatMap(name => {
    const path = `${dir}/${name}`;
    return statSync(join(root, path)).isDirectory() ? files(path, keep) : keep(name) ? [path] : [];
  });
}

/** What a page would have to contain to show one of the retired videos or its stand-in picture. */
const RETIRED = [
  /one-dsd-welcome\/v1\/video\.mp4/,
  /captions\/one-dsd-welcome\.vtt/,
  /one-dsd-walkthrough-title\.png/,
  /program-walkthrough-dsd\/v1\/(video\.mp4|poster\.png)/,
  /walkthrough\.media|\$\{media\}\/(video\.mp4|poster\.png)/,
  /This is an avatar|digital twin/i,
];

describe("Retired avatar videos (owner, 2026-12-20)", () => {
  const pages = [
    ...files("app", name => /\.(tsx|css)$/.test(name)),
    ...files("components", name => /\.(tsx|css)$/.test(name)),
    ...files("lib/essentials", name => name.endsWith(".ts")),
    ...files("public/essentials", name => /\.(js|css|html)$/.test(name)),
    ...files("public", name => name.endsWith(".html")),
  ];
  it("no page, component or compact page renders an avatar video, its poster or its label", () => {
    expect(pages.length).toBeGreaterThan(200);
    for (const file of pages) {
      const text = read(file);
      for (const pattern of RETIRED) expect(pattern.test(text), `${file} matches ${pattern}`).toBe(false);
    }
  });
  it("removes the players themselves", () => {
    expect(has("components/dsd-welcome-video.tsx")).toBe(false);
    expect(has("components/program-introduction-player.tsx")).toBe(false);
    expect(read("components/program-walkthrough.tsx")).not.toMatch(/<video|"use client"|Play this chapter/);
    if (has("public/dsd-equity-practice.html")) expect(read("public/dsd-equity-practice.html")).not.toMatch(/<video|data:video\//);
  });
  it("keeps the tour as a page to read, with every chapter, its words and its links", () => {
    const tour = read("components/program-walkthrough.tsx");
    expect(tour).toContain("walkthrough.chapters.map");
    expect(tour).toContain("<p>{c.narration}</p>");
    expect(tour).toContain("<Link href={l.href}>{l.label}</Link>");
    const page = read("app/walkthrough/page.tsx");
    expect(page).toContain("<h1>A tour of One DSD</h1>");
    expect(page).not.toMatch(/four-minute|Watch it all|Gary Banks introduces/);
  });
  it("promises no video in the links that lead to the tour and the introduction", () => {
    for (const file of ["app/page.tsx", "app/user-guide/dsd-guide.tsx", "lib/onboarding/content.ts", "lib/essentials/content.ts", "lib/essentials/render.ts"]) {
      if (!has(file)) continue;
      expect(read(file), file).not.toMatch(/Take the tour|four-minute|video tour|Watch the introduction|Watch or read the ten|Listen to or read the program introduction|welcome video/i);
    }
  });
  it("keeps the recordings' words and records where everything is", () => {
    const doc = read("docs/RETIRED-AVATAR-VIDEOS.md");
    const kept = ["data/program-walkthrough-dsd.json", "data/one-dsd-welcome-transcript.json", "public/captions/one-dsd-welcome.vtt",
      "docs/retired-media/program-walkthrough-dsd/title-card.png", "docs/retired-media/equity-in-practice-intro/clip.webm"];
    for (const path of kept) expect(doc, path).toContain(path);
    expect(has("data/program-walkthrough-dsd.json")).toBe(true);
    // One DSD carries the welcome video's companions and the practice case; One DHS never had them.
    if (has("public/dsd-equity-practice.html")) for (const path of kept) expect(has(path), path).toBe(true);
    expect(doc).toMatch(/audio-only introductions/);
  });
});
