import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ONE_DSD_ONLY, publicFile, stagePublic } from "../scripts/units/public.mjs";

/**
 * One branch builds both applications (docs/ONE-CODEBASE.md, section 7). These checks keep what belongs to one of them
 * from reaching the other: pages and handlers by their file ending, and public files by scripts/units/public.mjs.
 */
afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

const walk = (dir: string): string[] => readdirSync(dir).flatMap(name => {
  const path = join(dir, name);
  return statSync(path).isDirectory() ? walk(path) : [path.replaceAll("\\", "/")];
});

describe("pages only One DSD has", () => {
  it("are the ones named .dsd", () => {
    expect(walk("app").filter(file => /\.(?:dsd|dhs)\.tsx?$/.test(file)).sort()).toEqual([
      "app/api/toolkit-voice/route.dsd.ts",
      "app/learn/community-stories/route.dsd.ts",
      "app/learn/equity-in-practice/course/[lesson]/page.dsd.tsx",
      "app/learn/equity-in-practice/course/page.dsd.tsx",
    ]);
  });
  it.each([["dsd", true], ["dhs", false]] as const)("are built for %s: %s", async (unit, built) => {
    vi.stubEnv("PAC_UNIT", unit);
    vi.resetModules();
    const { default: config } = await import("../next.config");
    expect(config.pageExtensions?.slice(0, 4)).toEqual(["tsx", "ts", "jsx", "js"]);
    expect(config.pageExtensions?.includes("dsd.tsx")).toBe(built);
    expect(config.pageExtensions?.includes("dsd.ts")).toBe(built);
  });
});

describe("public files", () => {
  it("lists only files that exist as One DSD's own", () => {
    // rise.js is compiled from browser/ before the tests and the build.
    for (const entry of ONE_DSD_ONLY) {
      expect(existsSync(join("public", entry)), entry).toBe(true);
      expect(statSync(join("public", entry)).isDirectory(), entry).toBe(entry.endsWith("/"));
    }
  });
  it("answers each application with its own version", () => {
    const text = (path: string, unit: "dsd" | "dhs") => readFileSync(publicFile(path, unit)!, "utf8");
    expect(publicFile("equity-toolkit-player/style.css", "dsd")).toMatch(/public[\\/]equity-toolkit-player/);
    expect(publicFile("equity-toolkit-player/style.css", "dhs")).toMatch(/public-dhs[\\/]equity-toolkit-player/);
    expect(text("equity-toolkit-player/app.js", "dsd")).toContain("RISE_COURSE");
    expect(text("equity-toolkit-player/app.js", "dhs")).not.toContain("RISE_COURSE");
    for (const path of ["favicon.ico", "captions/one-dsd-welcome.vtt", "dsd-equity-practice.html", "brief-video/booking.mp4", "equity-analysis/index.html", "equity-toolkit-player/photos/lesson-01-960.webp"]) {
      expect(publicFile(path, "dsd"), path).not.toBeNull();
      expect(publicFile(path, "dhs"), path).toBeNull();
    }
    for (const path of ["brief-video/notice.mp4", "equity-toolkit-player/images/l1.webp"]) {
      expect(publicFile(path, "dsd"), path).toBeNull();
      expect(publicFile(path, "dhs"), path).not.toBeNull();
    }
  });
  it("stages a folder with nothing of the other application's, whatever was there before", () => {
    const base = mkdtempSync(join(tmpdir(), "one-line-"));
    try {
      const put = (path: string, text: string) => { mkdirSync(dirname(join(base, path)), { recursive: true }); writeFileSync(join(base, path), text); };
      put("public/essentials/style.css", "shared");
      put("public/equity-toolkit-player/style.css", "dsd");
      put("public/equity-analysis/index.html", "dsd");
      put("public/favicon.ico", "dsd");
      put("public-dhs/equity-toolkit-player/style.css", "dhs");
      put("public-dhs/brief-video/notice.mp4", "dhs");
      const staged = (unit: "dsd" | "dhs") => {
        put("out/equity-analysis/left-over.js", "from tracing");
        stagePublic(join(base, "out"), unit, base);
        return Object.fromEntries(walk(join(base, "out")).map(file => [file.slice(join(base, "out").length + 1), readFileSync(file, "utf8")]).sort());
      };
      expect(staged("dsd")).toEqual({ "equity-analysis/index.html": "dsd", "equity-toolkit-player/style.css": "dsd", "essentials/style.css": "shared", "favicon.ico": "dsd" });
      expect(staged("dhs")).toEqual({ "brief-video/notice.mp4": "dhs", "equity-toolkit-player/style.css": "dhs", "essentials/style.css": "shared" });
    } finally {
      rmSync(base, { recursive: true, force: true });
    }
  });
});
