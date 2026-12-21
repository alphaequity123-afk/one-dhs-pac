import redirects from "../../data/media/self-directed-redirects.json";

export type DataRedirect = { source: string; destination: string; permanent: boolean };

const DATA = /^\/learning\/self-directed\/data\/[A-Z]\d{2}-[0-9a-f]{12}\.json$/;

/**
 * The self-directed course player's data files carry a fingerprint in their names. When a course was revised, the
 * original application kept the earlier name working by sending it to the new file (its
 * config/legacy-course-data-redirects.json, copied unchanged to data/media/self-directed-redirects.json), so a
 * player page that was open, or cached, before the revision still loads. The same 89 addresses forward here.
 */
export function selfDirectedRedirects(): DataRedirect[] {
  const list = redirects as DataRedirect[];
  for (const rule of list) {
    if (!DATA.test(rule.source) || !DATA.test(rule.destination) || rule.permanent !== false)
      throw new Error("Unexpected self-directed data redirect: " + rule.source);
  }
  return list.map(({ source, destination, permanent }) => ({ source, destination, permanent }));
}
