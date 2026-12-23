import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { proxy } from "@/proxy";
import { suppliedByOriginal } from "@/lib/dsd-zone";
import { addStyle, isOriginalPage, originalOrigin, wantsOriginalPage } from "@/lib/original-pages";

const LINK = '<link rel="stylesheet" href="/dhs-style/original.css"/>';
const PAGE = { accept: "text/html,application/xhtml+xml", "sec-fetch-dest": "document" };
const SAMPLES = ["/consultant", "/consultant/toolkit", "/consultant/queue/a-1", "/consultant/resources/new", "/consultant/workforce/adsa", "/one-dsd-team",
  "/equity-workspace", "/equity-workspace/policy-analyzer", "/equity-workspace/toolkit", "/team-space", "/one-dsd/team/workspace",
  "/one-dsd/team/resource-selections", "/embedded-tools/ask", "/embedded-tools/search", "/ask/study", "/home", "/program/reflection", "/growth",
  "/growth/leadership", "/domains", "/domains/workforce", "/areas/work/workforce_equity", "/equity-policy/analysis", "/equity-policy/analysis/x",
  "/support/request", "/support/track", "/learn/self-directed"];

let upstream: ReturnType<typeof vi.fn>;
const open = (path: string, headers: Record<string, string> = PAGE, method = "GET") =>
  proxy(new NextRequest(`https://copy.example${path}`, { method, headers: { host: "copy.example", ...headers } }));
const html = (body: string, init: ResponseInit = {}) =>
  new Response(body, { ...init, headers: { "content-type": "text/html; charset=utf-8", ...(init.headers as Record<string, string>) } });

beforeEach(() => {
  vi.stubEnv("REVIEW_COPY", "1");
  vi.stubEnv("ZONE_AUTH", "");
  vi.stubEnv("PAC_FORWARD_ORIGIN", "");
  vi.stubEnv("DHS_DSD_ZONE_ORIGIN", "https://original.example");
  upstream = vi.fn(async () => html("<html><head><title>x</title></head><body>&lt;/head&gt; </head></body></html>"));
  vi.stubGlobal("fetch", upstream);
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("the original application's pages on a review copy", () => {
  it("adds one style sheet and leaves the rest of the page alone", async () => {
    const response = await open("/consultant/toolkit?case=1", { ...PAGE, cookie: "pac_dsd_owner=abc" });
    expect(await response.text()).toBe(`<html><head><title>x</title>${LINK}</head><body>&lt;/head&gt; </head></body></html>`);
    const [address, init] = upstream.mock.calls[0] as [URL, RequestInit];
    const sent = init.headers as Headers;
    expect(String(address)).toBe("https://original.example/consultant/toolkit?case=1");
    expect(init.redirect).toBe("manual");
    expect(init.method ?? "GET").toBe("GET");
    expect(sent.get("cookie")).toBe("pac_dsd_owner=abc");
    expect(sent.get("x-one-dsd-front-door")).toBe("1");
    expect(sent.get("x-forwarded-host")).toBe("copy.example");
    expect(sent.has("host")).toBe(false);
  });

  it("keeps status, cookies and the security policy", async () => {
    const headers = new Headers({ "content-type": "text/html; charset=utf-8", "content-security-policy": "script-src 'nonce-abc'", "x-frame-options": "DENY", "cache-control": "private, no-store", etag: '"old"', "content-length": "26" });
    headers.append("set-cookie", "a=1; Path=/; HttpOnly"); headers.append("set-cookie", "b=2; Path=/");
    upstream.mockResolvedValueOnce(new Response("<head></head><p>Not here</p>", { status: 404, headers }));
    const response = await open("/consultant/queue/none");
    expect(response.status).toBe(404);
    expect(response.headers.get("content-security-policy")).toBe("script-src 'nonce-abc'");
    expect(response.headers.get("content-security-policy-report-only")).toContain("default-src 'self'");
    expect(response.headers.get("x-frame-options")).toBe("DENY");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.getSetCookie()).toEqual(["a=1; Path=/; HttpOnly", "b=2; Path=/"]);
    // The page is longer than it was, so its old length and fingerprint do not go with it.
    expect(response.headers.has("etag")).toBe(false);
    expect(response.headers.has("content-length")).toBe(false);
  });

  it("passes redirects on, on this site and to others", async () => {
    upstream.mockResolvedValueOnce(new Response(null, { status: 307, headers: { location: "/learning/self-directed/index.html?course=F01" } }));
    const here = await open("/learn/self-directed?course=F01");
    expect([here.status, here.headers.get("location")]).toEqual([307, "https://copy.example/learning/self-directed/index.html?course=F01"]);
    upstream.mockResolvedValueOnce(new Response(null, { status: 308, headers: { location: "https://mn.gov/dhs/" } }));
    const away = await open("/domains");
    expect([away.status, away.headers.get("location")]).toEqual([308, "https://mn.gov/dhs/"]);
  });

  it("leaves an answer that is not a page untouched", async () => {
    upstream.mockResolvedValueOnce(new Response('{"text":"</head>"}', { headers: { "content-type": "application/json", etag: '"keep"' } }));
    const response = await open("/consultant/data");
    expect(await response.text()).toBe('{"text":"</head>"}');
    expect(response.headers.get("etag")).toBe('"keep"');
  });

  it("answers the older header's Ask and Search frames too", async () => {
    expect(await (await open("/embedded-tools/search", { ...PAGE, "sec-fetch-dest": "iframe" })).text()).toContain(LINK);
  });

  it("leaves page data, other files, other pages and submissions to the ways they already go", async () => {
    await open("/consultant/toolkit", { accept: "*/*", "sec-fetch-dest": "empty" });
    await open("/consultant/toolkit", { ...PAGE, rsc: "1" });
    await open("/consultant/toolkit", PAGE, "HEAD");
    await open("/api/consultant/session");
    await open("/one-dsd/team");
    await open("/program/model");
    const sent = await open("/consultant/toolkit", PAGE, "POST");
    expect(sent.status).toBe(403);
    expect((await open("/api/consultant/login", PAGE, "POST")).status).toBe(403);
    expect(upstream).not.toHaveBeenCalled();
  });

  it("falls back to the ordinary way when the page cannot be fetched", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    upstream.mockRejectedValueOnce(new Error("no connection"));
    const response = await open("/home");
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("changes nothing on an ordinary deployment", async () => {
    vi.stubEnv("REVIEW_COPY", "");
    for (const path of SAMPLES) expect((await open(path)).headers.get("x-middleware-next"), path).toBe("1");
    expect(upstream).not.toHaveBeenCalled();
  });
});

describe("which addresses", () => {
  it("are all still supplied by the original application", () => {
    for (const path of SAMPLES) { expect(isOriginalPage(path), path).toBe(true); expect(suppliedByOriginal(path), path).toBe(true); }
  });

  it("have no page, route or redirect in this application", async () => {
    const routes: RegExp[] = [];
    const walk = (dir: string, path: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (entry.isDirectory()) walk(join(dir, entry.name), /^\(.*\)$/.test(entry.name) ? path : `${path}/${entry.name}`);
        else if (/^(page|route)\.tsx?$/.test(entry.name)) routes.push(new RegExp("^" + path.replace(/\[\.\.\.\w+\]/g, ".+").replace(/\[\w+\]/g, "[^/]+") + "$"));
      }
    };
    walk("app", "");
    const { default: config } = await import("../next.config");
    // @ts-expect-error Next.js's own matcher for these rules has no type declarations.
    const { pathToRegexp } = await import("next/dist/compiled/path-to-regexp");
    const redirects: RegExp[] = (await config.redirects!()).filter(rule => !rule.has).map(rule => pathToRegexp(rule.source, [], { strict: true }));
    for (const path of SAMPLES) expect([...routes, ...redirects].filter(rule => rule.test(path)).map(String), path).toEqual([]);
  });

  it("need a usable origin that is not this site", () => {
    const from = (DHS_DSD_ZONE_ORIGIN: string) => originalOrigin(["copy.example", null], { DHS_DSD_ZONE_ORIGIN } as unknown as NodeJS.ProcessEnv);
    expect(from("https://original.example")).toBe("https://original.example");
    expect(from("http://127.0.0.1:8940")).toBe("http://127.0.0.1:8940");
    for (const bad of ["", "nonsense", "http://original.example", "https://a:b@original.example", "https://original.example/x", "https://copy.example"]) expect(from(bad), bad).toBeUndefined();
  });

  it("are asked for by a browser opening a page", () => {
    expect(wantsOriginalPage("GET", "/home", new Headers({ accept: "text/html" }))).toBe(true);
    expect(wantsOriginalPage("GET", "/home/", new Headers(PAGE))).toBe(true);
    expect(wantsOriginalPage("GET", "/home", new Headers({ accept: "text/html", "sec-fetch-dest": "image" }))).toBe(false);
    expect(wantsOriginalPage("GET", "/home", new Headers())).toBe(false);
  });
});

describe("adding the style sheet", () => {
  const through = async (pieces: Uint8Array[]) => {
    const source = new ReadableStream<Uint8Array>({ start(c) { pieces.forEach(p => c.enqueue(p)); c.close(); } });
    return new Response(source.pipeThrough(addStyle("/a.css"))).text();
  };
  const page = "<head><title>Café, नमस्ते</title></head><body>é</body>";

  it("works however the page is cut into pieces", async () => {
    const bytes = new TextEncoder().encode(page);
    for (const size of [1, 2, 3, 5, 7, 11, 1000]) {
      const pieces = Array.from({ length: Math.ceil(bytes.length / size) }, (_, i) => bytes.slice(i * size, (i + 1) * size));
      expect(await through(pieces), String(size)).toBe(page.replace("</head>", '<link rel="stylesheet" href="/a.css"/></head>'));
    }
  });

  it("leaves a page without a head as it was", async () => {
    expect(await through([new TextEncoder().encode("<p>short</p>"), new TextEncoder().encode("</hea")])).toBe("<p>short</p></hea");
  });
});

describe("the style sheets", () => {
  it("bring in the shared look, their own rules first", () => {
    for (const [file, layer] of [["original", "dhs-original"], ["standalone", "dhs-standalone"]]) {
      const sheet = readFileSync(`public/dhs-style/${file}.css`, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").trim();
      expect(sheet.startsWith(`@layer ${layer}, dhs-style;\n@import url("/dhs-style/theme.css");`), file).toBe(true);
    }
    // An @import counts only before every other rule.
    expect(readFileSync("public/standalone-shell.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "").trim().startsWith('@import url("/dhs-style/standalone.css");')).toBe(true);
  });
});
