import type { NextConfig } from "next";
import { dsdZoneRewrites } from "./lib/dsd-zone";
import { retiredAreaSlugs } from "./lib/leadership/areas";

const nextConfig: NextConfig = {
  output: "standalone",
  experimental: { proxyTimeout: 300_000 },
  poweredByHeader: false,
  images: { qualities: [75, 90] },
  // The Word, Excel, PowerPoint and PDF exporters load from node_modules at run time instead of being bundled.
  serverExternalPackages: ["docx", "exceljs", "pptxgenjs", "jszip", "pdfkit", "pdfjs-dist"],
  outputFileTracingIncludes: {
    // Ask reads attached PDFs with pdf.js, which loads its worker file at run time.
    "/api/ask-attachment": ["./node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs"],
    "/api/downloads/r/[slug]": ["./node_modules/pdfjs-dist/standard_fonts/LiberationSans-*.ttf", "./node_modules/pdfjs-dist/standard_fonts/LICENSE_LIBERATION"],
  },
  async rewrites() { return dsdZoneRewrites(process.env.DHS_DSD_ZONE_ORIGIN); },
  // Earlier addresses for the leadership courses and areas of practice keep working.
  async redirects() {
    return [
      // Lesson addresses from before the toolkit course was rebuilt open the course.
      { source: "/courses/dhs-equity-analysis-toolkit/:lesson(ea-[a-z-]+)", destination: "/courses/dhs-equity-analysis-toolkit", permanent: false },
      // The division's practice hub belongs to One DSD; One DHS opens its page about the division.
      { source: "/practice/disability", destination: "/areas/dsd", permanent: false },
      // Collections open in the Library (owner 2026-11-29: no page-not-found).
      { source: "/collections/:id", destination: "/library?collection=:id", permanent: false },
      // Reviewed course introductions use current catalog wording; original interactive lessons remain available.
      ...["stay-and-exit-interviews", "employee-viewpoint-and-wellbeing-surveys", "employee-life-cycle-as-a-system", "dc-t12-psychological-safety-for-team-members", "dc-t75-handoffs-that-work"].map(slug => ({ source: `/courses/${slug}`, destination: `/r/${slug}`, permanent: false })),
      ...["/learn/water-we-swim-in", "/learn/water-we-swim-in/:path*"].map(source => ({source,destination:"/one-dsd/workplace/water-we-swim-in",permanent:false})),
      { source: "/learn/leadership/leading-others", destination: "/learn/leadership/courses", permanent: true },
      // Owner decision 2026-11-22: the leadership films are retired; their addresses open the Leadership page.
      { source: "/learn/leadership/courses/feature", destination: "/learn/leadership", permanent: false },
      { source: "/learn/leadership/courses/feature/:part", destination: "/learn/leadership", permanent: false },
      { source: "/learn/leadership/leading-others/:path*", destination: "/learn/leadership/courses/:path*", permanent: true },
      ...retiredAreaSlugs().map(([id, slug]) => ({ source: `/learn/leadership/practice/${id}`, destination: `/learn/leadership/practice/${slug}`, permanent: true })),
    ];
  },
};

export default nextConfig;
