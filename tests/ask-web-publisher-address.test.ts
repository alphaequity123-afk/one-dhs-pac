import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { publisherAddress } from "@/lib/ask/web-search";

const google = "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AbC123";
const answering = (status: number, location?: string) => vi.fn(async () => new Response(null, { status, headers: location ? { location } : {} })) as unknown as typeof fetch;

describe("a web citation carries the publisher's own address", () => {
  it("reads the publisher's address from Google's temporary forward without opening the page", async () => {
    const fetcher = answering(302, "https://www.example.org/report?year=2026");
    expect(await publisherAddress(google, 1000, fetcher)).toBe("https://www.example.org/report?year=2026");
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect((fetcher as unknown as ReturnType<typeof vi.fn>).mock.calls[0][1]).toMatchObject({ redirect: "manual" });
  });
  it("leaves an ordinary address alone and asks for nothing", async () => {
    const fetcher = answering(200);
    expect(await publisherAddress("https://mn.gov/dhs/", 1000, fetcher)).toBe("https://mn.gov/dhs/");
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("keeps the address Google gave when the forward cannot be read, so the source is not lost", async () => {
    expect(await publisherAddress(google, 1000, answering(200))).toBe(google);
    expect(await publisherAddress(google, 1000, answering(302))).toBe(google);
    expect(await publisherAddress(google, 1000, answering(302, "javascript:alert(1)"))).toBe(google);
    expect(await publisherAddress(google, 1000, answering(302, "https://user:pw@example.org/"))).toBe(google);
    expect(await publisherAddress(google, 1000, answering(302, "https://vertexaisearch.cloud.google.com/other"))).toBe(google);
    expect(await publisherAddress(google, 1000, vi.fn(async () => { throw new Error("down"); }) as unknown as typeof fetch)).toBe(google);
  });
});
