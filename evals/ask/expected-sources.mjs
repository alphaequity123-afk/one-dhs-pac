/**
 * Did the answer actually cite the source the question was written against?
 *
 * 132 of the golden cases carry an `expectedSources` list naming the resource
 * that should answer them. Until now nothing read it: the grader checked that
 * a library answer cited *something*, not that it cited the right thing. So
 * the harness could not tell a well-written answer from the wrong source
 * apart from a well-written answer from the right one.
 *
 * That matters most for the retrieval work. Reranking, splitting a two-part
 * question and pulling in neighbouring passages all change which sources
 * reach the writer, and none of them could be judged by a harness that never
 * looked at which sources arrived.
 *
 * An entry is written as "resource:<slug>", and a citation carries the slug
 * it came from.
 */

/** "resource:ja-language-access-checklist" -> "ja-language-access-checklist" */
export function expectedSlug(entry) {
  if (typeof entry !== "string") return null;
  const at = entry.indexOf(":");
  const slug = (at >= 0 ? entry.slice(at + 1) : entry).trim().toLowerCase();
  return slug || null;
}

/** The slugs an answer actually cited. */
export function citedSlugs(citations) {
  if (!Array.isArray(citations)) return [];
  return citations.map(c => (typeof c?.slug === "string" ? c.slug.trim().toLowerCase() : null)).filter(Boolean);
}

/**
 * Compare the two.
 *
 *   found    - expected sources that were cited
 *   missing  - expected sources that were not
 *   hitRate  - the share of expected sources cited
 *   anyFound - whether at least one was, which is the pass condition:
 *              a question can often be answered well from one of several
 *              related resources, so requiring all of them would fail
 *              answers that are not wrong.
 */
export function compareSources(expected, citations) {
  const want = (Array.isArray(expected) ? expected : []).map(expectedSlug).filter(Boolean);
  const got = new Set(citedSlugs(citations));
  if (!want.length) return { applicable: false, found: [], missing: [], hitRate: 1, anyFound: true };
  const found = want.filter(slug => got.has(slug));
  return {
    applicable: true,
    found,
    missing: want.filter(slug => !got.has(slug)),
    hitRate: found.length / want.length,
    anyFound: found.length > 0,
  };
}
