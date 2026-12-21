import { describe, expect, it } from "vitest";
import { assetKind, contentTypeFits, extractLinks, percentile, redirectLoop, renderSummary, type Report } from "../scripts/live-health/lib.ts";
import { FAMILY_CAP, SKIP, START_PATHS } from "../scripts/smoke/crawl-scope.mjs";

describe("live health check helpers", () => {
  it("knows which addresses are files and what kind", () => {
    expect(assetKind("/audio/kelly-readings/racism-capstone.mp3")).toBe("audio");
    expect(assetKind("/brief-video/What-Happens-Next.mp4")).toBe("video");
    expect(assetKind("/captions/intro.vtt")).toBe("captions");
    expect(assetKind("/downloads/guide.pdf?v=2")).toBe("document");
    expect(assetKind("/_next/image?url=%2Fimages%2Fa.jpg&w=1200&q=75")).toBe("image");
    expect(assetKind("/learn/leadership")).toBeNull();
  });

  it("accepts the content types a browser plays or opens, and rejects the rest", () => {
    expect(contentTypeFits("/a.mp3", "audio/mpeg")).toBe(true);
    expect(contentTypeFits("/a.mp3", "text/html; charset=utf-8")).toBe(false);
    expect(contentTypeFits("/a.webm", "audio/webm")).toBe(true);
    expect(contentTypeFits("/a.vtt", "text/vtt; charset=utf-8")).toBe(true);
    expect(contentTypeFits("/a.vtt", "text/plain")).toBe(false);
    expect(contentTypeFits("/a.pdf", "application/pdf")).toBe(true);
    expect(contentTypeFits("/a.docx", "application/octet-stream")).toBe(false);
    expect(contentTypeFits("/a.png", null)).toBe(false);
  });

  it("reads same-site pages and files out of a page, resolving relative links", () => {
    const html = `<link rel="stylesheet" href="/_next/static/a.css"><link rel="icon" href="/favicon.ico">
      <a href="/learn">Learn</a><a href="lesson-two#top">Next</a><a href="https://example.org/x">Out</a><a href="mailto:a@b.c">Mail</a>
      <img src="/images/a.webp" srcset="/images/a-1x.webp 1x, /images/a-2x.webp 2x"><video poster="/p.jpg"><track src="/c.vtt"></video>
      <a href="/files/guide.pdf">Guide</a><script src="/_next/static/chunks/a.js"></script><a href="/data.json">Data</a>`;
    const { pages, assets } = extractLinks(html, "https://site.test/learn/course/");
    expect(pages.sort()).toEqual(["/learn", "/learn/course/lesson-two"]);
    expect(assets.sort()).toEqual(["/c.vtt", "/favicon.ico", "/files/guide.pdf", "/images/a-1x.webp", "/images/a-2x.webp", "/images/a.webp", "/p.jpg"]);
  });

  it("measures percentiles by nearest rank and spots redirect loops", () => {
    expect(percentile([100, 200, 300, 400, 5000], 0.95)).toBe(5000);
    expect(percentile([100, 200, 300, 400, 5000], 0.5)).toBe(300);
    expect(percentile([], 0.95)).toBe(0);
    expect(redirectLoop(["/a", "/b", "/a"])).toBe(true);
    expect(redirectLoop(["/a", "/b"])).toBe(false);
  });

  it("writes a short summary that lists problems first", () => {
    const report: Report = {
      site: "dsd.peopleaccessculture.com", base: "https://dsd.peopleaccessculture.com", unit: "dsd", build: "abcdef1234",
      startedAt: "2026-12-22T08:17:00.000Z", finishedAt: "2026-12-22T08:30:00.000Z",
      checked: { Index: 1, Crawl: 400 }, notes: { Crawl: "2 redirects followed" },
      failures: [{ section: "Crawl", target: "/learn/x", detail: "answered 404 (linked from /learn)" }],
      warnings: [{ section: "Crawl", target: "/r/out", detail: "sends people to another site" }],
    };
    const text = renderSummary(report, { runUrl: "https://github.com/run/1" });
    expect(text).toContain("❌ Live health check: dsd.peopleaccessculture.com");
    expect(text).toContain("1 problem found");
    expect(text).toContain("| Crawl | 400 | **1** | 2 redirects followed |");
    expect(text.indexOf("**Problems**")).toBeLessThan(text.indexOf("**Worth a look"));
    expect(text).not.toMatch(/\bIT\b/);
  });

  it("shares one crawl scope with the health crawl", () => {
    expect(START_PATHS).toContain("/site-map");
    expect(SKIP.some(re => re.test("/api/ask"))).toBe(true);
    expect(FAMILY_CAP.every(([re, cap]) => re instanceof RegExp && cap >= 0)).toBe(true);
  });
});
