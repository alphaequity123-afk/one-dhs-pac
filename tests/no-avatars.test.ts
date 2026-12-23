import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Owner, 2026-12-23: no Kelly, John or other standing figures anywhere, and no videos of voices over cards. Photographs
 * and photo cards stay. The silent home-page photograph in motion (hero-motion) is a hero image, not a recording.
 */
const files = (dir: string): string[] => readdirSync(dir).flatMap(name => {
  const path = join(dir, name);
  return statSync(path).isDirectory() ? files(path) : /\.(tsx?|js|html|css)$/.test(name) ? [path] : [];
});
const shown = ["app", "components", "browser", "public/essentials", "public/equity-analysis", "public/equity-toolkit-player"].filter(dir => existsSync(dir)).flatMap(files);
/** The shared players keep a video branch that no page asks for. */
const PLAYERS = new Set(["components/course-player.tsx", "components/clas-curriculum/media-player.tsx", "components/reference/reference-page.tsx", "components/hero-motion.tsx"]);

describe("no avatars and no voices-over-cards videos", () => {
  it("shows no standing guide figure", () => {
    for (const file of shown) expect(readFileSync(file, "utf8"), file).not.toMatch(/images\/learning-guides|leading-others\/guides/);
  });
  it("puts no video on a page", () => {
    for (const file of shown) if (!PLAYERS.has(file)) expect(readFileSync(file, "utf8").replace(/\/\*[^]*?\*\/|\/\/.*/g, ""), file).not.toMatch(/<video[\s>]|\.mp4["'`]/);
    for (const file of files("app").filter(f => f.endsWith(".tsx"))) expect(readFileSync(file, "utf8"), file).not.toMatch(/kind="video"|<CoursePlayer/);
    expect(JSON.stringify(readdirSync("data/reference-pages", { recursive: true }).filter(f => String(f).endsWith(".json")).map(f => readFileSync(join("data/reference-pages", String(f)), "utf8")))).not.toContain('kind\\":\\"video');
  });
});
