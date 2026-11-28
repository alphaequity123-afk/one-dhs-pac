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
