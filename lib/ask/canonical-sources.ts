import briefs from "../../data/blocks/ref-community-briefs.json";
import foundation from "../../data/blocks/ref-program-foundation.json";
import project from "../workplace/project-practice.json";
import pilot from "../workplace/practice-pilot.json";
import { DHS_EQUITY_POLICY_SLUG, DHS_EQUITY_POLICY_URL } from "./policy-evidence";
import { applicationHref } from "./application-evidence";
import { sitePageHref } from "./site-page-addresses";

/**
 * The program's canonical sources, in one place.
 *
 * Owner direction, December 20, 2026: canonical sources have salience over everything else, people must be able to
 * retrieve them, and Ask speaks as the program's guide rather than only finding passages. Ask and the library search
 * read this register to decide what a question names, which resource to fetch directly and what is placed first.
 *
 * Plain data and plain functions, with no database or server imports, so tests and scripts can use it.
 * Names and phrases here are what people call a source. They are not statements about any community.
 */
export type CanonicalKind = "policy" | "toolkit" | "community-brief" | "tribal-guidance" | "framework" | "program-charter" | "reflection" | "practice-tool";

export type CanonicalSource = {
  /** Stable id used in tests, receipts and the acceptance set. */
  id: string;
  title: string;
  kind: CanonicalKind;
  /** Published resource slugs, the main one first. Child pages (`<slug>--<part>`) belong to the same source. */
  slugs: string[];
  /** The page in this application, or the published document, that is the source's home. */
  address?: string;
  /** What people call it. Lowercase words, used for matching and shown in documentation. */
  aliases: string[];
  /** Where the code or documents establish that this is a canonical source. */
  basis: string;
  /** How its passages reach Ask: fetched by slug here, or supplied by an existing module that is reused. */
  evidence: "by-slug" | "policy-evidence" | "site-page" | "named-reflection" | "named-practice";
};

export const UNDERSTANDING_INTO_ACTION_SLUG = "site-understanding-into-action";
export const TRIBAL_NATIONS_SLUG = "community-tribal-nations";
/** The same three briefs for which the Communities page defers to the responsible offices (lib/communities/briefs.ts). */
export const TRIBAL_DEFERENCE_IDS = ["community-native-american", "community-tribal-nations", "community-alaska-native"];

/**
 * How each community brief is recognized in a question.
 * `bare` phrases are enough on their own. `context` phrases are everyday words that also mean something else
 * (a first name, a nationality, a colour), so they count only beside a word that shows a community is meant,
 * or when the question names the brief.
 */
type BriefNames = { bare?: string[]; context?: string[] };
const BRIEF_NAMES: Record<string, BriefNames> = {
  "african-american": { bare: ["african americans?", "black minnesotans?", "black americans?"], context: ["black"] },
  "alaska-native": { bare: ["alaska natives?", "alaskan natives?"] },
  "american": { bare: ["american culture", "american cultural (?:norms|values|expectations)", "mainstream american"] },
  "amharic": { bare: ["amharic", "amhara"] },
  "arabic-speaking": { bare: ["arabic", "arab americans?", "arabs?"] },
  "bosnian": { bare: ["bosnians?", "bosniaks?", "bosnia"] },
  "burmese": { bare: ["burmese", "burma", "myanmar"] },
  "khmer": { bare: ["khmer", "cambodians?", "cambodia"] },
  "chinese": { bare: ["chinese", "china"] },
  "colombian": { bare: ["colombians?", "colombia"] },
  "cuban": { bare: ["cubans?", "cuba"] },
  "deaf-deafblind-hard-of-hearing": { bare: ["deafblind", "deaf blind", "hard of hearing", "deaf"] },
  "ecuadorian": { bare: ["ecuadorians?", "ecuador"] },
  "ethiopian": { bare: ["ethiopians?", "ethiopia"] },
  "european-american": { bare: ["european americans?", "euro americans?"] },
  "filipino": { bare: ["filipinos?", "filipinas?", "filipinx", "philippines"] },
  "french": { bare: ["french speaking", "french speakers?", "francophones?"], context: ["french"] },
  "guatemalan": { bare: ["guatemalans?", "guatemala"] },
  "hmong": { bare: ["hmong"] },
  "indian": { bare: ["asian indians?", "indian americans?", "from india"], context: ["indians?"] },
  "japanese": { bare: ["japanese", "japan"] },
  "karen": { context: ["karen"] },
  "kenyan": { bare: ["kenyans?", "kenya"] },
  "korean": { bare: ["koreans?", "korea"] },
  "lao": { bare: ["lao", "laotians?", "laos"] },
  "latino": { bare: ["latinos?", "latinas?", "latinx", "latine", "hispanics?", "spanish speaking", "spanish speakers?"] },
  "lebanese": { bare: ["lebanese", "lebanon"] },
  "liberian": { bare: ["liberians?", "liberia"] },
  "mexican": { bare: ["mexicans?", "mexico"] },
  "minnesota": { bare: ["minnesotan? culture", "minnesotan? cultural (?:norms|values|expectations)"] },
  "native-american": { bare: ["native americans?", "american indians?", "indigenous", "native minnesotans?"], context: ["natives?"] },
  "nigerian": { bare: ["nigerians?", "nigeria"] },
  "oromo": { bare: ["oromo"] },
  "puerto-rican": { bare: ["puerto ricans?", "puerto rico"] },
  "rural": { bare: ["rural", "greater minnesota"] },
  "russian-speaking": { bare: ["russian speaking", "russian speakers?"], context: ["russians?"] },
  "salvadoran": { bare: ["salvadorans?", "salvadoreans?", "el salvador"] },
  "somali": { bare: ["somalis?", "somalia"] },
  "thai": { bare: ["thai", "thailand"] },
  // The brief's own search words: tribal nation, Ojibwe, Dakota, sovereignty, consultation, ICWA, Indian policy.
  "tribal-nations": { bare: ["tribal", "tribes?", "ojibwe", "dakota", "icwa", "government to government", "indian affairs", "indian policy", "indian child welfare"] },
  "ukrainian": { bare: ["ukrainians?", "ukraine"] },
  "vietnamese": { bare: ["vietnamese", "vietnam"] },
};

const briefId = (slug: string) => slug.replace(/^community-/, "");
const plain = (pattern: string) => pattern.replace(/\(\?:[^)]*\)/g, "").replace(/[?]/g, "").replace(/\s+/g, " ").trim();

const communityBriefs: CanonicalSource[] = briefs.items.map(item => {
  const id = briefId(item.id);
  const names = BRIEF_NAMES[id];
  if (!names) throw new Error(`Community brief without recognized names: ${item.id}`);
  const called = [...(names.bare ?? []), ...(names.context ?? [])].map(plain);
  return {
    id: item.id, title: item.title, kind: item.id === TRIBAL_NATIONS_SLUG ? "tribal-guidance" : "community-brief", slugs: [item.id], address: `/r/${item.id}`,
    aliases: [...new Set([item.title.toLowerCase(), ...called.flatMap(name => [`${name} brief`, `${name} community brief`, `brief on ${name}`]), ...called])],
    basis: "data/blocks/ref-community-briefs.json (the 42 briefs); docs/COURSE-BRIEF-HANDOFF.md names them the 42 canonical brief IDs",
    evidence: "by-slug",
  } satisfies CanonicalSource;
});

const charterSlugs = foundation.items.map(item => item.id).filter(id => id.startsWith("program-charter-"));

const practiceTools: CanonicalSource[] = [
  ...project.tools.map(tool => ({ title: tool.title, slug: `workplace-project-${tool.id}` })),
  ...pilot.pilots.map(tool => ({ title: tool.title, slug: `workplace-explore-${tool.id}` })),
].map(tool => ({
  id: tool.slug, title: tool.title, kind: "practice-tool", slugs: [tool.slug], address: `/r/${tool.slug}`, aliases: [tool.title.toLowerCase()],
  basis: "lib/workplace/named-practice-evidence.ts: a named lookup that reads current canonical content", evidence: "named-practice",
}));

export const CANONICAL_SOURCES: CanonicalSource[] = [
  {
    id: "dhs-equity-policy", title: "DHS Equity Policy", kind: "policy", slugs: [DHS_EQUITY_POLICY_SLUG, "dhs-equity-policy"], address: DHS_EQUITY_POLICY_URL,
    aliases: ["dhs equity policy", "equity policy", "department of human services equity policy"],
    basis: "lib/ask/policy-evidence.ts (the reviewed reading Ask cites first); data/blocks/ref-program-foundation.json", evidence: "policy-evidence",
  },
  {
    id: "equity-analysis-toolkit", title: "DHS Equity Analysis Toolkit", kind: "toolkit", slugs: ["dhs-equity-analysis-toolkit", "dhs-equity-analysis-toolkit-2"], address: "/learn/equity-toolkit",
    aliases: ["equity analysis toolkit", "dhs equity analysis toolkit", "equity toolkit", "equity analysis tool", "equity scan"],
    basis: "AGENTS.md, owner decisions of November 26, 2026 (preserve the Equity Analysis Toolkit); app/learn/equity-toolkit", evidence: "by-slug",
  },
  ...communityBriefs,
  {
    id: "understanding-into-action", title: "Understanding into Action", kind: "framework", slugs: [UNDERSTANDING_INTO_ACTION_SLUG], address: "/understanding-into-action",
    aliases: ["understanding into action", "understanding into action framework"],
    basis: "lib/ask/understanding-into-action.ts (the application's own framework)", evidence: "site-page",
  },
  {
    id: "program-charter", title: "Program charter", kind: "program-charter", slugs: charterSlugs, address: "/program-foundation",
    aliases: ["program charter", "program foundation", "one dsd charter", "charter of one dsd"],
    basis: "app/program-foundation/page.tsx and lib/program-foundation/charter.ts; data/blocks/ref-program-foundation.json (program-charter-* resources)", evidence: "by-slug",
  },
  {
    id: "workplace-water-reflection", title: "The Water We Swim In", kind: "reflection", slugs: ["workplace-water-reflection"], address: "/r/workplace-water-reflection",
    aliases: ["the water we swim in", "water we swim in"],
    basis: "docs/NOISE-CONSOLIDATION.md: its single canonical catalog record is workplace-water-reflection; lib/workplace/reflection-retrieval.ts", evidence: "named-reflection",
  },
  ...practiceTools,
];

const byId = new Map(CANONICAL_SOURCES.map(source => [source.id, source]));
const bySlug = new Map(CANONICAL_SOURCES.flatMap(source => source.slugs.map(slug => [slug, source] as const)));

export const canonicalSource = (id: string) => byId.get(id);
/** The canonical source a resource belongs to: the resource itself, or the parent of a child page (`parent--part`). */
export function canonicalSourceForSlug(slug: string): CanonicalSource | undefined {
  return bySlug.get(slug) ?? bySlug.get(slug.split("--")[0]);
}
/** True for the source's own resource, false for one of its child pages. */
export const isCanonicalParentSlug = (slug: string) => bySlug.has(slug);
/** Where a result for this slug opens: a site page for a source that is a page, otherwise its resource page. */
export function canonicalHref(slug: string): string {
  const application = applicationHref(slug) ?? sitePageHref(slug);
  if (application) return application;
  const source = bySlug.get(slug);
  return source?.evidence === "site-page" && source.address ? source.address : `/r/${slug}`;
}

/** `named`: the question names the source itself. `topic`: it concerns the community without naming the brief. */
export type CanonicalMatch = { source: CanonicalSource; strength: "named" | "topic"; at: number };

/** Words after a community's name that show a community, its people or its language is meant. */
const COMMUNITY_WORDS = "(?:famil(?:y|ies)|communit(?:y|ies)|people|persons?|individuals?|clients?|refugees?|immigrants?|newcomers?|elders?|parents?|households?|residents?|minnesotans?|americans?|speakers?|speaking|languages?|interpreters?|culture|cultural|background|heritage|youth|students?|women|woman|men|man|children|child|participants?|caregivers?|neighbou?rs?|populations?|diaspora|patients?|applicants?|customers?|members|groups?|organizations?|leaders?|traditions?|customs|history|briefs?|profile)";
/** "brief" used as a noun for a document, not as a request for a short answer. */
const BRIEF_NOUN = /(?<!\b(?:in|be|is|are|was|it|very|quite|really|pretty|too|stay|keep|kept|so|and|but) )\bbriefs?\b(?!\s+(?:answer|summary|overview|explanation|description|note|response|reply|introduction|intro|version|statement|moment|time|while|period|pause|look|list|history|account|outline|update|check|call|chat|conversation|meeting|word|comment|review|report|and\b|but\b|or\b))/;
/** Phrases that contain a community's name but mean something else. They are set aside before matching. */
const NOT_A_COMMUNITY = /\bamerican sign language\b|\bamericans with disabilities act\b|\basian americans?\b|\b(?:north|south) dakota\b|\bdakota county\b|\bnative (?:speakers?|languages?|born|english|plants?|app|apps)\b|\bdeaf ears?\b|\bnew mexico\b|\bfrench (?:fries|press|door|doors)\b|\bchina (?:cabinet|plate|plates)\b|\bkaren_s\b/g;
const ENGAGEMENT = /\b(?:contact\w*|consult\w*|engag\w*|outreach|partner\w*|reach(?:ing)? out|tribal relations|liaison|invit\w*|notify\w*|government|sovereign\w*|treat(?:y|ies)|nations?)\b/;

/** Lowercase words separated by single spaces, so phrases match however they were punctuated. */
export function normalizeQuestion(question: string): string {
  return ` ${question.toLowerCase().replace(/\b([a-z]+)['’]s\b/g, "$1_s").replace(/[^a-z0-9_]+/g, " ").trim()} `;
}

const OTHER_SOURCES: Array<{ id: string; pattern: RegExp }> = [
  { id: "dhs-equity-policy", pattern: /\bequity policy\b/ },
  // "Equity Director Toolkit" is retired (AGENTS.md) and is deliberately not matched here.
  { id: "equity-analysis-toolkit", pattern: /\bequity (?:analysis )?toolkit\b|\bequity analysis tool\b|\bequity scan\b|\bdhs equity analysis\b/ },
  { id: "understanding-into-action", pattern: /\bunderstanding into action\b/ },
  { id: "program-charter", pattern: /\bprogram(?:_s)? (?:charter|foundation)\b|\bcharter (?:of|for) (?:one )?d[sh][ds]\b|\bone d[sh][ds](?: program)? charter\b/ },
  { id: "workplace-water-reflection", pattern: /\bwater we swim in\b/ },
  ...practiceTools.map(tool => ({ id: tool.id, pattern: new RegExp(`\\b${tool.aliases[0].replace(/[^a-z0-9]+/g, " ").trim()}\\b`) })),
];

/**
 * The canonical sources a question names or concerns, in the order they are placed in the evidence.
 * Tribal matters come first: a question about contacting, consulting or engaging Tribal Nations, or one that pairs
 * Native American or Alaska Native communities with engagement, leads with the Tribal Nations guidance.
 */
export function matchCanonicalSources(question: string, max = 3): CanonicalMatch[] {
  let text = normalizeQuestion(question).replace(NOT_A_COMMUNITY, match => " ".repeat(match.length));
  const briefNamed = BRIEF_NOUN.test(text);
  const found = new Map<string, CanonicalMatch>();
  const add = (id: string, at: number, strength: "named" | "topic") => {
    const source = byId.get(id);
    if (!source) return;
    const earlier = found.get(id);
    if (!earlier || (strength === "named" && earlier.strength !== "named")) found.set(id, { source, strength: strength === "named" || earlier?.strength === "named" ? "named" : "topic", at: Math.min(at, earlier?.at ?? at) });
  };
  for (const other of OTHER_SOURCES) {
    const hit = other.pattern.exec(text);
    if (hit) add(other.id, hit.index, "named");
  }
  // Longer and more specific names are read first and set aside, so "American Indian" is never read as "Indian"
  // or "American", and "Indian Affairs" is never read as the brief on people from India.
  const ordered = Object.keys(BRIEF_NAMES).sort((a, b) => rank(a) - rank(b));
  for (const id of ordered) {
    const names = BRIEF_NAMES[id];
    const slug = `community-${id}`;
    for (const name of names.bare ?? []) {
      const pattern = new RegExp(`\\b${name}\\b`, "g");
      for (const hit of text.matchAll(pattern)) add(slug, hit.index, briefNamed ? "named" : "topic");
      text = text.replace(pattern, match => " ".repeat(match.length));
    }
    for (const name of names.context ?? []) {
      const named = new RegExp(`\\b${name}(?: [a-z]+){0,2} briefs?\\b|\\bbriefs? (?:on|about|for|covering|regarding)(?: the| our)? ${name}\\b`).exec(text);
      if (named) { add(slug, named.index, "named"); continue; }
      const beside = new RegExp(`\\b${name}(?: (?:american|minnesotan))? ${COMMUNITY_WORDS}\\b`).exec(text);
      if (beside) add(slug, beside.index, briefNamed ? "named" : "topic");
    }
  }
  // "Karen" beside Burma or Myanmar is the community, not a person's name.
  const karen = /\bkaren\b/.exec(text);
  if (karen && !found.has("community-karen") && /\b(?:burma|burmese|myanmar|karenni)\b/.test(normalizeQuestion(question))) add("community-karen", karen.index, briefNamed ? "named" : "topic");
  // The two culture briefs are named only with "culture" or as a brief: "the Minnesota brief", "the American culture brief".
  for (const [id, pattern] of [["community-minnesota", /(?:^ |\b(?:the|a|our|this|program_s) )minnesota(?: culture)? briefs?\b/], ["community-american", /\bamerican(?: culture)? briefs?\b/]] as const) {
    const hit = pattern.exec(text);
    if (hit) add(id, hit.index, "named");
  }
  // A Tribal matter always gets the full reading of the guidance, whether or not the question calls it a brief.
  const tribalFound = found.get(TRIBAL_NATIONS_SLUG);
  if (tribalFound) tribalFound.strength = "named";
  const tribal = found.get(TRIBAL_NATIONS_SLUG);
  const native = found.get("community-native-american") ?? found.get("community-alaska-native");
  if (!tribal && native && ENGAGEMENT.test(text)) add(TRIBAL_NATIONS_SLUG, -1, "named");
  return [...found.values()].sort((a, b) => Number(b.source.id === TRIBAL_NATIONS_SLUG) - Number(a.source.id === TRIBAL_NATIONS_SLUG) || a.at - b.at).slice(0, max);
}

/** Specific names before general ones. */
function rank(id: string): number {
  return ["tribal-nations", "alaska-native", "native-american", "african-american", "european-american", "indian", "rural", "minnesota", "american"].indexOf(id) + 1 || 100;
}

/** True when the question uses "brief" for a community brief, so it is not read as a request for a short answer. */
export function namesBriefDocument(question: string): boolean {
  return BRIEF_NOUN.test(normalizeQuestion(question));
}

/** A question about Tribal Nations, or about engaging Native American or Alaska Native communities. */
export function concernsTribalMatters(question: string): boolean {
  return matchCanonicalSources(question, 6).some(match => match.source.id === TRIBAL_NATIONS_SLUG);
}
