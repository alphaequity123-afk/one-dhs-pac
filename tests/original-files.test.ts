import { afterEach, describe, expect, it, vi } from "vitest";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { GET, HEAD } from "../app/original-files/[...path]/route";
import { GET as recordingGET } from "../app/recording-file/[id]/route";
import { recordings } from "../lib/media/protected-recordings";
import { signedRequest } from "../lib/media/bucket";
import {
  boundedRange,
  cacheControlFor,
  MOVED_FILES,
  MOVED_FOLDERS,
  originalFileKey,
  originalFileRewrites,
  PART_BYTES,
} from "../lib/media/original-files";
import { selfDirectedRedirects } from "../lib/media/self-directed";

type Entry = [string, number, string, number?, string?];
const inventory = JSON.parse(readFileSync("data/media/original-files.json", "utf8")) as { files: Entry[] };
const listed = new Map(inventory.files.map(entry => [entry[0], entry]));

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
function bucket() {
  vi.stubEnv("MEDIA_BUCKET_ENDPOINT", "https://storage.example.com");
  vi.stubEnv("MEDIA_BUCKET_NAME", "course-media");
  vi.stubEnv("MEDIA_BUCKET_ACCESS_KEY_ID", "AKIDEXAMPLE");
  vi.stubEnv("MEDIA_BUCKET_SECRET_ACCESS_KEY", "secret");
}
function noBucket() {
  for (const name of ["MEDIA_BUCKET_ENDPOINT", "MEDIA_BUCKET_NAME", "MEDIA_BUCKET_ACCESS_KEY_ID", "MEDIA_BUCKET_SECRET_ACCESS_KEY"]) vi.stubEnv(name, "");
}
const call = (handler: typeof GET, address: string, init?: RequestInit) =>
  handler(new Request("https://example.org/original-files" + address, init), { params: Promise.resolve({ path: address.slice(1).split("/").map(decodeURIComponent) }) });

describe("addresses that moved from the original application", () => {
  it("accepts the moved folders and files and nothing else", () => {
    expect(originalFileKey("/toolkit-work/index.html")).toBe("original/toolkit-work/index.html");
    expect(originalFileKey("/images/course-61/cover-huddle.jpg")).toBe("original/images/course-61/cover-huddle.jpg");
    expect(originalFileKey("/learning/self-directed/courses/One DSD - F01 - Intercultural Competence.pptx"))
      .toBe("original/learning/self-directed/courses/One DSD - F01 - Intercultural Competence.pptx");
    expect(originalFileKey("/standalone-shell.js")).toBe("original/standalone-shell.js");
    for (const address of ["/toolkit-work/", "/toolkit-work", "/images/course-61/", "/images/community-collection/a.jpg",
      "/learning/course-media/a.mp4", "/learning/geffen-read-aloud/courses/self-directed-A21.json", "/images/dhs-logo.png",
      "/toolkit-work/../secret", "/toolkit-work/./a", "/toolkit-work//a", "/toolkit-work/a\\b", "/learning/self-directed/a\u0000b", "toolkit-work/a"])
      expect(originalFileKey(address), address).toBeNull();
  });

  it("rewrites every moved folder and file to the route, after this application's own files", () => {
    const rules = originalFileRewrites();
    expect(rules.map(r => r.source)).toEqual([...MOVED_FOLDERS.map(f => f + ":path+"), "/images/:folder(course-[a-z0-9-]+)/:path+", ...MOVED_FILES]);
    for (const rule of rules) expect(rule.destination.startsWith("/original-files/")).toBe(true);
    const config = readFileSync("next.config.ts", "utf8");
    expect(config).toMatch(/afterFiles: \[\.\.\.originalFileRewrites\(\), \.\.\.zone\.afterFiles\]/);
  });

  it("lists every copied file once, with a size and fingerprint", () => {
    expect(inventory.files.length).toBe(8351);
    expect(listed.size).toBe(inventory.files.length);
    for (const [address, bytes, sha256, servedBytes, servedSha256] of inventory.files) {
      expect(address.startsWith("/")).toBe(false);
      expect(bytes).toBeGreaterThanOrEqual(0);
      expect(sha256).toMatch(/^[0-9a-f]{64}$/);
      if (servedBytes !== undefined) expect(servedSha256).toMatch(/^[0-9a-f]{64}$/);
    }
    const served = inventory.files.filter(([address]) => originalFileKey("/" + address));
    // Steps 3, 4, 9 and 10 addresses answered from the bucket today; the rest wait for their own steps.
    expect(served.length).toBe(6795);
    expect(served.filter(([a]) => /^learning\/(clas|intercultural)-curriculum\//.test(a)).length).toBe(132);
    expect(served.filter(([a]) => a.startsWith("audio/learning-examples/")).length).toBe(25);
    expect(served.filter(([a]) => a.startsWith("library/")).length).toBe(42);
    expect(served.filter(([a]) => a.startsWith("learning/self-directed/")).length).toBe(4898);
  });

  it("holds every course the player lists, with its slides and data", () => {
    const players = inventory.files.filter(([a]) => /^learning\/self-directed\/courses\/.+\.pptx$/.test(a));
    expect(players.length).toBe(72);
    expect(listed.has("learning/self-directed/index.html")).toBe(true);
    expect(listed.has("learning/self-directed/covers/index.json")).toBe(true);
  });

  it("answers every media address the 2027 pages link to", () => {
    const pattern = /\/(?:images\/(?:covers|lessons|course-[a-z0-9-]+)|videos\/equity-[a-z-]+|learning\/equity-everyday-decisions|toolkit-work|learning\/self-directed)\/[^"'\s)<>\\`?#$]+/g;
    const found = new Set<string>();
    const scan = (text: string) => { for (const match of text.matchAll(pattern)) found.add(match[0].replace(/[.,;:]+$/, "")); };
    const walk = (dir: string) => {
      for (const name of readdirSync(dir, { withFileTypes: true })) {
        const path = join(dir, name.name);
        if (name.isDirectory()) { if (!["editorial", "node_modules"].includes(name.name)) walk(path); }
        else if (/\.(?:tsx?|json)$/.test(name.name)) scan(readFileSync(path, "utf8"));
        else if (name.name.endsWith(".gz")) scan(gunzipSync(readFileSync(path)).toString("utf8"));
      }
    };
    for (const dir of ["app", "components", "lib", "data/equity-toolkit", "data/kb/source"]) walk(dir);
    if (existsSync("data/rise")) walk("data/rise");
    expect(found.size).toBeGreaterThan(400);
    const unanswered = [...found].filter(address => !address.endsWith("/") && (!originalFileKey(address) || !listed.has(address.slice(1))));
    expect(unanswered).toEqual([]);
  });
});

describe("the player's earlier data files", () => {
  it("redirect, as in the original application, to files that are copied", () => {
    const rules = selfDirectedRedirects();
    expect(rules.length).toBe(89);
    const sources = new Set(rules.map(rule => rule.source));
    for (const rule of rules) {
      expect(rule.permanent).toBe(false);
      // A few revisions chain: an earlier file forwards to one that itself forwards to the current file.
      expect(listed.has(rule.destination.slice(1)) || sources.has(rule.destination), rule.destination).toBe(true);
      expect(listed.has(rule.source.slice(1)), rule.source).toBe(false);
    }
    expect(readFileSync("next.config.ts", "utf8")).toContain("...selfDirectedRedirects(),");
  });
});

describe("the original files route", () => {
  it("reads a page from the bucket and keeps the original's protection", async () => {
    bucket();
    const fetcher = vi.fn().mockResolvedValue(new Response("<html></html>", { headers: { "Content-Type": "text/html; charset=UTF-8", "Content-Length": "13", ETag: '"abc"' } }));
    vi.stubGlobal("fetch", fetcher);
    const response = await call(GET, "/toolkit-work/index.html", { headers: { Cookie: "pac_owner=1" } });
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("<html></html>");
    expect(String(fetcher.mock.calls[0][0])).toBe("https://course-media.storage.example.com/original/toolkit-work/index.html");
    const sent = fetcher.mock.calls[0][1].headers as Record<string, string>;
    expect(sent.authorization).toMatch(/^AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE\//);
    expect(Object.keys(sent).map(k => k.toLowerCase())).not.toContain("cookie");
    expect(response.headers.get("content-type")).toBe("text/html; charset=UTF-8");
    expect(response.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
    expect(response.headers.get("cache-control")).toBe("public, max-age=0, must-revalidate");
  });

  it("takes the dates of sources out of a page or data file (owner rule, January 1, 2027)", async () => {
    bucket();
    const stored = '{"sources":[{"title":"MMB: Assessing and Setting Qualifications (June 2019)","url":"https://a.org"}],"effective":"July 1, 2027"}';
    const fetcher = vi.fn().mockResolvedValue(new Response(stored, { headers: { "Content-Type": "application/json", "Content-Length": String(stored.length), ETag: '"old"', "Last-Modified": "Mon, 21 Dec 2026 00:00:00 GMT" } }));
    vi.stubGlobal("fetch", fetcher);
    const response = await call(GET, "/learning/self-directed/data/F24-3359196d7380.json", { headers: { "If-None-Match": '"old"', Range: "bytes=0-10" } });
    expect(await response.json()).toEqual({ sources: [{ title: "MMB: Assessing and Setting Qualifications", url: "https://a.org" }], effective: "July 1, 2027" });
    // A browser holding the earlier copy must not be told that nothing changed, nor be given the earlier length.
    expect(Object.keys(fetcher.mock.calls[0][1].headers).map(name => name.toLowerCase())).not.toContain("if-none-match");
    expect(Object.keys(fetcher.mock.calls[0][1].headers)).not.toContain("Range");
    for (const name of ["etag", "last-modified", "content-length"]) expect(response.headers.has(name), name).toBe(false);
  });

  it("encodes a file name with spaces for the bucket", async () => {
    bucket();
    const fetcher = vi.fn().mockResolvedValue(new Response("x"));
    vi.stubGlobal("fetch", fetcher);
    await call(GET, "/learning/self-directed/courses/One%20DSD%20-%20F01%20-%20Intercultural%20Competence.pptx");
    expect(String(fetcher.mock.calls[0][0])).toBe("https://course-media.storage.example.com/original/learning/self-directed/courses/One%20DSD%20-%20F01%20-%20Intercultural%20Competence.pptx");
  });

  it.each(["bytes=0-", "bytes=1000-999999999"])("answers a recording range (%s) with one bounded part", async range => {
    bucket();
    const fetcher = vi.fn().mockResolvedValue(new Response("part", { status: 206, headers: { "Content-Type": "video/mp4", "Content-Range": "bytes 0-3/125106891" } }));
    vi.stubGlobal("fetch", fetcher);
    const response = await call(GET, "/videos/equity-outcome-map/e6de3fb90010/video-4k.mp4", { headers: { Range: range } });
    const start = Number(/=(\d+)/.exec(range)![1]);
    expect(fetcher.mock.calls[0][1].headers.Range).toBe(`bytes=${start}-${start + PART_BYTES - 1}`);
    expect(response.status).toBe(206);
    expect(response.headers.get("content-range")).toBe("bytes 0-3/125106891");
    expect(response.headers.get("accept-ranges")).toBe("bytes");
  });

  it("streams a whole recording without a fixed length, and keeps a picture's length", async () => {
    bucket();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("movie", { headers: { "Content-Type": "video/mp4", "Content-Length": "5" } })));
    const video = await call(GET, "/videos/equity-in-practice/29ce533e4c9a/video-1080p.mp4");
    expect(video.headers.has("content-length")).toBe(false);
    expect(await video.text()).toBe("movie");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("img", { headers: { "Content-Type": "image/webp", "Content-Length": "3" } })));
    const picture = await call(GET, "/images/covers/a.jpg");
    expect(picture.headers.get("content-length")).toBe("3");
    expect(picture.headers.get("content-type")).toBe("image/webp");
  });

  it("answers HEAD without a body and passes a seek beyond the end", async () => {
    bucket();
    const fetcher = vi.fn().mockResolvedValue(new Response(null, { headers: { "Content-Type": "application/json", "Content-Length": "42" } }));
    vi.stubGlobal("fetch", fetcher);
    const head = await call(HEAD, "/learning/self-directed/data/A01-e43252db7074.json", { method: "HEAD" });
    expect(fetcher.mock.calls[0][1].method).toBe("HEAD");
    expect(head.headers.get("content-length")).toBe("42");
    expect(head.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
    expect(await head.text()).toBe("");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 416, headers: { "Content-Range": "bytes */100" } })));
    const outside = await call(GET, "/learning/audio-discussions/A21.mp3", { headers: { Range: "bytes=500-" } });
    expect(outside.status).toBe(416);
    expect(outside.headers.get("content-range")).toBe("bytes */100");
  });

  it("fetches a file missing from the bucket from the original application while it runs", async () => {
    bucket();
    vi.stubEnv("DHS_DSD_ZONE_ORIGIN", "https://division.example");
    vi.stubEnv("ZONE_AUTH", "");
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response("<Error/>", { status: 404 }))
      .mockResolvedValueOnce(new Response("css", { headers: { "Content-Type": "text/css; charset=UTF-8" } }));
    vi.stubGlobal("fetch", fetcher);
    const response = await call(GET, "/standalone-shell.css", { headers: { Cookie: "a=1" } });
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("css");
    expect(String(fetcher.mock.calls[1][0])).toBe("https://division.example/standalone-shell.css");
    const headers = fetcher.mock.calls[1][1].headers as Headers;
    expect(headers.get("x-one-dsd-front-door")).toBe("1");
    expect(headers.has("cookie")).toBe(false);
  });

  it("keeps fetching from the original application on a service without the bucket", async () => {
    noBucket();
    vi.stubEnv("DHS_DSD_ZONE_ORIGIN", "https://division.example");
    vi.stubEnv("ZONE_AUTH", "");
    const fetcher = vi.fn().mockResolvedValue(new Response("png", { headers: { "Content-Type": "image/webp" } }));
    vi.stubGlobal("fetch", fetcher);
    const response = await call(GET, "/images/course-61/cover-huddle.jpg");
    expect(String(fetcher.mock.calls[0][0])).toBe("https://division.example/images/course-61/cover-huddle.jpg");
    expect(response.headers.get("content-type")).toBe("image/webp");
  });

  it("says so when no source is configured, and refuses other addresses without a request", async () => {
    noBucket();
    vi.stubEnv("DHS_DSD_ZONE_ORIGIN", "");
    vi.stubEnv("PAC_BUILD_ZONE_ORIGIN", "");
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    expect((await call(GET, "/toolkit-work/index.html")).status).toBe(503);
    bucket();
    expect((await call(GET, "/images/community-collection/a.jpg")).status).toBe(404);
    expect((await GET(new Request("https://example.org/original-files/toolkit-work/x"), { params: Promise.resolve({ path: ["toolkit-work", "..", "..", "etc"] }) })).status).toBe(404);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("reports a storage failure as temporarily unavailable", async () => {
    bucket();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 500 })));
    expect((await call(GET, "/toolkit-work/index.html")).status).toBe(502);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect((await call(GET, "/toolkit-work/index.html")).status).toBe(502);
  });

  it("keeps the browser's cache rules", () => {
    expect(cacheControlFor("original/learning/self-directed/data/A01-e43252db7074.json")).toContain("immutable");
    expect(cacheControlFor("original/learning/self-directed/covers/index.json")).toBe("public, max-age=0, must-revalidate");
    expect(cacheControlFor("original/images/covers/a.jpg")).toContain("max-age=86400");
    expect(boundedRange("bytes=-500")).toBe("bytes=-500");
  });
});

describe("the two long equity videos", () => {
  it("are read in parts from the bucket", async () => {
    bucket();
    vi.stubEnv("DHS_DSD_ZONE_ORIGIN", "");
    vi.stubEnv("PAC_BUILD_ZONE_ORIGIN", "");
    const item = recordings[1];
    const fetcher = vi.fn().mockResolvedValue(new Response("part", { status: 206, headers: { "Content-Type": "video/mp4", "Content-Range": `bytes 200-203/${item.size}` } }));
    vi.stubGlobal("fetch", fetcher);
    const response = await recordingGET(new Request("https://example.org" + item.path, { headers: { Range: "bytes=200-203" } }), { params: Promise.resolve({ id: item.id }) });
    expect(response.status).toBe(206);
    expect(await response.text()).toBe("part");
    expect(String(fetcher.mock.calls[0][0])).toBe("https://course-media.storage.example.com/original" + item.path);
    expect(fetcher.mock.calls[0][1].headers.Range).toBe("bytes=200-203");
  });

  it("fall back to the original application when the bucket lacks them", async () => {
    bucket();
    vi.stubEnv("DHS_DSD_ZONE_ORIGIN", "https://division.example");
    vi.stubEnv("ZONE_AUTH", "");
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const item = recordings[2];
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response("", { status: 404 }))
      .mockResolvedValueOnce(new Response("part", { status: 206, headers: { "Content-Type": "video/mp4", "Content-Range": `bytes 0-3/${item.size}` } }));
    vi.stubGlobal("fetch", fetcher);
    const response = await recordingGET(new Request("https://example.org" + item.path, { headers: { Range: "bytes=0-3" } }), { params: Promise.resolve({ id: item.id }) });
    expect(response.status).toBe(206);
    expect(String(fetcher.mock.calls[1][0])).toBe("https://division.example" + item.path);
  });
});

describe("bucket request signing", () => {
  it("signs the copy script's own headers", () => {
    const config = { endpoint: "https://storage.example.com", bucket: "course-media", region: "auto", accessKeyId: "AKIDEXAMPLE", secretAccessKey: "secret", pathStyle: false };
    const signed = signedRequest(config, "PUT", "original/a b.json", { "Content-Type": "application/json", "x-amz-meta-sha256": "0".repeat(64) }, new Date("2026-12-21T00:00:00Z"));
    expect(signed.url).toBe("https://course-media.storage.example.com/original/a%20b.json");
    expect(signed.headers["x-amz-date"]).toBe("20261221T000000Z");
    expect(signed.headers["x-amz-content-sha256"]).toBe("UNSIGNED-PAYLOAD");
    expect(signed.headers.authorization).toMatch(/^AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE\/20261221\/auto\/s3\/aws4_request, SignedHeaders=content-type;host;x-amz-content-sha256;x-amz-date;x-amz-meta-sha256, Signature=[0-9a-f]{64}$/);
    expect(signedRequest(config, "PUT", "original/a b.json", { "Content-Type": "application/json", "x-amz-meta-sha256": "0".repeat(64) }, new Date("2026-12-21T00:00:00Z"))).toEqual(signed);
  });
});
