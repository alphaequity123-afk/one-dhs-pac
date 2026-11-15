import { describe, expect, it } from "vitest";
import { bucketConfig, mediaKey, objectUrl, presignGet } from "@/lib/media/bucket";

const config = { endpoint: "https://storage.example.com", bucket: "course-media", region: "auto",
  accessKeyId: "AKIDEXAMPLE", secretAccessKey: "secret", pathStyle: false };

describe("media bucket", () => {
  it("is unconfigured without credentials", () => {
    expect(bucketConfig({} as NodeJS.ProcessEnv)).toBeNull();
  });

  it("accepts only known course media file shapes", () => {
    expect(mediaKey(["assertive-communication", "v1", "video.mp4"])).toBe("assertive-communication/v1/video.mp4");
    expect(mediaKey(["assertive-communication", "v2", "captions.vtt"])).toBe("assertive-communication/v2/captions.vtt");
    expect(mediaKey(["..", "v1", "video.mp4"])).toBeNull();
    expect(mediaKey(["assertive-communication", "v1", "secret.env"])).toBeNull();
    expect(mediaKey(["assertive-communication", "video.mp4"])).toBeNull();
  });

  it("builds virtual-hosted and path-style object URLs", () => {
    expect(objectUrl(config, "a/v1/video.mp4").toString()).toBe("https://course-media.storage.example.com/a/v1/video.mp4");
    expect(objectUrl({ ...config, pathStyle: true }, "a/v1/video.mp4").toString()).toBe("https://storage.example.com/course-media/a/v1/video.mp4");
  });

  it("presigns a GET with SigV4 query parameters", () => {
    const url = new URL(presignGet(config, "a/v1/video.mp4", 600, new Date("2026-11-15T00:00:00Z")));
    expect(url.searchParams.get("X-Amz-Algorithm")).toBe("AWS4-HMAC-SHA256");
    expect(url.searchParams.get("X-Amz-Credential")).toBe("AKIDEXAMPLE/20261115/auto/s3/aws4_request");
    expect(url.searchParams.get("X-Amz-Expires")).toBe("600");
    expect(url.searchParams.get("X-Amz-SignedHeaders")).toBe("host");
    expect(url.searchParams.get("X-Amz-Signature")).toMatch(/^[0-9a-f]{64}$/);
  });
});
