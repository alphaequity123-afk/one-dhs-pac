import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
vi.mock("server-only", () => ({}));

type Row = Record<string, unknown>;
const fixture = vi.hoisted(() => ({ search: [] as Row[], canonical: (_slugs: string[]) => [] as Row[], calls: { unsafe: [] as string[][], search: 0 } }));
vi.mock("@/lib/db", () => ({
  databaseConfigured: () => true,
  sql: () => Object.assign(async (parts: TemplateStringsArray, ...values: unknown[]) => {
    const text = parts.join("");
    // The two named lookups that run before search: practice tools and the Water We Swim In reflection.
    if (text.includes("r.slug=any")) return (values[0] as string[]).map((slug, i) => ({ id: `00000000-0000-4000-8000-00000000010${i}`, slug, title: slug, kind: "practice", tier: null, body: "Current practice resource.", source_url: null }));
    if (text.includes("workplace-water-reflection")) return [{ passage_id: "900", resource_id: "00000000-0000-4000-8000-000000000900", slug: "workplace-water-reflection", title: "The Water We Swim In", kind: "reflection", tier: "foundational", heading: "Prompts", content: "Five prompts." }];
    fixture.calls.search += 1;
    return fixture.search;
  }, {
    // Called without parameters for a fixed fragment of the search query, and with them for the read by slug.
    unsafe: (_query: string, params?: string[]) => {
      if (!params) return "";
      const slugs = params[0].split(",");
      fixture.calls.unsafe.push(slugs);
      return (async () => fixture.canonical(slugs))();
    },
  }),
}));
vi.mock("@/lib/ask/openai", () => ({ aiConfigured: () => false, embed: vi.fn(), MODELS: { answer: () => "test", rerank: () => "test" }, respond: vi.fn(), respondStream: vi.fn() }));

import briefs from "@/data/blocks/ref-community-briefs.json";
import { CANONICAL_SOURCES, canonicalHref, canonicalSourceForSlug, matchCanonicalSources, namesBriefDocument, TRIBAL_DEFERENCE_IDS } from "@/lib/ask/canonical-sources";
import { applySalience, orderCanonical, slugsToFetch, type CanonicalRow } from "@/lib/ask/canonical-evidence";
import { retrieve } from "@/lib/ask/retrieve";
import { ANSWER_INSTRUCTIONS, CANONICAL_LABEL, evidenceBlock } from "@/lib/ask/compose";
import { responseShape } from "@/lib/ask/response-shape";
import { keepTribalDeference, tribalDeferenceApplies, TRIBAL_DEFERENCE_SENTENCE } from "@/lib/ask/tribal-deference";
import { practiceEvidence } from "@/lib/dsd-practice/resources";
import { guideForQuestion } from "@/lib/dsd-practice/guides";
import { DHS_EQUITY_POLICY_SLUG } from "@/lib/ask/policy-evidence";
import { UNDERSTANDING_INTO_ACTION_PARAGRAPHS, understandingIntoActionAnswer } from "@/lib/ask/understanding-into-action";
import { askCitationHref } from "@/lib/ask/citation-href";
import { NATIVE_DEFERENCE_COMMUNITY_IDS } from "@/lib/communities/briefs";
import { GET as search } from "@/app/api/search/route";

const routed = (question: string) => matchCanonicalSources(question).map(match => match.source.id);
const strength = (question: string) => matchCanonicalSources(question).map(match => `${match.source.id}:${match.strength}`);

type Case = { id: string; source: string; form: "name" | "situation" | "other"; question: string; expect: string[]; maxRank: number; title: string; ask?: boolean };
const cases: Case[] = readFileSync(new URL("../evals/ask/canonical-retrieval.jsonl", import.meta.url), "utf8").split("\n").filter(Boolean).map(line => JSON.parse(line));
const expected = (entry: Case, slug: string) => entry.expect.some(want => want.endsWith("*") ? slug.startsWith(want.slice(0, -1)) : want === slug);

/** A row as the database returns it for a resource read directly by slug. */
const canonicalRow = (slug: string, over: Partial<CanonicalRow> = {}): CanonicalRow => ({
  resource_id: `res-${slug}`, slug, title: canonicalSourceForSlug(slug)?.title ?? slug, kind: "community_brief", tier: "reference", collection_id: null, source_url: null,
  parent_title: slug.includes("--") ? canonicalSourceForSlug(slug)?.title ?? null : null, child: slug.includes("--") ? 1 : 0, ord: 1, passage_id: `${1000 + slug.length}`, ordinal: 0, heading: "Overview", content: `Text of ${slug}.`, ...over,
});
/** A row as the search function returns it. */
const searchRow = (slug: string, n: number, over: Row = {}): Row => ({
  passage_id: String(n), resource_id: `res-${slug}`, score: 1 / n, keyword_rank: String(n), semantic_rank: null, slug, title: slug, kind: "guide", tier: null, collection_id: null,
  parent_title: null, source_url: null, heading: "", content: `Search text of ${slug}.`, primary_home: null, topic_tags: null, provenance_type: null, ...over,
});

beforeEach(() => {
  vi.stubEnv("PAC_UNIT", "dsd");
  fixture.search = [];
  fixture.canonical = slugs => slugs.map(slug => canonicalRow(slug));
  fixture.calls.unsafe = [];
  fixture.calls.search = 0;
});

describe("the canonical register", () => {
  it("lists every community brief once, by the name the program gives it", () => {
    const listed = CANONICAL_SOURCES.filter(source => source.kind === "community-brief" || source.kind === "tribal-guidance");
    expect(listed).toHaveLength(42);
    expect(listed.map(source => source.id)).toEqual(briefs.items.map(item => item.id));
    for (const item of briefs.items) expect(canonicalSourceForSlug(item.id)?.title).toBe(item.title);
  });
  it("includes the policy, the toolkit, the Tribal Nations guidance, the framework and the program charter", () => {
    const ids = CANONICAL_SOURCES.map(source => source.id);
    for (const id of ["dhs-equity-policy", "equity-analysis-toolkit", "community-tribal-nations", "understanding-into-action", "program-charter", "workplace-water-reflection"]) expect(ids).toContain(id);
    expect(canonicalSourceForSlug(DHS_EQUITY_POLICY_SLUG)?.id).toBe("dhs-equity-policy");
    expect(canonicalSourceForSlug("dhs-equity-analysis-toolkit--the-eight-step-loop")?.id).toBe("equity-analysis-toolkit");
    expect(canonicalSourceForSlug("program-charter-information-and-privacy")?.id).toBe("program-charter");
    expect(CANONICAL_SOURCES.find(source => source.id === "program-charter")!.slugs).toHaveLength(16);
    expect(new Set(ids).size).toBe(ids.length);
    for (const source of CANONICAL_SOURCES) { expect(source.aliases.length).toBeGreaterThan(0); expect(source.basis).not.toBe(""); expect(source.slugs.length).toBeGreaterThan(0); }
  });
  it("treats a brief's child pages as part of the brief, and older guides as something else", () => {
    expect(canonicalSourceForSlug("community-hmong--history")?.id).toBe("community-hmong");
    expect(canonicalSourceForSlug("cultural-intelligence-hmong--art")).toBeUndefined();
    expect(canonicalSourceForSlug("gc-using-community-briefs")).toBeUndefined();
    expect(canonicalSourceForSlug("training-assertive-communication-all-staff")).toBeUndefined();
  });
  it("defers on the same three briefs as the Communities page", () => {
    expect([...TRIBAL_DEFERENCE_IDS].sort()).toEqual(NATIVE_DEFERENCE_COMMUNITY_IDS.map(id => `community-${id}`).sort());
  });
  it("opens the framework at its own page and every other source at its resource", () => {
    expect(canonicalHref("site-understanding-into-action")).toBe("/understanding-into-action");
    expect(canonicalHref("community-hmong")).toBe("/r/community-hmong");
    expect(canonicalHref("anything-else")).toBe("/r/anything-else");
  });
});

describe("naming a canonical source", () => {
  it("recognizes each brief by name and by a neutral situation", () => {
    for (const entry of cases.filter(item => item.form !== "other")) {
      const matches = matchCanonicalSources(entry.question);
      expect(matches[0]?.source.id, entry.question).toBe(entry.source);
      if (entry.form === "name") expect(matches[0].strength, entry.question).toBe("named");
    }
  });
  it("recognizes the questions measured on the live site", () => {
    expect(strength("What does the Hmong community brief say about history in Minnesota?")).toEqual(["community-hmong:named"]);
    expect(strength("Summarize the Somali community brief in a few points.")).toEqual(["community-somali:named"]);
    expect(strength("What should a case manager keep in mind when first meeting a Karen family?")).toEqual(["community-karen:topic"]);
    expect(strength("What barriers to services does the rural Minnesota brief describe?")).toEqual(["community-rural:named"]);
  });
  it("reads Karen as the community only when the wording shows it", () => {
    for (const question of ["a Karen family", "the Karen community in Saint Paul", "Karen people", "Karen refugees", "an interpreter for the Karen language", "the Karen brief", "a brief on Karen Minnesotans"]) expect(routed(question), question).toEqual(["community-karen"]);
    for (const question of ["My supervisor Karen wants the report by Friday.", "Karen's feedback felt harsh. What should I say?", "How do I tell Karen I disagree?", "Karen and I disagree about the agenda."]) expect(routed(question), question).toEqual([]);
  });
  it("keeps Burmese and Karen as two briefs", () => {
    expect(routed("Burmese families")).toEqual(["community-burmese"]);
    expect(routed("Burmese and Karen refugees")).toEqual(["community-burmese", "community-karen"]);
    expect(routed("Karen people who came from Burma")).toEqual(["community-karen", "community-burmese"]);
  });
  it("reads Indian as people from India, and American Indian as Native American", () => {
    expect(routed("an Indian family")).toEqual(["community-indian"]);
    expect(routed("the Indian brief")).toEqual(["community-indian"]);
    expect(routed("Asian Indian elders")).toEqual(["community-indian"]);
    expect(routed("American Indian elders")).toEqual(["community-native-american"]);
    expect(routed("Indian Health Service eligibility")).toEqual([]);
    expect(routed("Who is at the Office of Indian Affairs?")).toEqual(["community-tribal-nations"]);
    expect(routed("the Indian Child Welfare Act")).toEqual(["community-tribal-nations"]);
  });
  it("does not read American, Minnesota or French as a community without the wording for it", () => {
    for (const question of ["American Sign Language interpreters", "the Americans with Disabilities Act", "Asian American history month", "How does Minnesota fund waivers?", "French fries", "What is the Minnesota Olmstead Plan?", "a Hmong American family"]) {
      expect(routed(question).filter(id => ["community-american", "community-minnesota", "community-french"].includes(id)), question).toEqual([]);
    }
    expect(routed("the American culture brief")).toEqual(["community-american"]);
    expect(routed("How does American culture shape meetings?")).toEqual(["community-american"]);
    expect(routed("the Minnesota brief")).toEqual(["community-minnesota"]);
    expect(routed("What does Minnesota culture expect in a meeting?")).toEqual(["community-minnesota"]);
    expect(routed("a French-speaking family")).toEqual(["community-french"]);
    expect(routed("the French brief")).toEqual(["community-french"]);
    expect(routed("the Bosnian Minnesota brief")).toEqual(["community-bosnian"]);
    expect(routed("African American families")).toEqual(["community-african-american"]);
    expect(routed("European American families")).toEqual(["community-european-american"]);
  });
  it("keeps rural, Latino and the national-origin briefs distinct", () => {
    expect(routed("the rural Minnesota brief")).toEqual(["community-rural"]);
    expect(routed("services in Greater Minnesota")).toEqual(["community-rural"]);
    expect(routed("a Latino family")).toEqual(["community-latino"]);
    expect(routed("a Mexican family")).toEqual(["community-mexican"]);
    expect(routed("Latino families from Mexico and Guatemala")).toEqual(["community-latino", "community-mexican", "community-guatemalan"]);
    expect(routed("a family from New Mexico")).toEqual([]);
  });
  it("keeps Ethiopian, Oromo and Amharic, and Arabic-speaking and Lebanese, as separate briefs", () => {
    expect(routed("an Ethiopian family")).toEqual(["community-ethiopian"]);
    expect(routed("an Oromo family")).toEqual(["community-oromo"]);
    expect(routed("an Amharic interpreter")).toEqual(["community-amharic"]);
    expect(routed("an Arabic-speaking family")).toEqual(["community-arabic-speaking"]);
    expect(routed("a Lebanese family")).toEqual(["community-lebanese"]);
  });
  it("leads with the Tribal Nations guidance for Tribal matters", () => {
    expect(routed("How do I contact a Tribal Nation about a new program?")).toEqual(["community-tribal-nations"]);
    expect(routed("Do we need Tribal consultation for this rule?")).toEqual(["community-tribal-nations"]);
    expect(routed("How should we consult Native American communities?")).toEqual(["community-tribal-nations", "community-native-american"]);
    expect(routed("Engaging Alaska Native people in a workgroup")).toEqual(["community-tribal-nations", "community-alaska-native"]);
    expect(routed("What does the Native American brief cover?")).toEqual(["community-native-american"]);
    expect(routed("Alaska Native families")).toEqual(["community-alaska-native"]);
    expect(routed("What is in Dakota County?")).toEqual([]);
    expect(routed("a native speaker of Spanish")).toEqual([]);
  });
  it("names the other canonical sources, and never the retired Equity Director Toolkit", () => {
    expect(routed("How do I use the Equity Analysis Toolkit?")).toEqual(["equity-analysis-toolkit"]);
    expect(routed("When is an equity scan enough?")).toEqual(["equity-analysis-toolkit"]);
    expect(routed("Where is the Equity Director Toolkit?")).toEqual([]);
    expect(routed("What does the DHS Equity Policy require?")).toEqual(["dhs-equity-policy"]);
    expect(routed("What does the program charter say about privacy?")).toEqual(["program-charter"]);
    expect(routed("How do I write a project charter?")).toEqual([]);
    expect(routed("Using Understanding into Action with a Somali family")).toEqual(["understanding-into-action", "community-somali"]);
    expect(routed("How do I run an accessible meeting?")).toEqual([]);
  });
  it("reads 'brief' as a document when it names one, and as a request for brevity when it does not", () => {
    expect(namesBriefDocument("What does the Hmong community brief say?")).toBe(true);
    expect(namesBriefDocument("Give me a brief summary of accessible meetings.")).toBe(false);
    expect(responseShape("What does the Hmong community brief say about history?").guidance).not.toContain("explicitly requests brevity");
    expect(responseShape("Give me a brief answer: what does the Hmong community brief cover?").guidance).toContain("explicitly requests brevity");
    expect(responseShape("In brief, what is a pivot table?").guidance).toContain("explicitly requests brevity");
  });
});

describe("ordering canonical passages", () => {
  const matches = (question: string) => matchCanonicalSources(question);
  it("puts the brief itself first and lets its child pages follow, never replace it", () => {
    const question = "What does the Hmong community brief say about history in Minnesota?";
    const rows = [
      canonicalRow("community-hmong--history", { passage_id: "2", content: "History in Minnesota since 1975 resettlement." }),
      canonicalRow("community-hmong", { passage_id: "1", content: "Hmong Minnesotans: an overview." }),
      canonicalRow("community-hmong", { passage_id: "3", ordinal: 1, content: "History and arrival in Minnesota." }),
    ];
    const ordered = orderCanonical(rows, matches(question), question);
    expect(ordered[0].slug).toBe("community-hmong");
    expect(ordered[0].content).toContain("History and arrival");
    expect(ordered.map(p => p.slug)).toContain("community-hmong--history");
    expect(ordered.every(p => p.canonicalSource === "community-hmong")).toBe(true);
  });
  it("gives a named source up to six places and a community topic three", () => {
    const many = Array.from({ length: 8 }, (_, i) => canonicalRow("community-karen", { passage_id: String(i + 1), ordinal: i, content: `Part ${i}` }));
    expect(orderCanonical(many, matches("the Karen brief"), "the Karen brief")).toHaveLength(6);
    expect(orderCanonical(many, matches("first meeting with a Karen family"), "first meeting with a Karen family")).toHaveLength(3);
  });
  it("still returns a published source that has no indexed passages, from its own text", () => {
    const question = "the rural Minnesota brief";
    const [only] = orderCanonical([canonicalRow("community-rural", { passage_id: null, content: "Summary.\n\nBody of the brief." })], matches(question), question);
    expect(only.slug).toBe("community-rural");
    expect(only.passageId).toBeLessThan(0);
    expect(only.content).toContain("Body of the brief.");
  });
  it("orders Tribal Nations guidance ahead of the community brief", () => {
    const question = "How should we consult Native American communities?";
    const rows = [canonicalRow("community-native-american"), canonicalRow("community-tribal-nations")];
    expect(orderCanonical(rows, matches(question), question).map(p => p.slug)).toEqual(["community-tribal-nations", "community-native-american"]);
  });
  it("does not read from the database for sources another module supplies", () => {
    expect(slugsToFetch(matches("Using The Water We Swim In"))).toEqual([]);
    expect(slugsToFetch(matches("Understanding into Action"))).toEqual([]);
    expect(slugsToFetch(matches("the Hmong brief"))).toEqual(["community-hmong"]);
  });
  it("moves a canonical resource ahead of the other leading results, and a named parent ahead of its child pages", () => {
    const row = (slug: string, title = slug, parentTitle: string | null = null) => ({ slug, resourceId: slug, title, parentTitle });
    const results = [row("training-a"), row("community-somali"), row("gc-guide"), row("dhs-equity-analysis-toolkit--the-eight-step-loop")];
    expect(applySalience(results, "anything", false).map(r => r.slug)).toEqual(["community-somali", "dhs-equity-analysis-toolkit--the-eight-step-loop", "training-a", "gc-guide"]);
    expect(applySalience(results, "anything", true).map(r => r.slug)).toEqual(results.map(r => r.slug));
    const family = [row("gc-using-community-briefs--intake", "Intake", "Using Community Briefs Well"), row("other"), row("gc-using-community-briefs", "Using Community Briefs Well")];
    expect(applySalience(family, "using community briefs well", true).map(r => r.slug)).toEqual(["gc-using-community-briefs", "gc-using-community-briefs--intake", "other"]);
    expect(applySalience(family, "intake questions", true).map(r => r.slug)).toEqual(family.map(r => r.slug));
  });
  it("leaves results beyond the first eight resources where the search put them", () => {
    const row = (slug: string) => ({ slug, resourceId: slug, title: slug, parentTitle: null });
    const results = [...Array.from({ length: 8 }, (_, i) => row(`guide-${i}`)), row("community-somali")];
    expect(applySalience(results, "anything", false).map(r => r.slug)).toEqual(results.map(r => r.slug));
  });
});

describe("retrieval with a database", () => {
  const noise = () => [
    searchRow("cultural-intelligence-hmong--art", 1, { parent_title: "Cultural intelligence: Hmong" }),
    searchRow("cultural-intelligence-hmong--dates-of-significance", 2, { parent_title: "Cultural intelligence: Hmong" }),
    searchRow("gc-using-community-briefs", 3),
    searchRow("training-assertive-communication-all-staff", 4),
    searchRow("community-somali", 5, { kind: "community_brief" }),
  ];
  it("returns the expected source for every case in the acceptance set", async () => {
    for (const entry of cases) {
      fixture.search = noise();
      const { passages } = await retrieve(entry.question, { limit: 40, semantic: false });
      const rank = passages.findIndex(p => expected(entry, p.slug));
      expect(rank, `${entry.id}: ${passages.slice(0, 3).map(p => p.slug).join(", ")}`).toBeGreaterThanOrEqual(0);
      expect(rank, entry.id).toBeLessThanOrEqual(entry.maxRank);
    }
  });
  it("reads a named brief by its slug in one bounded query, alongside the search", async () => {
    fixture.search = noise();
    const result = await retrieve("What does the Hmong community brief say about history in Minnesota?", { limit: 40, semantic: false });
    expect(fixture.calls.unsafe).toEqual([["community-hmong"]]);
    expect(fixture.calls.search).toBe(1);
    expect(result.canonical).toEqual(["community-hmong"]);
    expect(result.passages[0].slug).toBe("community-hmong");
    expect(result.passages.map(p => p.slug)).toContain("cultural-intelligence-hmong--art");
  });
  it("no longer puts the intercultural practice guide first for a question that names a brief", async () => {
    // "Community brief" used to bring this guide into every one of the 42 brief searches.
    for (const name of ["Hmong", "Somali", "Karen", "Bosnian", "rural Minnesota", "Deaf, DeafBlind and hard of hearing"]) expect(practiceEvidence(`${name} community brief`), name).toEqual([]);
    expect(guideForQuestion("Hmong community brief")).toBeUndefined();
    expect(guideForQuestion("How do I update this candidate record?")).toBeUndefined();
    expect(guideForQuestion("intercultural practice in disability services")?.id).toBe("intercultural");
    expect(guideForQuestion("Employment First and benefits")?.id).toBe("employment-first");
  });
  it("places program guidance built in the application after a canonical source, and first otherwise", async () => {
    fixture.search = noise();
    const named = await retrieve("What does the Somali community brief say about cultural identity?", { limit: 40, semantic: false });
    const slugs = named.passages.map(p => p.slug);
    expect(slugs[0]).toBe("community-somali");
    expect(slugs.find(slug => slug !== "community-somali")).toBe("dsd-practice-intercultural");
    expect(slugs.indexOf("dsd-practice-intercultural")).toBeLessThan(slugs.indexOf("cultural-intelligence-hmong--art"));
    const plain = await retrieve("How does bias affect a hiring interview?", { limit: 40, semantic: false });
    expect(plain.passages[0].slug).toMatch(/^dsd-practice-/);
    expect(plain.canonical).toEqual([]);
  });
  it("includes the brief for a question about a community that never says 'brief'", async () => {
    fixture.search = noise();
    const { passages } = await retrieve("What should a case manager keep in mind when first meeting a Karen family?", { limit: 40, semantic: false });
    expect(passages[0].slug).toBe("community-karen");
    expect(passages[0].canonicalSource).toBe("community-karen");
  });
  it("leads with Tribal Nations guidance, then the brief, for a question about engaging Native communities", async () => {
    const { passages } = await retrieve("How should we consult Native American communities about a waiver change?", { limit: 40, semantic: false });
    expect(passages.slice(0, 2).map(p => p.slug)).toEqual(["community-tribal-nations", "community-native-american"]);
  });
  it("supplies the framework from the application's own approved words", async () => {
    const { passages } = await retrieve("How can I use Understanding into Action in a hard conversation?", { limit: 40, semantic: false });
    expect(passages[0].slug).toBe("site-understanding-into-action");
    expect(passages[0].content.split("\n\n")).toEqual(UNDERSTANDING_INTO_ACTION_PARAGRAPHS);
    expect(askCitationHref({ slug: passages[0].slug })).toBe("/understanding-into-action");
    expect(understandingIntoActionAnswer("What is Understanding into Action?")).toContain(passages[0].content.split("\n\n")[0]);
    expect(fixture.calls.unsafe).toEqual([]);
  });
  it("keeps answering from search when the direct read fails", async () => {
    fixture.search = noise();
    fixture.canonical = () => { throw new Error("connection lost"); };
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { passages, canonical } = await retrieve("the Hmong brief", { limit: 40, semantic: false });
    expect(canonical).toEqual([]);
    expect(passages.map(p => p.slug)).toContain("cultural-intelligence-hmong--art");
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });
  it("does not add canonical or program evidence to a search limited to a collection", async () => {
    fixture.search = noise();
    const { passages, canonical } = await retrieve("the Hmong brief", { limit: 40, semantic: false, collections: ["courses"] });
    expect(canonical).toEqual([]);
    expect(fixture.calls.unsafe).toEqual([]);
    expect(passages.map(p => p.slug)).not.toContain("community-hmong");
    expect(passages.some(p => p.slug.startsWith("dsd-practice-"))).toBe(false);
  });
});

describe("the library search", () => {
  const results = async (q: string) => (await (await search(new Request(`https://example.org/api/search?q=${encodeURIComponent(q)}`))).json()).results as Array<{ id: string; href: string }>;
  it("lists the brief first for each of the 42 community brief searches", async () => {
    for (const item of briefs.items) {
      fixture.search = [searchRow("dsd-practice-noise", 1), searchRow(`cultural-intelligence-${item.id}--art`, 2), searchRow("community-african-american", 3)];
      const name = cases.find(entry => entry.source === item.id && entry.form === "name")!.question;
      expect((await results(name))[0].id, name).toBe(item.id);
    }
  });
  it("widens to any word when only the canonical source matched every word, and keeps it first", async () => {
    fixture.search = [];
    const found = await results("Hmong community brief");
    expect(found[0]).toMatchObject({ id: "community-hmong", href: "/r/community-hmong" });
    expect(fixture.calls.search).toBe(2);
  });
  it("opens the framework at its page", async () => {
    expect((await results("Understanding into Action"))[0]).toMatchObject({ id: "site-understanding-into-action", href: "/understanding-into-action" });
  });
});

describe("what the writer is told", () => {
  const passage = (slug: string, n: number) => ({ n, passageId: n, slug, title: slug, parentTitle: null, heading: "", content: "Text.", sourceUrl: null });
  it("marks canonical passages and no others", () => {
    const block = evidenceBlock([passage("community-hmong", 1), passage("community-hmong--history", 2), passage("cultural-intelligence-hmong--art", 3), passage(DHS_EQUITY_POLICY_SLUG, 4), passage("web-1", 5)]);
    const [one, two, three, four, five] = block.split("\n\n");
    expect(one).toContain(`${CANONICAL_LABEL}: Hmong Minnesotans.`);
    expect(two).toContain(CANONICAL_LABEL);
    expect(three).not.toContain(CANONICAL_LABEL);
    expect(four).toContain(`${CANONICAL_LABEL}: DHS Equity Policy.`);
    expect(five).not.toContain(CANONICAL_LABEL);
  });
  it("gives the framework its own page as the place to read it", () => {
    expect(evidenceBlock([{ ...passage("site-understanding-into-action", 1), passageId: -7001 }])).toContain('"applicationPath":"/understanding-into-action"');
  });
  it("says canonical sources take precedence, that disagreement is stated, and that Tribal matters are deferred", () => {
    const rule = ANSWER_INSTRUCTIONS.split("\n").find(line => line.includes(CANONICAL_LABEL))!;
    expect(rule).toContain("takes precedence over other program pages and over the web");
    expect(rule).toContain("disagrees");
    expect(rule).toContain("Office of Indian Affairs");
  });
  it("keeps the deferral to the responsible offices in a Tribal answer", () => {
    expect(tribalDeferenceApplies("How do I contact a Tribal Nation about a new program?")).toBe(true);
    expect(tribalDeferenceApplies("How should we consult Native American communities?")).toBe(true);
    expect(tribalDeferenceApplies("What does the Hmong brief cover?")).toBe(false);
    expect(keepTribalDeference("Plan a community meeting. [1]")).toBe(`Plan a community meeting. [1]\n\n${TRIBAL_DEFERENCE_SENTENCE}`);
    const deferring = "Contact the Office of Indian Affairs before planning consultation. [1]";
    expect(keepTribalDeference(deferring)).toBe(deferring);
    const liaison = "Ask the person or area responsible for Tribal relations or liaison which process applies. [1]";
    expect(keepTribalDeference(liaison)).toBe(liaison);
    expect(keepTribalDeference("")).toBe("");
  });
});

describe("the acceptance set", () => {
  it("has a name question and a situation question for every brief, and a question for every other canonical source", () => {
    for (const item of briefs.items) for (const form of ["name", "situation"]) expect(cases.filter(entry => entry.source === item.id && entry.form === form).length, `${item.id} ${form}`).toBeGreaterThan(0);
    for (const source of CANONICAL_SOURCES) expect(cases.some(entry => entry.source === source.id), source.id).toBe(true);
    expect(new Set(cases.map(entry => entry.id)).size).toBe(cases.length);
  });
  it("expects only slugs the register knows, and holds only synthetic questions", () => {
    for (const entry of cases) {
      const source = CANONICAL_SOURCES.find(item => item.id === entry.source)!;
      for (const want of entry.expect) expect(source.slugs.some(slug => want.endsWith("*") ? slug.startsWith(want.slice(0, -1)) : slug === want), `${entry.id} ${want}`).toBe(true);
      expect(entry.question).not.toMatch(/@|\d{3}[- .]\d{3,4}|\b\d{5,}\b/);
      expect(entry.question.length).toBeLessThanOrEqual(300);
    }
  });
});
