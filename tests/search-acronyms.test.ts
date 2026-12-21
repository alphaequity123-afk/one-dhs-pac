import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
vi.mock("server-only", () => ({}));

type Row = Record<string, unknown>;
const fixture = vi.hoisted(() => ({ search: [] as Row[], queries: [] as string[], unsafe: [] as string[][] }));
vi.mock("@/lib/db", () => ({
  databaseConfigured: () => true,
  sql: () => Object.assign(async (parts: TemplateStringsArray, ...values: unknown[]) => {
    const text = parts.join("");
    if (text.includes("r.slug=any") || text.includes("workplace-water-reflection")) return [];
    if (text.includes("search_passages")) fixture.queries.push(String(values[0]));
    return fixture.search;
  }, {
    unsafe: (_query: string, params?: string[]) => {
      if (!params) return "";
      const slugs = params[0].split(",");
      fixture.unsafe.push(slugs);
      return (async () => slugs.map((slug, i) => ({ resource_id: `res-${slug}`, slug, title: `Title of ${slug}`, kind: "policy_summary", tier: null, collection_id: null, source_url: null,
        parent_title: null, child: 0, ord: i + 1, passage_id: String(5000 + i), ordinal: 0, heading: "Summary", content: `Program record ${slug}.` })))();
    },
  }),
}));
vi.mock("@/lib/ask/openai", () => ({ aiConfigured: () => false, embed: vi.fn(), MODELS: { answer: () => "test", rerank: () => "test" }, respond: vi.fn(), respondStream: vi.fn() }));

import { ACRONYMS, acronymRecords, matchAcronyms, searchKeywordQuery } from "@/lib/search/acronyms";
import { keywordQuery } from "@/lib/kb/text";
import { discoverySearchText } from "@/lib/discovery/catalog";
import { preferredPassages } from "@/lib/ask/canonical-evidence";
import { retrieve } from "@/lib/ask/retrieve";
import { GET as search } from "@/app/api/search/route";

/** The acronyms the HCBS review found search missing (GAPS.md item 3), and the three the owner named. */
const GAPS_ACRONYMS = ["CADI", "CAC", "BI", "DD", "EW", "AC", "ECS", "CDCS", "CFSS", "PCA", "CBSM", "DWRS", "WMS", "LTCC", "CSSP", "LAR", "ICS", "ICLS", "CRS", "MnCHOICES", "HCBS", "LTSS"];

/** What a search for the letters alone returned before (live, December 21, 2026): passages that only mention them. */
const noise = (): Row[] => ["community-khmer--businesses", "dsd-mental-health-psychiatric-disability--working-across-mental-health-and-disability-serv", "manual-companion-cm"].map((slug, i) => ({
  passage_id: String(i + 1), resource_id: `res-${slug}`, score: 1 / (i + 1), keyword_rank: String(i + 1), semantic_rank: null, slug, title: slug, kind: "lesson", tier: null, collection_id: null,
  parent_title: null, source_url: null, heading: "", content: `Mentions ${slug}.`, primary_home: null, topic_tags: null, provenance_type: null,
}));

const library = new Map<string, { title: string; body: string; parent_slug: string | null; status: string }>();
for (const line of readFileSync("data/kb/resources.jsonl", "utf8").split("\n")) if (line) { const row = JSON.parse(line); library.set(row.slug, row); }

beforeEach(() => {
  vi.stubEnv("PAC_UNIT", "dsd");
  fixture.search = noise();
  fixture.queries = [];
  fixture.unsafe = [];
});

describe("the acronym map (data/search/acronyms.json)", () => {
  it("covers every acronym the HCBS review listed", () => {
    expect(ACRONYMS.map(term => term.acronym)).toEqual(expect.arrayContaining(GAPS_ACRONYMS));
  });

  it("names only published library records, each of which is about that program", () => {
    for (const term of ACRONYMS) for (const slug of term.records) {
      const row = library.get(slug);
      expect(row, slug).toBeDefined();
      expect(row!.parent_slug, slug).toBeFalsy();
      expect(row!.status, slug).toBe("published");
      const flat = (value: string) => ` ${value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;
      const text = flat(`${row!.title} ${row!.body}`);
      expect(text.includes(flat(term.acronym)) || (term.expansion ? text.includes(flat(term.expansion)) : false), `${term.acronym} → ${slug}`).toBe(true);
    }
  });

  it("recognizes each acronym as people type it", () => {
    for (const acronym of GAPS_ACRONYMS) expect(matchAcronyms(acronym).map(term => term.acronym), acronym).toEqual([acronym]);
    expect(matchAcronyms("cadi eligibility").map(term => term.acronym)).toEqual(["CADI"]);
    expect(matchAcronyms("What is the difference between the CADI waiver and the DD waiver?").map(term => term.acronym)).toEqual(["CADI", "DD"]);
  });

  it("reads short everyday words as acronyms only in capitals or before 'waiver'", () => {
    expect(matchAcronyms("bi visibility in the workplace")).toEqual([]);
    expect(matchAcronyms("turn on the ac")).toEqual([]);
    expect(matchAcronyms("download the .ics calendar file")).toEqual([]);
    expect(matchAcronyms("who qualifies for the bi waiver").map(term => term.acronym)).toEqual(["BI"]);
    expect(matchAcronyms("BI").map(term => term.acronym)).toEqual(["BI"]);
    expect(matchAcronyms("academic access")).toEqual([]);
  });
});

describe("the search query", () => {
  it("is unchanged for a question with no acronym", () => {
    for (const q of ["equity analysis toolkit", "plain language notice", "Hmong community brief"]) {
      expect(searchKeywordQuery(q, "any")).toBe(keywordQuery(discoverySearchText(q)));
      expect(searchKeywordQuery(q, "all")).toBe(keywordQuery(discoverySearchText(q)).replaceAll(" | ", " & "));
    }
  });

  it("matches the acronym or its full name, in either mode", () => {
    expect(searchKeywordQuery("CADI", "all")).toBe("(cadi | (community & access & disability & inclusion))");
    expect(searchKeywordQuery("CADI eligibility", "all")).toBe("eligibility & (cadi | (community & access & disability & inclusion))");
    expect(searchKeywordQuery("CDCS budget", "any")).toBe("budget | (cdcs | (consumer & directed & community & supports))");
    expect(searchKeywordQuery("CBSM", "all")).toBe("(cbsm | (community & based & services & manual))");
    expect(searchKeywordQuery("MnCHOICES", "all")).toBe("mnchoices");
  });

  it("is always a well-formed text-search query: words, operators and balanced brackets", () => {
    for (const acronym of GAPS_ACRONYMS) for (const mode of ["all", "any"] as const) {
      const query = searchKeywordQuery(`${acronym} eligibility and services`, mode);
      expect(query, query).toMatch(/^[a-z0-9 &|()]+$/);
      let depth = 0;
      for (const char of query) { depth += char === "(" ? 1 : char === ")" ? -1 : 0; expect(depth).toBeGreaterThanOrEqual(0); }
      expect(depth).toBe(0);
    }
  });

  it("names the program records to place first, each once and at most four", () => {
    expect(acronymRecords("CADI")).toEqual(["community-access-for-disability-inclusion-waiver-policy-summary"]);
    expect(acronymRecords("CADI or DD waiver?")).toEqual(["community-access-for-disability-inclusion-waiver-policy-summary", "developmental-disabilities-waiver-policy-summary"]);
    expect(acronymRecords("CADI DD BI CAC EW PCA").length).toBe(4);
    expect(acronymRecords("CSSP")).toEqual([]);
  });
});

describe("search and Ask retrieval", () => {
  const results = async (q: string) => (await (await search(new Request(`https://example.org/api/search?q=${encodeURIComponent(q)}`))).json()).results as Array<{ id: string; href: string }>;

  it("returns the program's own record first for each acronym that has one", async () => {
    for (const term of ACRONYMS.filter(term => term.records.length && term.acronym !== "HCBS")) {
      const found = await results(term.acronym);
      expect(found[0]?.id, term.acronym).toBe(term.records[0]);
      expect(found[0]?.href).toBe(`/r/${term.records[0]}`);
    }
  });

  it("opens the HCBS front door first for HCBS, then the HCBS policy statement", async () => {
    const found = await results("HCBS");
    expect(found[0]).toMatchObject({ id: "hcbs-front-door", href: "/r/hcbs-front-door" });
    expect(found[1].id).toBe("minnesota-statutes-section-256b-4905-home-and-community-based-services-policy-st");
  });

  it("sends the acronym group to the database instead of the bare letters", async () => {
    await results("CDCS manual");
    expect(fixture.queries[0]).toBe("manual & (cdcs | (consumer & directed & community & supports))");
  });

  it("pins the program record for Ask, so a lesson that only mentions it does not stand in for it", async () => {
    const { passages } = await retrieve("What is the difference between the CADI waiver and the DD waiver, and who is eligible for each?", { limit: 40, semantic: false });
    expect(passages.slice(0, 2).map(p => p.slug)).toEqual(["community-access-for-disability-inclusion-waiver-policy-summary", "developmental-disabilities-waiver-policy-summary"]);
    expect(passages.slice(0, 2).every(p => p.pinned)).toBe(true);
    expect(passages.find(p => p.slug.startsWith("dsd-mental-health"))?.pinned).toBeFalsy();
  });

  it("reads nothing extra when a question uses no acronym, or searches a filtered collection", async () => {
    await retrieve("How does bias affect a hiring interview?", { limit: 40, semantic: false });
    await retrieve("CADI", { limit: 40, semantic: false, collections: ["courses"] });
    expect(fixture.unsafe).toEqual([]);
  });

  it("chooses the record passage that shares the question's words", () => {
    const row = (ordinal: number, content: string, child = 0) => ({ resource_id: "r", slug: "s", title: "T", kind: "k", tier: null, collection_id: null, source_url: null, parent_title: null, child, ord: 1, passage_id: String(ordinal + 1), ordinal, heading: "", content });
    const [best] = preferredPassages([row(0, "Overview."), row(1, "Eligibility: a person must be under 65."), row(2, "Eligibility from a lesson.", 1)], ["s"], ["eligibility"]);
    expect(best.content).toBe("Eligibility: a person must be under 65.");
    expect(preferredPassages([], ["s"], [])).toEqual([]);
  });
});
