import { afterEach, describe, it, expect, vi } from "vitest";
import {
  playbackRange,
  chunkSize,
  recordings,
} from "../lib/media/protected-recordings";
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
});
