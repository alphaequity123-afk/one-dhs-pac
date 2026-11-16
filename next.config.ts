import type { NextConfig } from "next";
import { dsdZoneRewrites } from "./lib/dsd-zone";

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  images: { qualities: [75, 90] },
  async rewrites() { return dsdZoneRewrites(process.env.DHS_DSD_ZONE_ORIGIN); },
};

export default nextConfig;
