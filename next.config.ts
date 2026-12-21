import type { NextConfig } from "next";
import { dsdZoneRewrites } from "./lib/dsd-zone";
import { retiredAreaSlugs } from "./lib/leadership/areas";
import { unitRedirects } from "./lib/unit-redirects";
import { unitId } from "./lib/unit";
import { collaborationRedirects } from "./lib/learning/collaboration";
import { referencePageRedirects } from "./lib/reference-pages/redirects";
import image4k from "./lib/image-4k-map.json";
import { staticCacheHeaders } from "./lib/static-cache";
import { securityHeaders } from "./lib/security-headers";
import { originalFileRewrites } from "./lib/media/original-files";
import { selfDirectedRedirects } from "./lib/media/self-directed";
import { planningRedirects } from "./lib/planning/redirects";
import { execSync } from "node:child_process";

/** The commit this build was made from, when the build has a git checkout. Cloud Run and Railway name the build themselves (lib/build-id.ts). */
function buildCommit(): string {
  try { return execSync("git rev-parse --short=12 HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim(); } catch { return ""; }
}

const nextConfig: NextConfig = {
  output: "standalone",
  ...(process.env.NODE_ENV === "development" ? { allowedDevOrigins: ["127.0.0.1"] } : {}),
  experimental: { proxyTimeout: 300_000 },
  poweredByHeader: false,
  // One codebase, two applications: PAC_UNIT (dhs or dsd) is fixed when the application is built, and passed to the
  // browser so interactive components use the same application's wording as the server.
  env: {
    NEXT_PUBLIC_PAC_UNIT: process.env.PAC_UNIT?.trim().toLowerCase() === "dsd" ? "dsd" : "dhs",
    // The origin the fallback rewrite below is built with, so the recording route can fetch the large equity
    // videos in parts even when the running service was not given DHS_DSD_ZONE_ORIGIN (lib/media/protected-recordings.ts).
    PAC_BUILD_ZONE_ORIGIN: process.env.DHS_DSD_ZONE_ORIGIN ?? "",
    // The commit this build was made from, reported in Ask timings and /api/health (lib/build-id.ts).
    PAC_BUILD_SHA: process.env.PAC_BUILD_SHA || buildCommit(),
  },
  images: { qualities: [75, 90] },
  // The Word, Excel, PowerPoint and PDF exporters load from node_modules at run time instead of being bundled.
  serverExternalPackages: ["docx", "exceljs", "pptxgenjs", "jszip", "pdfkit", "pdfjs-dist"],
  outputFileTracingIncludes: {
    // Ask reads attached PDFs with pdf.js, which loads its worker file at run time.
    "/api/ask-attachment": ["./node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs"],
    "/api/downloads/r/[slug]": ["./node_modules/pdfjs-dist/standard_fonts/LiberationSans-*.ttf", "./node_modules/pdfjs-dist/standard_fonts/LICENSE_LIBERATION"],
  },
  async rewrites() {
    const zone = dsdZoneRewrites(process.env.DHS_DSD_ZONE_ORIGIN);
    const images = Object.entries(image4k)
      .filter(([source]) => !source.startsWith("/images/learning-guides/"))
      .map(([source, destination]) => ({ source, destination }));
    // Files the original application served, now answered from this application's media bucket at the same addresses
    // (lib/media/original-files.ts). After files, so anything in public/ still answers first; before the fallback.
    return { ...zone, beforeFiles: [...images, ...zone.beforeFiles], afterFiles: [...originalFileRewrites(), ...zone.afterFiles] };
  },
  // Files in public/ may be kept by the browser for a while instead of being re-checked on every page (lib/static-cache.ts).
  async headers() {
    return [...securityHeaders(), ...staticCacheHeaders()];
  },
  // Earlier addresses for the leadership courses and areas of practice keep working.
  async redirects() {
    return [
      // The self-directed player's earlier data files open their replacements, as the original application did.
      ...selfDirectedRedirects(),
      // Addresses each site sends to its own page (lib/unit-redirects.ts): on One DHS, pages that would otherwise
      // fall through to the One DSD program.
      ...unitRedirects(unitId(process.env.PAC_UNIT)),
      // Former forwarding addresses of the planning tools moved at plan step 11 (lib/planning/redirects.ts).
      ...planningRedirects(unitId(process.env.PAC_UNIT)),
      // Reference pages whose text the catalog already holds open their /r/ record (docs/ONE-CODEBASE-PLAN.md, step 6).
      ...referencePageRedirects(),
      // Each choice on Teams and Cross-Collaboration is a page built ahead of time (lib/learning/collaboration.ts).
      ...collaborationRedirects(),
      // Lesson addresses from before the toolkit course was rebuilt open the course.
      { source: "/courses/dhs-equity-analysis-toolkit/:lesson(ea-[a-z-]+)", destination: "/courses/dhs-equity-analysis-toolkit", permanent: false },
      // Collections open in the Library (owner 2026-11-29: no page-not-found).
      { source: "/collections/:id", destination: "/library?collection=:id", permanent: false },
      // Reviewed course introductions use current catalog wording; original interactive lessons remain available.
      ...["stay-and-exit-interviews", "employee-viewpoint-and-wellbeing-surveys", "employee-life-cycle-as-a-system", "dc-t12-psychological-safety-for-team-members", "dc-t75-handoffs-that-work"].map(slug => ({ source: `/courses/${slug}`, destination: `/r/${slug}`, permanent: false })),
      { source: "/learn/leadership/leading-others", destination: "/learn/leadership/courses", permanent: true },
      // Owner decision 2026-11-22: the leadership films are retired; their addresses open the Leadership page.
      { source: "/learn/leadership/courses/feature", destination: "/learn/leadership", permanent: false },
      { source: "/learn/leadership/courses/feature/:part", destination: "/learn/leadership", permanent: false },
      { source: "/learn/leadership/leading-others/:path*", destination: "/learn/leadership/courses/:path*", permanent: true },
      // Owner decision 2026-11-26: the former course opens its practical reflection replacement.
      ...["/learn/water-we-swim-in", "/learn/water-we-swim-in/:path*"].map(source => ({ source, destination: "/one-dsd/workplace/water-we-swim-in", permanent: false })),
      // Owner decision 2026-11-22, consolidation: one place for each kind of thing; old addresses open that place.
      ...(process.env.PAC_UNIT === "dsd" ? ([
        ["/leading", "/learn/leadership"],                            // B: one leadership home
        ["/learn/leadership-styles", "/learn/leadership"],
        ["/learn/sources", "/library"],                               // E: Library holds readings and sources
        ["/operationalizing-equity", "/learn"],                       // F: set aside
        ["/explore", "/learn"],
        ["/practice-guides", "/learn"],
        ["/minnesota-agencies", "/library"],
        ["/administrations", "/library"],
        ["/communities", "/minnesota-communities"],                  // one Communities page
      ] as const).flatMap(([from, to]) => [
        { source: from, destination: to, permanent: false },
        { source: `${from}/:path*`, destination: to, permanent: false },
      ]) : []),
      // C: My work is a duplicate of Your work, so the hub and its other old addresses open Your work. Its two
      // plan tools are not duplicates: course pages ("Use it in a practice plan", "Turn this lesson into an action
      // plan") and the program charter still link to them (smoke report 2026-12-20, bug 8). Since plan step 11 they
      // are this application's own pages (app/my-work/plan, app/my-work/action-plan) on both sites, and One DHS
      // follows One DSD for the rest: drafts kept on the original reflection and decision-record pages are offered to
      // the journal (lib/legacy-notes.ts).
      { source: "/my-work", destination: "/work", permanent: false },
      { source: "/my-work/:path((?!plan(?:/|$)|action-plan(?:/|$)).*)", destination: "/work", permanent: false },
      // A: Learn is the one home for courses. Only the hub pages move; each course, path and collection page stays.
      ...(process.env.PAC_UNIT === "dsd" ? [
        { source: "/learn/paths", destination: "/learn#find-courses", permanent: false },
        { source: "/learn/collections", destination: "/learn#find-courses", permanent: false },
        { source: "/collections", destination: "/learn#find-courses", permanent: false },
        { source: "/courses", destination: "/learn?browse=all", permanent: false },
        ...["assertive-communication", "intercultural-communication-conflict-and-belonging"].map(slug => ({
          source: "/courses/" + slug, destination: "/r/" + slug, permanent: false,
        })),
      ] : []),
      ...retiredAreaSlugs().map(([id, slug]) => ({ source: `/learn/leadership/practice/${id}`, destination: `/learn/leadership/practice/${slug}`, permanent: true })),
    ];
  },
};

export default nextConfig;
