/**
 * Owner decision, December 20, 2026: "for right now, I don't want Kelly as an independent … still image and talk …
 * that to me is like bloat because we don't have to reintroduce the program two and three times over."
 *
 * The Kelly-led program introduction video is retired (docs/retired-media/kelly-introduction/). Then, the same day:
 * "we're going to remove all … still images, and I'll go and put them in another pass another time": every training
 * role introduction is unpublished and no portrait card stands in for one. Characters stay in scenarios, lessons,
 * podcasts and briefs.
 */
import { describe, expect, it, vi } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("NOT FOUND"); }, redirect: (url: string) => { throw new Error("REDIRECT " + url); }, usePathname: () => "/", useRouter: () => ({ push: () => {}, replace: () => {} }), useSearchParams: () => new URLSearchParams() }));

import { INTRODUCTION_RELEASES, introductionUnpublished } from "@/lib/media/training-introductions";

const UNPUBLISHED = [["cultural-humility", "policy-program"], ["psychological-safety", "finance-contracts"], ["psychological-safety", "managers"]] as const;

/**
 * The authoring tool's own scripts in the course's web copy (docs/EQUITY-ANALYSIS-TOOLKIT-WEB-COPY.md): megabytes of
 * packed code that is the same for every course and holds none of this site's addresses. The rest of the copy is read.
 */
const COURSE_TOOL_FILES = join("public", "equity-analysis-toolkit", "lib");

function* files(dir: string): Generator<string> {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".next") continue;
    const path = join(dir, name);
    if (path === COURSE_TOOL_FILES) continue;
    if (statSync(path).isDirectory()) yield* files(path);
    else if (/\.(?:tsx?|mjs|js|json|jsonl|html|txt|vtt|css|md)$/.test(name)) yield path;
  }
}

describe("the retired Kelly program introduction", () => {
  it("is no longer served, and no page, compact page or library resource points to it", () => {
    expect(existsSync("public/videos/introduction")).toBe(false);
    expect(existsSync("components/introduction-video.tsx")).toBe(false);
    expect(existsSync("docs/retired-media/kelly-introduction/lesson.mp4")).toBe(true);
    expect(existsSync("data/kb/resources.jsonl"), "run npm run kb:build first").toBe(true);
    const found: string[] = [];
    for (const root of ["app", "components", "lib", "public", "data"]) for (const path of files(root))
      if (readFileSync(path, "utf8").includes("/videos/introduction")) found.push(path);
    expect(found).toEqual([]);
    expect(readFileSync("scripts/essentials/original-media.json", "utf8")).not.toContain("public/videos/introduction/");
  });
});

describe("training role introductions", () => {
  // Owner, 2026-12-20: "we're going to remove all … still images, and I'll go and put them in another pass."
  it("are all unpublished, with their data kept for the later pass", () => {
    expect(INTRODUCTION_RELEASES).toHaveLength(22);
    expect(INTRODUCTION_RELEASES.filter(r => r.part.ready)).toEqual([]);
    for (const r of INTRODUCTION_RELEASES) expect(introductionUnpublished(r.course, r.version)).toBe(true);
  });

  it("show on no version of any training, as a recording or as a portrait card, and the training is otherwise intact", async () => {
    const { default: TrainingPage } = await import("@/app/trainings/[id]/page");
    const { TRAININGS } = await import("@/lib/trainings/catalog.generated");
    let rendered = 0;
    for (const t of TRAININGS) for (const s of t.simulations) {
      const html = renderToStaticMarkup(await TrainingPage({ params: Promise.resolve({ id: t.id }), searchParams: Promise.resolve({ version: s.version }) }));
      const where = `${t.id}?version=${s.version}`;
      expect(html, where).not.toContain('aria-label="About this version"');
      expect(html, where).not.toContain("version-intro");
      expect(html, where).not.toMatch(/-intro-[a-z-]+\/v\d+\//);
      expect(html, where).toContain("What you will practice");
      expect(html, where).toContain("Your action plan");
      rendered++;
    }
    expect(rendered).toBeGreaterThanOrEqual(22);
    for (const [course, version] of UNPUBLISHED) expect(TRAININGS.find(t => t.id === course)?.simulations.some(s => s.version === version)).toBe(true);
  });
});
