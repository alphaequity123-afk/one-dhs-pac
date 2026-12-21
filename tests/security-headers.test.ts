import { describe, expect, it } from "vitest";
import config from "../next.config";
import { NextRequest } from "next/server";
import robots from "../app/robots";
import { proxy } from "../proxy";
import { contentSecurityPolicyReportOnly, mediaOrigins } from "../lib/security-headers";

/** One-codebase review, 2026-12-21: this application's pages carried almost none of the protection the original application's pages had. */
describe("security headers on every page and file", () => {
  it("sends the standard protections for every address, alongside the cache rules", async () => {
    const rules = await config.headers!();
    const all = rules.find(rule => rule.source === "/:path*");
    expect(all, "a rule for every address").toBeDefined();
    const sent = Object.fromEntries(all!.headers.map(header => [header.key, header.value]));
    expect(sent["X-Content-Type-Options"]).toBe("nosniff");
    expect(sent["X-Frame-Options"]).toBe("SAMEORIGIN");
    expect(sent["Referrer-Policy"]).toBe("same-origin");
    expect(sent["X-Robots-Tag"]).toContain("noindex");
    expect(sent["Strict-Transport-Security"]).toMatch(/^max-age=\d{8}/);
    // Spoken Ask and dictation need the microphone on this site.
    expect(sent["Permissions-Policy"]).toContain("microphone=(self)");
    expect(rules.some(rule => rule.headers.some(header => header.key === "Cache-Control"))).toBe(true);
  });
});

/** One-codebase plan, step 1(c): what the original application supplied without being asked now comes from here. */
describe("robots.txt and the site-wide content security policy", () => {
  it("answers robots.txt with exactly the original application's rule: no crawler may index any page", () => {
    expect(robots()).toEqual({ rules: { userAgent: "*", disallow: "/" } });
  });

  const env = (values: Record<string, string>) => values as unknown as NodeJS.ProcessEnv;
  it("allows the media bucket's own addresses, in either URL style, and the original application while it lasts", () => {
    expect(mediaOrigins(env({ MEDIA_BUCKET_ENDPOINT: "https://t3.storage.example", MEDIA_BUCKET_NAME: "course-media" }))).toEqual(["https://course-media.t3.storage.example"]);
    expect(mediaOrigins(env({ MEDIA_BUCKET_ENDPOINT: "https://t3.storage.example", MEDIA_BUCKET_NAME: "course-media", MEDIA_BUCKET_URL_STYLE: "path" }))).toEqual(["https://t3.storage.example"]);
    expect(mediaOrigins(env({ DHS_DSD_ZONE_ORIGIN: "https://original.example" }))).toEqual(["https://original.example"]);
    expect(mediaOrigins(env({ MEDIA_BUCKET_ENDPOINT: "javascript:alert(1)" }))).toEqual([]);
  });

  it("is built to allow what the pages load today: inline scripts and styles, data and blob addresses, media hosts", () => {
    const policy = contentSecurityPolicyReportOnly(env({ MEDIA_BUCKET_ENDPOINT: "https://t3.storage.example", MEDIA_BUCKET_NAME: "m", DHS_DSD_ZONE_ORIGIN: "https://original.example" }));
    const directive = (name: string) => policy.split("; ").find(part => part.startsWith(name + " "));
    expect(directive("script-src")).toBe("script-src 'self' 'unsafe-inline'");
    expect(directive("style-src")).toBe("style-src 'self' 'unsafe-inline'");
    expect(directive("media-src")).toBe("media-src 'self' blob: https://m.t3.storage.example https://original.example");
    expect(directive("img-src")).toContain("data: blob: https://m.t3.storage.example");
    expect(directive("connect-src")).toMatch(/^connect-src 'self'/);
    expect(directive("object-src")).toBe("object-src 'none'");
    expect(directive("frame-ancestors")).toBe("frame-ancestors 'self'");
    expect(policy).not.toContain("upgrade-insecure-requests");
  });

  it("is sent report-only on pages, so it can never stop a script or a recording", async () => {
    const response = await proxy(new NextRequest("https://example.org/learn", { headers: { accept: "text/html" } }));
    expect(response.headers.get("Content-Security-Policy-Report-Only")).toContain("default-src 'self'");
    expect(response.headers.get("Content-Security-Policy")).toBeNull();
    const rules = await config.headers!();
    expect(rules.flatMap(rule => rule.headers).some(header => header.key === "Content-Security-Policy")).toBe(false);
  });
});
