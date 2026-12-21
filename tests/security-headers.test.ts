import { describe, expect, it } from "vitest";
import config from "../next.config";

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
