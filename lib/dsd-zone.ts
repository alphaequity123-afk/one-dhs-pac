/** The agency app owns these routes; the complete division program supplies the remaining legacy routes. */
export function dsdZoneRewrites(origin?: string) {
  if (!origin) return { beforeFiles: [], afterFiles: [], fallback: [] };
  const url = new URL(origin);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('DHS_DSD_ZONE_ORIGIN must be an HTTP(S) origin without credentials or a path.');
  }
  const base = url.origin;
  return {
    beforeFiles: [
      // These Amplify Equity pages live in the division program; without this the agency's Amplify route answers "not found".
      ...['ideas', 'co-leads', 'well-being'].map(page => ({ source: `/one-dsd/amplify/${page}`, destination: `${base}/one-dsd/amplify/${page}` })),
      { source: '/dsd-static/:path*', destination: `${base}/dsd-static/:path*` },
      { source: '/dsd-api/ask', destination: `${base}/api/ask` },
    ],
    afterFiles: [],
    fallback: [{ source: '/:path*', destination: `${base}/:path*` }],
  };
}
