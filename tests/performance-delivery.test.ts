/** Page weight and delivery: what the browser may keep, what a phone is sent, and how search suggestions are bounded. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { NAMED_AFTER_CONTENTS, STATIC_CACHE_RULES, staticCacheHeaders } from "../lib/static-cache";
import { posterUrl, resizedSet, POSTER_WIDTH, POSTER_LARGE_WIDTH } from "../lib/poster-image";
import { buildId } from "../lib/build-id";

vi.mock("server-only", () => ({}));
const services = vi.hoisted(() => ({ retrieve: vi.fn(), postgres: vi.fn((..._args: unknown[]) => ({ tag: Symbol("client") })) }));
vi.mock("@/lib/ask/retrieve", () => ({ retrieve: services.retrieve }));
vi.mock("postgres", () => ({ default: services.postgres }));
vi.mock("../lib/db-identity", () => ({ googleDatabasePassword: async () => "token" }));

const require = createRequire(import.meta.url);
const { pathToRegexp } = require("next/dist/compiled/path-to-regexp") as { pathToRegexp: (source: string) => RegExp };
const cacheFor = (path: string) => STATIC_CACHE_RULES.filter(rule => pathToRegexp(rule.source).test(path)).map(rule => rule.value);
const maxAge = (value: string) => Number(/max-age=(\d+)/.exec(value)?.[1]);

describe("what a browser may keep", () => {
  it("keeps fonts for a month", () => {
    // The last five are the course copy's: the header's font, and the course's own fonts that keep their names from
    // one export to the next (the names are the real ones).
    for (const path of ["/fonts/google-sans-flex/google-sans-flex-latin-opsz-normal.woff2", "/essentials/sans.woff2", "/equity-analysis/sans.woff2", "/equity-analysis-toolkit/dhs/sans.woff2",
      "/equity-analysis-toolkit/lib/fonts/Lato2-Bold.woff", "/equity-analysis-toolkit/lib/fonts/Lato2-Italic.woff", "/equity-analysis-toolkit/lib/fonts/DqY-f7s5fCDS53YK.woff", "/equity-analysis-toolkit/lib/rise/icons.ttf"]) {
      expect(cacheFor(path), path).toHaveLength(1);
      expect(maxAge(cacheFor(path)[0]), path).toBe(30 * 86400);
      expect(cacheFor(path)[0], path).not.toContain("immutable");
    }
  });

  it("keeps pictures, audio and video for a day and may show a stale copy while it fetches a fresh one", () => {
    for (const path of ["/images/home/learn.jpg", "/images/water/01.upscaled-4k.webp", "/essentials/learn-1776.avif", "/essentials/logo-3x.webp", "/equity-analysis/images/l5.webp", "/videos/people-access-culture-hero-720.mp4", "/brief-video/Friday.mp4", "/captions/one-dsd-welcome.vtt", "/audio/a-recording.mp3", "/favicon.ico",
      "/equity-analysis-toolkit/assets/lesson-01.mp3", "/equity-analysis-toolkit/assets/photo-01.jpg", "/equity-analysis-toolkit/assets/diagram.png", "/equity-analysis-toolkit/dhs/logo-2x.webp"]) {
      expect(cacheFor(path), path).toHaveLength(1);
      expect(maxAge(cacheFor(path)[0])).toBe(86400);
      if (path !== "/favicon.ico") expect(cacheFor(path)[0]).toContain("stale-while-revalidate=");
    }
  });

  it("keeps the compact pages' style sheets and scripts for five minutes only, with no stale use", () => {
    for (const path of ["/essentials/style.css", "/essentials/app.js", "/equity-analysis/readings.js", "/equity-analysis/style.css"]) {
      expect(cacheFor(path)).toEqual(["public, max-age=300"]);
    }
  });

  it("marks nothing immutable except the course copy's files that are named after their contents", () => {
    // Every other file keeps its name when it changes, so a browser must come back for it.
    expect(STATIC_CACHE_RULES.filter(rule => rule.value.includes("immutable")).map(rule => rule.value)).toEqual([NAMED_AFTER_CONTENTS]);
    expect(maxAge(NAMED_AFTER_CONTENTS)).toBe(365 * 86400);
    // A font named after its contents is kept for the year like the scripts, and by that one rule only.
    for (const path of ["/equity-analysis-toolkit/lib/dist/25ae1839.js", "/equity-analysis-toolkit/lib/rise/069d6516.js", "/equity-analysis-toolkit/lib/rise/0a1b2c3d.css", "/equity-analysis-toolkit/lib/rise/9aede266.ttf",
      "/equity-analysis-toolkit/lib/rise/bff47411.woff", "/equity-analysis-toolkit/lib/fonts/1a2b3c4d.woff", "/equity-analysis-toolkit/lib/sandbox/5e6f7a8b.js", "/equity-analysis-toolkit/lib/mondrian/0123456789abcdef.js"]) {
      expect(cacheFor(path), path).toEqual([NAMED_AFTER_CONTENTS]);
    }
    // A plain name, a short name, or the same kind of name anywhere else in public/ is not kept that long.
    for (const path of ["/equity-analysis-toolkit/lib/rise/main.js", "/equity-analysis-toolkit/lib/rise/069d651.js", "/equity-analysis-toolkit/lib/rise/069d6516.js.map", "/equity-analysis-toolkit/lib/rise/vendor-069d6516.js",
      "/equity-analysis-toolkit/assets/069d6516.js", "/equity-analysis-toolkit/069d6516.js", "/equity-analysis/lib/rise/069d6516.js", "/essentials/069d6516.js", "/learning/course/lib/rise/069d6516.js", "/lib/rise/069d6516.js"]) {
      for (const value of cacheFor(path)) expect(value, path).not.toContain("immutable");
    }
  });

  it("checks the course copy's page, its course text, the header's style sheet and its downloads every time", () => {
    // These keep their names from one export to the next. With no rule, a corrected course is never mixed with old files.
    for (const path of ["/equity-analysis-toolkit", "/equity-analysis-toolkit/index.html", "/equity-analysis-toolkit/runtime-data.js", "/equity-analysis-toolkit/dhs/course.css", "/equity-analysis-toolkit/lib/sandbox/sandbox.html",
      "/equity-analysis-toolkit/lib/rise/main.js", "/equity-analysis-toolkit/lib/mondrian/entry.js", "/equity-analysis-toolkit/assets/Equity-Analysis-Planning-.docx", "/equity-analysis-toolkit/assets/Equity-Analysis-Planning-S.pdf"]) {
      expect(cacheFor(path), path).toEqual([]);
    }
  });

  it("leaves pages, documents, downloads, the bucket's media and the application's own routes alone", () => {
    for (const path of ["/", "/learn", "/ask", "/r/community-hmong", "/api/ask", "/api/health/index", "/documents/policy.pdf", "/downloads/tool.docx", "/research-readings/a.pdf",
      "/media/assertive-communication/v3/video.mp4", "/_next/static/chunks/a.js", "/_next/image", "/learning/course/index.html", "/essentials/learn", "/dsd-equity-practice.html", "/recording-file/policy"]) {
      expect(cacheFor(path), path).toEqual([]);
    }
  });

  it("covers every font, picture and compact-page asset that exists in public/", () => {
    for (const path of ["/fonts/google-sans-flex/google-sans-flex-latin-opsz-normal.woff2", "/essentials/style.css", "/essentials/app.js", "/images/dhs-logo.png"]) {
      expect(existsSync(new URL(`../public${path}`, import.meta.url)), path).toBe(true);
      expect(cacheFor(path).length, path).toBe(1);
    }
  });

  it("is wired into the application's configuration", () => {
    const config = readFileSync(new URL("../next.config.ts", import.meta.url), "utf8");
    expect(config).toMatch(/async headers\(\) \{\s+return \[\.\.\.securityHeaders\(\), \.\.\.staticCacheHeaders\(\)\];/);
    expect(staticCacheHeaders()).toHaveLength(STATIC_CACHE_RULES.length);
    expect(staticCacheHeaders()[0].headers).toEqual([{ key: "Cache-Control", value: STATIC_CACHE_RULES[0].value }]);
  });
});

describe("what a phone is sent for the landing picture", () => {
  it("asks the image resizer for 1200 pixels, with the full size on offer to large screens", () => {
    expect(posterUrl("/images/home/people-access-culture-hero-team-4k.jpg")).toBe("/_next/image?url=%2Fimages%2Fhome%2Fpeople-access-culture-hero-team-4k.jpg&w=1200&q=75");
    expect(POSTER_WIDTH).toBe(1200);
    expect(posterUrl("/images/a.jpg", POSTER_LARGE_WIDTH)).toContain("&w=3840&");
    expect(resizedSet("/images/a.jpg")).toBe("/_next/image?url=%2Fimages%2Fa.jpg&w=640&q=75 640w, /_next/image?url=%2Fimages%2Fa.jpg&w=1200&q=75 1200w, /_next/image?url=%2Fimages%2Fa.jpg&w=1920&q=75 1920w, /_next/image?url=%2Fimages%2Fa.jpg&w=3840&q=75 3840w");
  });

  // One DSD shows the picture as its welcome video's still; One DHS shows it as a picture (tests/essentials.test.ts).
  it.skipIf(!existsSync(new URL("../components/dsd-welcome-video.tsx", import.meta.url)))("upgrades the welcome video's still on a large screen only", () => {
    const component = readFileSync(new URL("../components/dsd-welcome-video.tsx", import.meta.url), "utf8");
    expect(component).toContain("useState(posterUrl(STILL))");
    expect(component).toContain("window.innerWidth * window.devicePixelRatio > POSTER_LARGE_FROM");
    expect(component).not.toContain('poster="/images/');
    const script = readFileSync(new URL("../public/essentials/app.js", import.meta.url), "utf8");
    expect(script).toContain('document.querySelectorAll("video[data-poster-large]")');
  });

  it("uses a width and quality the image resizer accepts, and the approved picture itself", () => {
    const config = readFileSync(new URL("../next.config.ts", import.meta.url), "utf8");
    expect(config).toContain("qualities: [75, 90]");
    // 1200 and 3840 are in Next.js's default device sizes; the configuration does not replace them.
    expect(config).not.toContain("deviceSizes");
    expect(existsSync(new URL("../public/images/home/people-access-culture-hero-team-4k.jpg", import.meta.url))).toBe(true);
  });
});

describe("the build identifier", () => {
  beforeEach(() => { vi.unstubAllEnvs(); });
  it("prefers the Cloud Run revision, then the Railway commit, then the commit recorded at build", () => {
    vi.stubEnv("K_REVISION", ""); vi.stubEnv("RAILWAY_GIT_COMMIT_SHA", ""); vi.stubEnv("PAC_BUILD_SHA", "");
    expect(buildId()).toBe("unknown");
    vi.stubEnv("PAC_BUILD_SHA", "abc123def456"); expect(buildId()).toBe("abc123def456");
    vi.stubEnv("RAILWAY_GIT_COMMIT_SHA", "9f8e7d6c5b4a"); expect(buildId()).toBe("9f8e7d6c5b4a");
    vi.stubEnv("K_REVISION", "one-dhs-2027-00007-xyz"); expect(buildId()).toBe("one-dhs-2027-00007-xyz");
    vi.stubEnv("K_REVISION", "bad value <script>"); expect(buildId()).toBe("badvaluescript");
  });
});

describe("search suggestions", () => {
  const hit = (n: number) => ({ resourceId: `r${n}`, slug: `source-${n}`, title: `Source ${n}`, parentTitle: null, content: "Text ".repeat(100) });
  const load = async () => { vi.resetModules(); vi.doMock("@/lib/db", () => ({ databaseConfigured: () => true })); return (await import("../app/api/search/route")).GET; };
  beforeEach(() => { services.retrieve.mockReset(); vi.spyOn(console, "warn").mockImplementation(() => {}); });

  it("returns up to eight results and lets the browser keep them for a minute", async () => {
    services.retrieve.mockResolvedValue({ passages: Array.from({ length: 12 }, (_, i) => hit(i)) });
    const GET = await load();
    const response = await GET(new Request("http://test.local/api/search?q=equity"));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, max-age=60");
    const body = await response.json();
    expect(body.results).toHaveLength(8);
    expect(body.results[0]).toEqual({ id: "source-0", title: "Source 0", href: "/r/source-0", excerpt: expect.any(String) });
    expect(body.results[0].excerpt.length).toBeLessThanOrEqual(240);
  });

  it("answers the same words from memory for a minute, whatever cookies the request carries", async () => {
    services.retrieve.mockResolvedValue({ passages: [hit(1)] });
    const GET = await load();
    await GET(new Request("http://test.local/api/search?q=Equity%20analysis"));
    const again = await GET(new Request("http://test.local/api/search?q=%20equity%20%20ANALYSIS", { headers: { cookie: "job-family=supervisors; pac_owner=secret" } }));
    expect((await again.json()).results).toHaveLength(1);
    expect(services.retrieve).toHaveBeenCalledTimes(1);
    // The search itself never receives a cookie, role or family.
    expect(services.retrieve.mock.calls[0][1]).toEqual({ limit: 40, semantic: false, keywordMode: "all" });
    await GET(new Request("http://test.local/api/search?q=something%20else"));
    expect(services.retrieve).toHaveBeenCalledTimes(2);
  });

  it("tells the person plainly when the search takes too long, and does not keep that reply", async () => {
    vi.useFakeTimers();
    try {
      services.retrieve.mockReturnValue(new Promise(() => {}));
      const GET = await load();
      const pending = GET(new Request("http://test.local/api/search?q=equity"));
      await vi.advanceTimersByTimeAsync(4100);
      const response = await pending;
      expect(response.status).toBe(503);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect((await response.json()).error).toBe("Search is taking longer than usual. Please try again in a moment, or browse the Library.");
      services.retrieve.mockResolvedValue({ passages: [hit(1)] });
      expect((await GET(new Request("http://test.local/api/search?q=equity"))).status).toBe(200);
    } finally { vi.useRealTimers(); }
  });

  it("treats a statement the database stopped as taking too long, and any other failure as could not finish", async () => {
    const GET = await load();
    services.retrieve.mockRejectedValue(Object.assign(new Error("canceling statement due to statement timeout"), { code: "57014" }));
    expect((await (await GET(new Request("http://test.local/api/search?q=one"))).json()).error).toContain("taking longer than usual");
    services.retrieve.mockRejectedValue(new Error("boom"));
    expect((await (await GET(new Request("http://test.local/api/search?q=two"))).json()).error).toBe("Search could not finish. Please try again.");
  });

  it("returns nothing for fewer than two characters without searching", async () => {
    const GET = await load();
    expect(await (await GET(new Request("http://test.local/api/search?q=a"))).json()).toEqual({ results: [] });
    expect(services.retrieve).not.toHaveBeenCalled();
  });
});

describe("database connections", () => {
  beforeEach(() => { vi.resetModules(); vi.doUnmock("@/lib/db"); services.postgres.mockClear(); vi.unstubAllEnvs(); vi.stubEnv("DATABASE_URL", "postgres://app@db.internal/kb"); });

  it("gives work a person is waiting on its own few connections with a statement limit, and leaves the rest as it was", async () => {
    const { sql } = await import("../lib/db");
    const { withInteractiveDb } = await import("../lib/db-interactive");
    const ordinary = sql();
    expect(services.postgres).toHaveBeenCalledTimes(1);
    expect(services.postgres.mock.calls[0][1]).toMatchObject({ max: 5, idle_timeout: 20, prepare: false, ssl: "require" });
    expect(services.postgres.mock.calls[0][1]).not.toHaveProperty("connection");
    const limited = await withInteractiveDb(async () => sql());
    expect(limited).not.toBe(ordinary);
    expect(services.postgres.mock.calls[1][1]).toMatchObject({ max: 4, prepare: false, connect_timeout: 10, connection: { statement_timeout: 10_000 } });
    // Each kind is opened once and reused.
    expect(await withInteractiveDb(async () => sql())).toBe(limited);
    expect(sql()).toBe(ordinary);
    expect(services.postgres).toHaveBeenCalledTimes(2);
  });

  it("uses the ordinary connections when the limit is switched off", async () => {
    vi.stubEnv("ASK_DB_TIMEOUT_MS", "0");
    const { sql } = await import("../lib/db");
    const { withInteractiveDb } = await import("../lib/db-interactive");
    expect(await withInteractiveDb(async () => sql())).toBe(sql());
    expect(services.postgres).toHaveBeenCalledTimes(1);
  });

  it("does not limit the maintenance scripts, which open their own connections", () => {
    for (const script of ["scripts/kb/load.ts", "scripts/kb/embed-missing.ts", "scripts/db/migrate.ts", "scripts/deploy-prepare.ts"]) {
      const source = readFileSync(new URL(`../${script}`, import.meta.url), "utf8");
      expect(source, script).toContain('from "postgres"');
      expect(source, script).not.toMatch(/lib\/db(\.ts)?"/);
      expect(source, script).not.toContain("statement_timeout");
    }
  });
});
