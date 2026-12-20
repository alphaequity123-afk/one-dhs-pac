/**
 * Owner decision, December 20, 2026: "for right now, I don't want Kelly as an independent … still image and talk …
 * that to me is like bloat because we don't have to reintroduce the program two and three times over."
 *
 * The Kelly-led program introduction video is retired (docs/retired-media/kelly-introduction/) and Kelly's three
 * still-image role introductions are unpublished. Kelly stays a character in scenarios, lessons and podcasts, and
 * the other nineteen role introductions are unchanged.
 */
import { describe, expect, it, vi } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("NOT FOUND"); }, redirect: (url: string) => { throw new Error("REDIRECT " + url); }, usePathname: () => "/", useRouter: () => ({ push: () => {}, replace: () => {} }), useSearchParams: () => new URLSearchParams() }));

import { INTRODUCTION_RELEASES } from "@/lib/media/training-introductions";

const UNPUBLISHED = [["cultural-humility", "policy-program"], ["psychological-safety", "finance-contracts"], ["psychological-safety", "managers"]] as const;

function* files(dir: string): Generator<string> {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".next") continue;
    const path = join(dir, name);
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

describe("Kelly's still-image role introductions", () => {
  it("are the three unpublished releases; the other nineteen stay published", () => {
    const unpublished = INTRODUCTION_RELEASES.filter(r => !r.part.ready).map(r => [r.course, r.version, r.figure]);
    expect(unpublished).toEqual(UNPUBLISHED.map(([course, version]) => [course, version, "C3"]));
    const published = INTRODUCTION_RELEASES.filter(r => r.part.ready);
    expect(published).toHaveLength(19);
    expect(published.some(r => r.figure === "C3")).toBe(false);
  });

  it.each(UNPUBLISHED)("show no role introduction on %s for %s, and the training is otherwise intact", async (course, version) => {
    const { default: TrainingPage } = await import("@/app/trainings/[id]/page");
    const html = renderToStaticMarkup(await TrainingPage({ params: Promise.resolve({ id: course }), searchParams: Promise.resolve({ version }) }));
    expect(html).not.toContain('aria-label="About this version"');
    expect(html).not.toContain("version-intro");
    expect(html).not.toMatch(/intro-(?:policy-program|finance-contracts|managers)\/v\d+/);
    expect(html).toContain("What you will practice");
    expect(html).toContain("Your action plan");
  });

  it("leaves another role's introduction in place", async () => {
    const { default: TrainingPage } = await import("@/app/trainings/[id]/page");
    const html = renderToStaticMarkup(await TrainingPage({ params: Promise.resolve({ id: "cultural-humility" }), searchParams: Promise.resolve({ version: "supervisors" }) }));
    expect(html).toContain('aria-label="About this version"');
  });
});
