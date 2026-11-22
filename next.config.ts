import type { NextConfig } from "next";
import { dsdZoneRewrites } from "./lib/dsd-zone";
import { retiredAreaSlugs } from "./lib/leadership/areas";

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  images: { qualities: [75, 90] },
  // The Word, Excel, PowerPoint and PDF exporters load from node_modules at run time instead of being bundled.
  serverExternalPackages: ["docx", "exceljs", "pptxgenjs", "jszip", "pdfkit", "pdfjs-dist"],
  outputFileTracingIncludes: {
    "/api/downloads/r/[slug]": ["./node_modules/pdfjs-dist/standard_fonts/LiberationSans-*.ttf", "./node_modules/pdfjs-dist/standard_fonts/LICENSE_LIBERATION"],
  },
  async rewrites() { return dsdZoneRewrites(process.env.DHS_DSD_ZONE_ORIGIN); },
  // Earlier addresses for the leadership courses and areas of practice keep working.
  async redirects() {
    return [
      { source: "/learn/leadership/leading-others", destination: "/learn/leadership/courses", permanent: true },
      // Owner decision 2026-11-22: the leadership films are retired; their addresses open the Leadership page.
      { source: "/learn/leadership/courses/feature", destination: "/learn/leadership", permanent: false },
      { source: "/learn/leadership/courses/feature/:part", destination: "/learn/leadership", permanent: false },
      { source: "/learn/leadership/leading-others/:path*", destination: "/learn/leadership/courses/:path*", permanent: true },
      // One DSD: The Water We Swim In is a reading now; the course pages open the essay.
      ...(process.env.PAC_UNIT === "dsd" ? ["/learn/water-we-swim-in", "/learn/water-we-swim-in/course", "/learn/water-we-swim-in/collection", "/learn/water-we-swim-in/module-:n"]
        .map(source => ({ source, destination: "/learn/water-we-swim-in/essay", permanent: false })) : []),
      ...retiredAreaSlugs().map(([id, slug]) => ({ source: `/learn/leadership/practice/${id}`, destination: `/learn/leadership/practice/${slug}`, permanent: true })),
    ];
  },
};

export default nextConfig;
