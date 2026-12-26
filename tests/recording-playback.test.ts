import { afterEach, describe, it, expect, vi } from "vitest";
import {
  playbackRange,
  chunkSize,
  recordingOrigin,
  recordings,
} from "../lib/media/protected-recordings";
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path/posix";
import { GET } from "../app/recording-file/[id]/route";
import { proxy } from "../proxy";
import { NextRequest } from "next/server";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
describe("Large media playback", () => {
  it("keeps small seeks exact and bounds open-ended ranges", () => {
    expect(playbackRange("bytes=11-16", 100)).toEqual({ start: 11, end: 16 });
    expect(playbackRange("bytes=11-", 100000000)).toEqual({
      start: 11,
      end: 10 + chunkSize,
    });
    expect(playbackRange("bytes=0-99999999", 100000000)).toEqual({
      start: 0,
      end: chunkSize - 1,
    });
    expect(playbackRange("bytes=-20", 100)).toEqual({ start: 80, end: 99 });
    expect(playbackRange("bytes=100-", 100)).toBeNull();
    expect(playbackRange("bytes=12-10", 100)).toBeNull();
    expect(playbackRange(null, 100)).toBeUndefined();
  });
  it("keeps the public address and bypasses the new handler for other files", async () => {
    vi.stubEnv("DHS_DSD_ZONE_ORIGIN", "https://division.example");
    for (const item of recordings) {
      const r = await proxy(new NextRequest("https://example.org" + item.path));
      expect(r.headers.get("x-middleware-rewrite")).toBe(
        "https://example.org/recording-file/" + item.id,
      );
    }
    const r = await proxy(
      new NextRequest("https://example.org/videos/introduction/lesson.mp4"),
    );
    expect(r.headers.get("x-middleware-rewrite")).toBeNull();
  });
  it("forwards only one verified range to the correct division source", async () => {
    vi.stubEnv("DHS_DSD_ZONE_ORIGIN", "https://division.example");
    vi.stubEnv("ZONE_AUTH", "");
    const r = recordings[1];
    const fetcher = vi
      .fn()
      .mockResolvedValue(
        new Response("part", {
          status: 206,
          headers: {
            "Content-Type": "video/mp4",
            "Content-Range": "bytes 200-203/" + r.size,
          },
        }),
      );
    vi.stubGlobal("fetch", fetcher);
    const res = await GET(
      new Request("https://example.org" + r.path + "?query=abc", {
        headers: { Range: "bytes=200-203", Cookie: "unrelated=1" },
      }),
      { params: Promise.resolve({ id: r.id }) },
    );
    expect(res.status).toBe(206);
    expect(await res.text()).toBe("part");
    expect(String(fetcher.mock.calls[0][0])).toBe(
      "https://division.example" + r.path,
    );
    const headers = fetcher.mock.calls[0][1].headers;
    expect(headers.get("Range")).toBe("bytes=200-203");
    expect(headers.has("Cookie")).toBe(false);
  });
  it("rejects unexpected sources and responses with no partial bytes", async () => {
    vi.stubEnv("DHS_DSD_ZONE_ORIGIN", "https://division.example");
    vi.stubEnv("ZONE_AUTH", "");
    const fetcher = vi.fn().mockResolvedValue(new Response("not a video"));
    vi.stubGlobal("fetch", fetcher);
    const req = new Request("https://example.org/");
    expect(
      (await GET(req, { params: Promise.resolve({ id: "unknown" }) })).status,
    ).toBe(404);
    expect(fetcher).not.toHaveBeenCalled();
    expect(
      (await GET(req, { params: Promise.resolve({ id: recordings[1].id }) }))
        .status,
    ).toBe(502);
  });
  // Smoke report 2026-12-20, bugs 1 and 2: the remedy applied on One DHS only when DHS_DSD_ZONE_ORIGIN was set.
  it.each(["dhs", "dsd"])("sends every large recording to the part route on One %s whatever the setting", async (unit) => {
    vi.stubEnv("PAC_UNIT", unit);
    vi.stubEnv("DHS_DSD_ZONE_ORIGIN", "");
    for (const item of recordings) {
      const r = await proxy(new NextRequest("https://example.org" + item.path, { headers: { Range: "bytes=0-" } }));
      expect(r.headers.get("x-middleware-rewrite")).toBe("https://example.org/recording-file/" + item.id);
    }
  });
  it("answers an open-ended range on the policy recording with one bounded part", async () => {
    vi.stubEnv("DHS_DSD_ZONE_ORIGIN", "");
    const policy = recordings[0];
    const res = await GET(new Request("https://example.org" + policy.path, { method: "HEAD", headers: { Range: "bytes=0-" } }), { params: Promise.resolve({ id: policy.id }) });
    expect(res.status).toBe(206);
    expect(res.headers.get("Content-Range")).toBe(`bytes 0-${chunkSize - 1}/${policy.size}`);
    expect(Number(res.headers.get("Content-Length"))).toBe(chunkSize);
  });
  it("fetches the videos from the origin the build was made with when the service has no setting", async () => {
    vi.stubEnv("DHS_DSD_ZONE_ORIGIN", "");
    vi.stubEnv("PAC_BUILD_ZONE_ORIGIN", "https://built.example");
    expect(recordingOrigin()).toBe("https://built.example");
    vi.stubEnv("DHS_DSD_ZONE_ORIGIN", "https://running.example");
    expect(recordingOrigin()).toBe("https://running.example");
    vi.stubEnv("DHS_DSD_ZONE_ORIGIN", "");
    const video = recordings[1];
    const fetcher = vi.fn().mockResolvedValue(new Response(new Uint8Array(chunkSize), { status: 206, headers: { "Content-Type": "video/mp4", "Content-Range": `bytes 0-${chunkSize - 1}/${video.size}` } }));
    vi.stubGlobal("fetch", fetcher);
    const res = await GET(new Request("https://example.org" + video.path, { headers: { Range: "bytes=0-" } }), { params: Promise.resolve({ id: video.id }) });
    expect(res.status).toBe(206);
    expect(res.headers.get("Content-Range")).toBe(`bytes 0-${chunkSize - 1}/${video.size}`);
    expect(String(fetcher.mock.calls[0][0])).toBe("https://built.example" + video.path);
    expect(fetcher.mock.calls[0][1].headers.get("Range")).toBe(`bytes=0-${chunkSize - 1}`);
  });
  it("lists every file over 30 MiB that the application serves from its own public folder", () => {
    const limit = 30 * 1024 * 1024;
    const large: string[] = [];
    const walk = (dir: string) => { for (const name of readdirSync(dir)) { const path = join(dir, name); const stat = statSync(path); if (stat.isDirectory()) walk(path); else if (stat.size > limit) large.push(path.slice("public".length)); } };
    walk("public");
    for (const path of large) {
      const item = recordings.find(r => r.path === path);
      expect(item, `${path} is over 30 MiB and is not served in parts`).toBeTruthy();
      expect(item!.size).toBe(statSync("public" + path).size);
    }
    for (const item of recordings) expect(item.size).toBeGreaterThan(limit);
    expect(chunkSize).toBeLessThan(limit);
  });
});
