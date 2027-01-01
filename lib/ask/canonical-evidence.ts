import type postgres from "postgres";
import { words } from "../kb/text";
import { repairSourceLinks, repairedSourceUrl } from "../kb/external-link-repairs";
import { CANONICAL_SOURCES, TRIBAL_NATIONS_SLUG, UNDERSTANDING_INTO_ACTION_SLUG, canonicalSourceForSlug, isCanonicalParentSlug, matchCanonicalSources, type CanonicalMatch } from "./canonical-sources";
import { UNDERSTANDING_INTO_ACTION_SUMMARY } from "./understanding-into-action";
import type { RetrievedPassage } from "./retrieve";

/**
 * Canonical sources come first (owner, December 20, 2026).
 *
 * When a question names a canonical source, or concerns a community that has a brief, that resource is read
 * directly by its address in the library instead of being left to similarity search, and its passages are placed
 * ahead of everything else. Its own child pages may follow it and never replace it.
 */

/** Passages placed first when the question names the source, and when it only concerns the community. */
export const NAMED_PASSAGES = 6;
export const TOPIC_PASSAGES = 3;

/**
 * One bounded read. Each named resource is found by its unique slug and gives its opening passages, plus any of its
 * passages that share a word with the question. Its child pages, found through the parent index, give only passages
 * that share a word with the question, best first, so a brief with many pages stays a small read. A published
 * resource with no indexed passages still returns one row built from its own summary and text, so a canonical
 * source can be found even where indexing is incomplete.
 * $1 is the slugs joined by commas (a slug never contains a comma). $2 is the question's words as a text-search
 * query, or an empty string.
 */
export const CANONICAL_PASSAGES_SQL = `
  with wanted as (
    select t.slug, t.ord from unnest(string_to_array($1, ',')) with ordinality as t(slug, ord)
  ), q as (
    select to_tsquery('english', nullif($2, '')) as query
  ), own as (
    select r.id, w.ord from resources r join wanted w on w.slug = r.slug where r.status::text = 'published'
  ), found as (
    select r.id as resource_id, 0 as child, o.ord, p.id as passage_id, coalesce(p.ordinal, 0) as ordinal, coalesce(p.heading, '') as heading,
           coalesce(p.content, concat_ws(E'\\n\\n', nullif(r.summary, ''), nullif(left(r.body, 1600), ''))) as content,
           coalesce(ts_rank_cd(p.fts, q.query), 0) as rank
    from own o join resources r on r.id = o.id cross join q
    left join passages p on p.resource_id = r.id and (p.ordinal < 8 or p.fts @@ q.query)
    union all
    (select c.id, 1, o.ord, p.id, p.ordinal, p.heading, p.content, ts_rank_cd(p.fts, q.query)
     from own o join resources c on c.parent_id = o.id and c.status::text = 'published' cross join q
     join passages p on p.resource_id = c.id and p.fts @@ q.query
     order by ts_rank_cd(p.fts, q.query) desc, c.position, p.ordinal
     limit 16)
  ), kept as (
    select f.*, row_number() over (partition by f.resource_id order by f.rank desc, f.ordinal) as place from found f
  )
  select k.resource_id, r.slug, r.title, r.kind, r.tier::text as tier, r.collection_id, r.source_url, parent.title as parent_title,
         k.child, k.ord, k.passage_id, k.ordinal, k.heading, k.content
  from kept k
  join resources r on r.id = k.resource_id
  left join resources parent on parent.id = r.parent_id
  where k.place <= 10 and (r.parent_id is null or parent.status::text = 'published')
  order by k.child, k.ord, k.rank desc, k.ordinal
  limit 64`;

export type CanonicalRow = {
  resource_id: string; slug: string; title: string; kind: string; tier: string | null; collection_id: string | null; source_url: string | null;
  parent_title: string | null; child: number; ord: number | string; passage_id: string | number | null; ordinal: number; heading: string; content: string | null;
};

const FRAMEWORK_SOURCE = CANONICAL_SOURCES.find(source => source.id === "understanding-into-action")!;

/** The application's own description of its framework, as a passage Ask can cite. Nothing is read from the database. */
export function frameworkPassage(): RetrievedPassage {
  return { passageId: -7001, resourceId: "00000000-ca00-4000-8000-000000000001", slug: UNDERSTANDING_INTO_ACTION_SLUG, title: FRAMEWORK_SOURCE.title, kind: "guide", tier: null, collection: null, parentTitle: null,
    sourceUrl: null, heading: "The application's own framework", content: UNDERSTANDING_INTO_ACTION_SUMMARY, score: 1, keywordRank: 1, semanticRank: null, canonicalSource: FRAMEWORK_SOURCE.id };
}

/** Slugs to read for these matches. Sources that another module supplies before search runs are not read again. */
export function slugsToFetch(matches: CanonicalMatch[]): string[] {
  return matches.filter(match => match.source.evidence === "by-slug" || match.source.evidence === "policy-evidence").flatMap(match => match.source.slugs);
}

const GENERIC = new Set(["brief", "briefs", "community", "communities", "say", "says", "summarize", "summary", "cover", "covers", "describe", "describes", "minnesota", "minnesotans", "guidance", "family", "families"]);

/** The question's own words, without the names of the sources it mentions: what to look for inside those sources. */
export function canonicalTerms(question: string, matches: CanonicalMatch[]): string[] {
  const named = new Set(matches.flatMap(match => match.source.aliases.flatMap(alias => words(alias))));
  return [...new Set(words(question))].filter(word => /^[a-z0-9]+$/.test(word) && !named.has(word) && !GENERIC.has(word)).slice(0, 16);
}

export async function fetchCanonicalRows(db: postgres.Sql, slugs: string[], terms: string[] = []): Promise<CanonicalRow[]> {
  const safe = slugs.filter(slug => /^[a-z0-9][a-z0-9-]{0,199}$/.test(slug)).slice(0, 40);
  if (!safe.length) return [];
  return db.unsafe<CanonicalRow[]>(CANONICAL_PASSAGES_SQL, [safe.join(","), terms.filter(term => /^[a-z0-9]+$/.test(term)).join(" | ")]);
}


/**
 * Choose and order the passages of each matched source: the source's own resource first, then the passages of the
 * source and its child pages that share the most words with the question. Pure, so it is tested without a database.
 */
export function orderCanonical(rows: CanonicalRow[], matches: CanonicalMatch[], question: string): RetrievedPassage[] {
  const routed = matches.filter(match => match.source.evidence !== "named-reflection" && match.source.evidence !== "named-practice");
  if (!routed.length) return [];
  const budget = routed.some(match => match.strength === "named") ? NAMED_PASSAGES : TOPIC_PASSAGES;
  const each = Math.max(2, Math.floor(budget / routed.length));
  const terms = canonicalTerms(question, matches);
  const out: RetrievedPassage[] = [];
  for (const match of routed) {
    if (match.source.evidence === "site-page") { out.push(frameworkPassage()); continue; }
    const family = rows.filter(row => canonicalSourceForSlug(row.slug)?.id === match.source.id && (row.content ?? "").trim())
      .map((row, index) => {
        const text = `${row.heading} ${row.title} ${row.content}`.toLowerCase();
        return { row, index, own: isCanonicalParentSlug(row.slug), score: terms.reduce((n, term) => n + (text.includes(term) ? 1 : 0), 0) };
      });
    const best = (a: typeof family[number], b: typeof family[number]) => b.score - a.score || Number(b.own) - Number(a.own) || a.index - b.index;
    const first = family.filter(item => item.own).sort(best)[0];
    const rest = family.filter(item => item !== first).sort(best);
    for (const item of [...(first ? [first] : []), ...rest].slice(0, each)) out.push(passageFrom(item.row, match.source.id, out.length));
  }
  return out;
}

function passageFrom(row: CanonicalRow, sourceId: string, position: number): RetrievedPassage {
  return {
    // A resource read from its own text has no passage row: it gets a negative id, like other program evidence.
    passageId: row.passage_id === null ? -(7100 + position) : Number(row.passage_id), resourceId: row.resource_id, slug: row.slug, title: row.title, kind: row.kind, tier: row.tier,
    collection: row.collection_id, parentTitle: row.parent_title, sourceUrl: repairedSourceUrl(row.source_url), heading: row.heading, content: repairSourceLinks(row.content ?? ""),
    score: 1, keywordRank: null, semanticRank: null, canonicalSource: sourceId,
  };
}

/**
 * One opening passage from each program record an acronym names, in the map's order: the passage that shares the
 * most words with the question, else the record's first. Pinned so Ask's re-ranking keeps it. Pure, so it is tested.
 */
export function preferredPassages(rows: CanonicalRow[], slugs: string[], terms: string[]): RetrievedPassage[] {
  return slugs.flatMap((slug, place) => {
    const own = rows.filter(row => row.slug === slug && !Number(row.child) && (row.content ?? "").trim());
    if (!own.length) return [];
    const score = (row: CanonicalRow) => { const text = `${row.heading} ${row.content}`.toLowerCase(); return terms.reduce((n, term) => n + (text.includes(term) ? 1 : 0), 0); };
    const best = [...own].sort((a, b) => score(b) - score(a) || a.ordinal - b.ordinal)[0];
    return [{ passageId: best.passage_id === null ? -(8300 + place) : Number(best.passage_id), resourceId: best.resource_id, slug: best.slug, title: best.title, kind: best.kind, tier: best.tier,
      collection: best.collection_id, parentTitle: best.parent_title, sourceUrl: repairedSourceUrl(best.source_url), heading: best.heading, content: repairSourceLinks(best.content ?? ""),
      score: 1, keywordRank: null, semanticRank: null, pinned: true }];
  });
}

const RESULT_WINDOW = 8;
const titleKey = (value: string) => ` ${value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;

/**
 * Order search results by salience, after the database has ranked them.
 * 1. A resource the question names by its title is not outranked by its own child pages.
 * 2. With no canonical source already placed first, a canonical resource among the leading results moves ahead of
 *    the other resources shown with it. Nothing is added and nothing outside the leading results moves.
 */
export function applySalience<T extends { slug: string; resourceId: string; title: string; parentTitle: string | null }>(rows: T[], question: string, canonicalPlaced: boolean): T[] {
  let ordered = [...rows];
  const asked = titleKey(question);
  const parents = new Set(ordered.filter(row => row.parentTitle && row.slug.includes("--") && asked.includes(titleKey(row.parentTitle))).map(row => row.slug.split("--")[0]));
  for (const parent of parents) {
    const own = ordered.findIndex(row => row.slug === parent);
    const child = ordered.findIndex(row => row.slug.startsWith(`${parent}--`));
    if (own > child && child >= 0) ordered = [...ordered.slice(0, child), ordered[own], ...ordered.slice(child, own), ...ordered.slice(own + 1)];
  }
  if (canonicalPlaced) return ordered;
  const seen = new Set<string>();
  let end = ordered.length;
  for (let i = 0; i < ordered.length; i += 1) {
    if (!seen.has(ordered[i].resourceId) && seen.size === RESULT_WINDOW) { end = i; break; }
    seen.add(ordered[i].resourceId);
  }
  const leading = ordered.slice(0, end);
  return [...leading.filter(row => canonicalSourceForSlug(row.slug)), ...leading.filter(row => !canonicalSourceForSlug(row.slug)), ...ordered.slice(end)];
}

/**
 * Two communities whose names share the same two words: American Indian (Native American) people, and Indian
 * American (Asian Indian) people. Search by words and by meaning both confuse them, so a question about one was
 * answered with a reading about the other (measured 2026-12-20: "American Indian communities in Minnesota" cited a
 * history of Minnesota's Indian American community). When the question names one and not the other, readings that
 * are plainly about the other are left out. A question that names both, or neither, is not filtered.
 */
const NATIVE_SOURCES = new Set(["community-native-american", "community-alaska-native", TRIBAL_NATIONS_SLUG]);
const ABOUT_PEOPLE_FROM_INDIA = /\b(?:indian[- ]americans?|asian[- ]indians?|south[- ]asians?|southern[- ]asia|india)\b/i;
const ABOUT_NATIVE_PEOPLE = /\b(?:american[- ]indians?|native[- ]americans?|alaska[n]?[- ]natives?|indian (?:elder desk|policy)|tribal[- ]nations?)\b/i;
const INDIA_SLUGS = /^(?:community-indian|cultural-intelligence-indian|cq-southern-asia)(?:--|$)/;

export function lookalikeCommunityFilter(question: string): ((row: { slug: string; title: string }) => boolean) | null {
  const named = new Set(matchCanonicalSources(question, 6).map(match => match.source.id));
  const native = /\bindian (?:education|child welfare|health service)\b/i.test(question) || ABOUT_NATIVE_PEOPLE.test(question) || [...named].some(id => NATIVE_SOURCES.has(id));
  const india = ABOUT_PEOPLE_FROM_INDIA.test(question) || named.has("community-indian");
  if (native === india) return null;
  if (native) return row => !INDIA_SLUGS.test(row.slug) && !ABOUT_PEOPLE_FROM_INDIA.test(`${row.title} ${row.slug.replace(/-/g, " ")}`);
  return row => !NATIVE_SOURCES.has(row.slug.split("--")[0]) && !ABOUT_NATIVE_PEOPLE.test(`${row.title} ${row.slug.replace(/-/g, " ")}`);
}

export { matchCanonicalSources };

/**
 * The passages the writer reads, when re-ranking is off: the leading passages, with any pinned passage further down the
 * list (the HCBS guidance for a policy change, the record an acronym names, the application's own facts) swapped in for
 * the last ordinary search results, so what was supplied on purpose always reaches the answer. Pure, so it is tested.
 */
export function withPinnedPassages<T extends { pinned?: boolean; canonicalSource?: string }>(passages: T[], count: number, pool = passages.length): T[] {
  let chosen = passages.slice(0, count);
  for (const pinned of passages.slice(count, pool).filter(p => p.pinned)) {
    let last = -1;
    for (let i = chosen.length - 1; i >= 0; i -= 1) if (!chosen[i].pinned && !chosen[i].canonicalSource) { last = i; break; }
    if (last < 0) break;
    chosen = [...chosen.slice(0, last), ...chosen.slice(last + 1), pinned];
  }
  return chosen;
}

/** A change to an approved waiver: an amendment, a renewal, a new waiver or a change in how its rates are set. */
const WAIVER_CHANGE = /\b(?:amend\w*|renew\w*|1915\s?\(?c\)?|new waivers?|waiver plans?|rates?|rate[- ]setting|methods? and standards)\b/i;

/**
 * Told to the writer when the HCBS equity-questions guidance is given for a waiver change, so the answer routes the
 * person to the application's HCBS tools and names the federal public comment process (measured 2026-12-21: asked
 * how to use the Toolkit on a waiver amendment lowering service limits, Ask gave general Toolkit steps and never
 * mentioned public comment).
 */
export function waiverChangeGuidance(question: string, passages: ReadonlyArray<{ slug: string }>): string {
  if (!WAIVER_CHANGE.test(question) || !passages.some(p => p.slug === "hcbs-equity-questions")) return "";
  return "\nThis is a change to a home and community-based services waiver. Use the passage on equity questions for HCBS policy changes: point the person to the HCBS policy and program tools it names for this kind of change, and say that a substantive waiver amendment or renewal goes through the federal public input process, with a public comment period completed at least 30 days before the change takes effect or goes to CMS, and its own consultation with federally recognized Tribes (42 CFR 441.304(f)); for a change in how rates are set, the public notice the same rules call for (42 CFR 441.304(e)). Present it as part of doing the change well: a chance to hear from the people it affects in time to change the draft.";
}
