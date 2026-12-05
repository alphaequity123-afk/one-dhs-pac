import { describe, expect, it } from "vitest";
import { dsdZoneRewrites } from "../lib/dsd-zone";
describe("division zone routing", () => {
  it("keeps agency routes ahead of the complete legacy program", () => {
    const rules = dsdZoneRewrites("https://division.example");
    expect(rules.afterFiles).toEqual([]);
    expect(rules.beforeFiles.map(r => r.source)).toEqual(['/one-dsd/amplify/ideas', '/one-dsd/amplify/co-leads', '/one-dsd/amplify/well-being', '/dsd-static/:path*', '/dsd-api/ask', '/practice/clas', '/practice/clas/:path*', '/practice/requirements', '/practice/requirements/:path*']);
    expect(rules.fallback).toEqual([{ source: '/:path*', destination: 'https://division.example/:path*' }]);
  });
  it("remains inactive until the division service is configured", () => {
    expect(dsdZoneRewrites()).toEqual({ beforeFiles: [], afterFiles: [], fallback: [] });
  });
  it("rejects destinations with credentials, non-HTTP schemes or route prefixes", () => {
    for (const url of ['file:///tmp/app', 'https://user:password@example.com', 'https://example.com/dsd']) {
      expect(() => dsdZoneRewrites(url)).toThrow();
    }
  });
});
