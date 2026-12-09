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

/**
 * The golden file types its expectations: resource, reading, path, brief,
 * page, org, scenario, program and agency. A citation names a resource, so
 * only "resource:" entries (and bare slugs, which mean the same) can be
 * checked by comparing against what was cited. The rest describe pages,
 * readings and outside bodies that a citation does not carry, and counting
 * them as misses would understate retrieval rather than measure it.
 */
export const CHECKABLE_KINDS = new Set(["resource"]);

/** The kind of an entry: "resource:x" -> "resource"; a bare slug counts as a resource. */
export function expectedKind(entry) {
  if (typeof entry !== "string") return null;
  const at = entry.indexOf(":");
  return at >= 0 ? entry.slice(0, at).trim().toLowerCase() : "resource";
}

/** True when this expectation can be judged against the citations at all. */
export function isCheckable(entry) {
  return CHECKABLE_KINDS.has(expectedKind(entry)) && Boolean(expectedSlug(entry));
}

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
  const all = Array.isArray(expected) ? expected : [];
  const want = all.filter(isCheckable).map(expectedSlug).filter(Boolean);
  const unchecked = all.length - want.length;
  const got = new Set(citedSlugs(citations));
  if (!want.length) return { applicable: false, unchecked, found: [], missing: [], hitRate: 1, anyFound: true };
  const found = want.filter(slug => got.has(slug));
  return {
    applicable: true,
    unchecked,
    found,
    missing: want.filter(slug => !got.has(slug)),
    hitRate: found.length / want.length,
    anyFound: found.length > 0,
  };
}

/**
 * The two identifier spaces.
 *
 * A golden case names its source the way the library addresses it
 * ("resource:pn-equity-in-practice"); a citation carries the slug of the
 * resource record ("equity-in-practice-six-perspectives-and-seven-questions").
 * Both reach the same material — /library/pn-equity-in-practice renders the
 * page titled "Equity in Practice: six perspectives and seven questions" —
 * so comparing the strings alone reports a miss on a correct answer.
 *
 * Resolving the expected slug to the title its page reports gives a shared
 * ground. It costs one ordinary page fetch per distinct source, no model
 * call, and the results are reused across the run.
 */

const titleOf = html => {
  const match = /<title>([^<]*)<\/title>/i.exec(html ?? "");
  if (!match) return null;
  // "Equity in Practice: six perspectives | One DSD People, Access and Culture"
  return match[1].split("|")[0].trim().toLowerCase() || null;
};

/** Ask the site what each expected source is called. Unresolvable entries are left out. */
export async function resolveExpectedTitles(base, entries, fetchImpl = fetch) {
  const titles = new Map();
  for (const slug of new Set(entries.map(expectedSlug).filter(Boolean))) {
    try {
      const response = await fetchImpl(new URL(`/library/${slug}`, base));
      if (!response.ok) continue;
      const title = titleOf(await response.text());
      if (title) titles.set(slug, title);
    } catch { /* an unreachable page simply has no title to match on */ }
  }
  return titles;
}

/** Compare on the slug, and on the resolved title where the slug did not match. */
export function compareSourcesWithTitles(expected, citations, titles = new Map()) {
  const direct = compareSources(expected, citations);
  if (!direct.applicable || !direct.missing.length || !titles.size) return direct;
  const cited = new Set(
    (Array.isArray(citations) ? citations : [])
      .map(c => (typeof c?.title === "string" ? c.title.trim().toLowerCase() : null))
      .filter(Boolean),
  );
  const stillMissing = direct.missing.filter(slug => {
    const title = titles.get(slug);
    return !(title && cited.has(title));
  });
  const want = direct.found.length + direct.missing.length;
  const found = want - stillMissing.length;
  return { applicable: true, found: direct.found, missing: stillMissing, hitRate: found / want, anyFound: found > 0 };
}
