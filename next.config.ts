import type { NextConfig } from "next";
import { dsdZoneRewrites } from "./lib/dsd-zone";
import { retiredAreaSlugs } from "./lib/leadership/areas";

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  images: { qualities: [75, 90] },
  async rewrites() { return dsdZoneRewrites(process.env.DHS_DSD_ZONE_ORIGIN); },
  // Earlier addresses for the leadership courses and areas of practice keep working.
  async redirects() {
    return [
      { source: "/learn/leadership/leading-others", destination: "/learn/leadership/courses", permanent: true },
      { source: "/learn/leadership/leading-others/:path*", destination: "/learn/leadership/courses/:path*", permanent: true },
      ...retiredAreaSlugs().map(([id, slug]) => ({ source: `/learn/leadership/practice/${id}`, destination: `/learn/leadership/practice/${slug}`, permanent: true })),
    ];
  },
};

export default nextConfig;
