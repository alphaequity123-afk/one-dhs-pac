import { existsSync, readFileSync } from "node:fs";
import { relative } from "node:path";
import { describe, expect, it } from "vitest";
import { browserSources, compileBrowser, compileSource, typecheckBrowser } from "../scripts/browser/build.mjs";

/**
 * The scripts that run in readers' browsers are written in TypeScript under browser/ and served from public/ at the
 * addresses the pages have always used (scripts/browser/build.mjs).
 */
describe("browser scripts in TypeScript", () => {
  const sources = browserSources();
  const served = sources.map(({ output }) => "/" + relative("public", relative(process.cwd(), output)).replaceAll("\\", "/"));

  it("serves every script at the address the pages load", () => {
    expect(served.sort()).toEqual([
      "/ask-voice/capture-worklet.js",
      "/ask-voice/playback-worklet.js",
      "/course-copy/copy.js",
      "/course-copy/scorm.js",
      "/equity-analysis/community.js",
      "/equity-analysis/learning.js",
      "/equity-analysis/listen.js",
      "/equity-analysis/model.js",
      "/equity-analysis/pac.js",
      "/equity-analysis/paths.js",
      "/equity-analysis/purpose.js",
      "/equity-analysis/reader.js",
      "/equity-analysis/safety.js",
      "/equity-analysis/stories.js",
      "/equity-analysis/workspace.js",
      "/equity-toolkit-player-dhs/app.js",
      "/equity-toolkit-player/app.js",
      "/equity-toolkit-player/brief-pages.js",
      "/essentials/app.js",
      "/essentials/guides.js",
      "/slide-player/app.js",
      "/slide-player/engine.js",
      "/slide-player/media.js",
      "/slide-player/saving.js",
      "/slide-player/wording.js",
    ]);
    const pages = [
      readFileSync("public/equity-analysis/index.html", "utf8"),
      readFileSync("public/equity-toolkit-player/index.html", "utf8"),
      // One DHS's copy of the player names its script where the route serves it (app/learn/equity-toolkit/route.ts).
      readFileSync("app/learn/equity-toolkit/route.ts", "utf8"),
      readFileSync("lib/essentials/render.ts", "utf8"),
      readFileSync("components/ask-voice.tsx", "utf8"),
      // A copied course loads its scripts from beside its page (scripts/courses/package/page.ts).
      readFileSync("scripts/courses/package/page.ts", "utf8").replaceAll('"course-copy/', '"/course-copy/'),
      // So does a slide course; the application serves the same files at these addresses (scripts/courses/package/slides.ts).
      readFileSync("scripts/courses/package/slides.ts", "utf8"),
    ].join("\n");
    for (const path of served) expect(pages, path).toContain(`"${path}"`);
  });

  it("type-checks every area with strict settings", () => {
    expect(typecheckBrowser()).toEqual([]);
  });

  it("serves each source with only its types removed", () => {
    expect(() => compileBrowser({ check: true })).not.toThrow();
    for (const { source, output } of sources) {
      const text = readFileSync(source, "utf8");
      const compiled = readFileSync(output, "utf8");
      // Types are replaced by spaces, so every line keeps its length and the browser's line numbers match the source.
      expect(compiled.split("\n").map(line => line.length), source).toEqual(text.split("\n").map(line => line.length));
      expect(compiled, source).toBe(compileSource(text, source));
    }
  });

  it("refuses TypeScript that cannot be removed without rewriting the script", () => {
    expect(() => compileSource("enum Mode { Full, Scan }", "example.ts")).toThrow(/cannot be removed by blanking/);
    expect(compileSource("const a = (b: string): number => b.length as number;", "example.ts")).toBe("const a = (b        )         => b.length          ;");
  });

  it("keeps the compiled files out of the repository", () => {
    const ignored = readFileSync(".gitignore", "utf8").split("\n");
    for (const path of served) {
      expect(ignored, path).toContain("public" + path);
      expect(existsSync("public" + path), path).toBe(true);
    }
  });
});
