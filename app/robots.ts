import type { MetadataRoute } from "next";

// The program is for staff, not for search engines. Every response already carries "X-Robots-Tag: noindex"
// (lib/security-headers.ts); this answers the standard /robots.txt request with the same rule. Until 2026-12-21 the
// original One DSD application supplied it through the fallback; these are exactly its rules (one-codebase plan, step 1).
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
