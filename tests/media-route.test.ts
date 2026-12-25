import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "../app/media/[...path]/route";

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
function configure() {
  vi.stubEnv("MEDIA_BUCKET_ENDPOINT", "https://storage.example.com");
  vi.stubEnv("MEDIA_BUCKET_NAME", "course-media");
  vi.stubEnv("MEDIA_BUCKET_ACCESS_KEY_ID", "AKIDEXAMPLE");
  vi.stubEnv("MEDIA_BUCKET_SECRET_ACCESS_KEY", "secret");
}
const get = (path: string[]) => GET(new Request("http://test.local/media/" + path.join("/")), { params: Promise.resolve({ path }) });

describe("course media route", () => {
  // A long course recording stands in for any large video; the retired welcome video itself is refused (below).
  const welcome = ["assertive-communication", "v3", "video.mp4"];
  function googleVideo(response: Response) {
    vi.stubEnv("GOOGLE_MEDIA_BUCKET", "course-media");
    const fetcher = vi.fn().mockResolvedValueOnce(Response.json({ access_token: "test-token" })).mockResolvedValueOnce(response);
    vi.stubGlobal("fetch", fetcher);
    return fetcher;
  }
  it.each(["bytes=8388608-", "bytes=8388608-2725313030"])("bounds a long video range (%s) and follows client cancellation", async range => {
    const fetcher = googleVideo(new Response("part", { status: 206, headers: { "Content-Range": "bytes 8388608-16777215/2725313031" } }));
    const request = new Request("https://example.org/media/" + welcome.join("/"), { headers: { Range: range } });
    const response = await GET(request, { params: Promise.resolve({ path: welcome }) });
    expect(fetcher.mock.calls[1][1].headers.Range).toBe("bytes=8388608-16777215");
    expect(fetcher.mock.calls[1][1].signal).toBe(request.signal);
    expect(response.headers.get("Content-Range")).toBe("bytes 8388608-16777215/2725313031");
  });
  it("streams a full Google video download without a fixed response length", async () => {
    googleVideo(new Response("movie", { headers: { "Content-Length": "5", "Content-Type": "video/mp4" } }));
    const response = await get(welcome);
    expect(response.status).toBe(200);
    expect(response.headers.has("content-length")).toBe(false);
    expect(await response.text()).toBe("movie");
  });
  it("preserves the file size on a seek beyond the end", async () => {
    googleVideo(new Response(null, { status: 416, headers: { "Content-Range": "bytes */2725313031" } }));
    const response = await GET(new Request("https://example.org/media/" + welcome.join("/"), { headers: { Range: "bytes=9000000000-" } }), { params: Promise.resolve({ path: welcome }) });
    expect(response.status).toBe(416);
    expect(response.headers.get("content-range")).toBe("bytes */2725313031");
  });
  it("looks for an audio-only welcome in the shared Google bucket on One DHS", async () => {
    vi.stubEnv("PAC_UNIT", "dhs");
    vi.stubEnv("GOOGLE_DSD_WELCOME_BUCKET", "welcome-only");
    const fetcher = googleVideo(new Response("clip", { status: 206, headers: { "content-range": "bytes 0-3/100" } }));
    await get(["one-dsd-welcome", "v1", "audio.mp3"]);
    expect(fetcher.mock.calls[1][0]).toContain("/b/course-media/");
  });
  it("refuses the retired welcome video and keeps any audio-only welcome in its dedicated Google bucket", async () => {
    vi.stubEnv("PAC_UNIT", "dsd");
    vi.stubEnv("GOOGLE_DSD_WELCOME_BUCKET", "welcome-only");
    const fetcher = vi.fn().mockResolvedValueOnce(Response.json({ access_token: "test-token" }))
      .mockResolvedValueOnce(new Response("clip", { status: 206, headers: { "content-range": "bytes 0-3/100" } }));
    vi.stubGlobal("fetch", fetcher);
    for (const file of ["video.mp4", "poster.png", "captions.vtt", "transcript.txt", "chapters.json"])
      expect((await get(["one-dsd-welcome", "v1", file])).status, file).toBe(404);
    expect(fetcher).not.toHaveBeenCalled();
    const path = ["one-dsd-welcome", "v1", "audio.mp3"];
    const response = await GET(new Request("http://test.local/media/one-dsd-welcome/v1/audio.mp3", { headers: { Range: "bytes=0-3" } }), { params: Promise.resolve({ path }) });
    expect(response.status).toBe(206);
    expect(fetcher.mock.calls[1][0]).toContain("/b/welcome-only/");
    expect(fetcher.mock.calls[1][1].headers.Range).toBe("bytes=0-3");
  });
  // Several course videos are over Cloud Run's 32 MiB response limit (smoke report 2026-12-20).
  it.each([["assertive-communication", "v3", "video.mp4"], ["cultural-humility", "v4", "audio.mp3"]])("answers an open-ended range on any Google-stored recording with one bounded part (%s/%s/%s)", async (...path) => {
    vi.stubEnv("GOOGLE_MEDIA_BUCKET", "course-media");
    const fetcher = vi.fn().mockResolvedValueOnce(Response.json({ access_token: "test-token" }))
      .mockResolvedValueOnce(new Response("part", { status: 206, headers: { "Content-Range": "bytes 0-8388607/148210696" } }));
    vi.stubGlobal("fetch", fetcher);
    const response = await GET(new Request("https://example.org/media/" + path.join("/"), { headers: { Range: "bytes=0-" } }), { params: Promise.resolve({ path }) });
    expect(fetcher.mock.calls[1][1].headers.Range).toBe("bytes=0-8388607");
    expect(response.status).toBe(206);
    expect(response.headers.get("Content-Range")).toBe("bytes 0-8388607/148210696");
  });
  it("streams a whole Google-stored recording without a fixed length, and leaves small text files alone", async () => {
    vi.stubEnv("GOOGLE_MEDIA_BUCKET", "course-media");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(Response.json({ access_token: "t" })).mockResolvedValueOnce(new Response("movie", { headers: { "Content-Length": "5" } }))
      .mockResolvedValueOnce(Response.json({ access_token: "t" })).mockResolvedValueOnce(new Response("WEBVTT", { headers: { "Content-Length": "6" } })));
    expect((await get(["cultural-humility", "v3", "video.mp4"])).headers.has("content-length")).toBe(false);
    expect((await get(["cultural-humility", "v3", "captions.vtt"])).headers.get("content-length")).toBe("6");
  });
  it("returns captions read from the bucket", async () => {
    configure();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("WEBVTT\n")));
    const response = await get(["assertive-communication", "v1", "captions.vtt"]);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("WEBVTT\n");
  });
  it("answers 502 rather than failing when the bucket cannot be reached", async () => {
    configure();
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));
    const response = await get(["assertive-communication", "v1", "captions.vtt"]);
    expect(response.status).toBe(502);
  });
  it("keeps a missing object as not found", async () => {
    configure();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 404 })));
    expect((await get(["assertive-communication", "v1", "captions.vtt"])).status).toBe(404);
  });
});
