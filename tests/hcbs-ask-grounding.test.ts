import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
vi.mock("server-only", () => ({}));

type Row = Record<string, unknown>;
const fixture = vi.hoisted(() => ({ search: [] as Row[] }));
vi.mock("@/lib/db", () => ({
  databaseConfigured: () => true,
  sql: () => Object.assign(async (parts: TemplateStringsArray) => {
    const text = parts.join("");
    if (text.includes("r.slug=any") || text.includes("workplace-water-reflection")) return [];
    return fixture.search;
  }, {
    unsafe: (_query: string, params?: string[]) => {
      if (!params) return "";
      return (async () => params[0].split(",").map((slug, i) => ({ resource_id: `res-${slug}`, slug, title: slug, kind: "policy_summary", tier: null, collection_id: null, source_url: null,
        parent_title: null, child: 0, ord: i + 1, passage_id: String(6000 + i), ordinal: 0, heading: "", content: `Text of ${slug}.` })))();
    },
  }),
}));
vi.mock("@/lib/ask/openai", () => ({ aiConfigured: () => false, embed: vi.fn(), MODELS: { answer: () => "test", rerank: () => "test" }, respond: vi.fn(), respondStream: vi.fn() }));

import { hcbsEvidence, hcbsPagesFor, hcbsPageText } from "@/lib/hcbs/evidence";
import { POLICY_TOOLS } from "@/lib/hcbs/pages";
import { retrieve } from "@/lib/ask/retrieve";
import { askCitationHref } from "@/lib/ask/citation-href";

/** The two Ask checks the HCBS review marked as needing better grounding (ask-checks.json, Q1 and Q6). */
const Q1 = "What is the difference between the CADI waiver and the DD waiver, and who is eligible for each?";
const Q6 = "DSD is drafting a waiver amendment that lowers service limits for chore and homemaker services. How should we use the DHS Equity Analysis Toolkit on that change?";

const lesson = (slug: string, n: number): Row => ({ passage_id: String(n), resource_id: `res-${slug}`, score: 1 / n, keyword_rank: String(n), semantic_rank: null, slug, title: slug, kind: "lesson", tier: null,
  collection_id: null, parent_title: null, source_url: null, heading: "", content: `Lesson ${slug}.`, primary_home: null, topic_tags: null, provenance_type: null });

beforeEach(() => {
  vi.stubEnv("PAC_UNIT", "dsd");
  fixture.search = [lesson("dsd-mental-health-psychiatric-disability--working-across-mental-health-and-disability-serv", 1), lesson("dc-l22-equity-in-waiver-and-hcbs-program-design--lesson", 2)];
});

describe("which HCBS page a question calls for", () => {
  it("a waiver or HCBS policy change with an equity question gets the equity-questions page", () => {
    expect(hcbsPagesFor(Q6)[0]).toBe("hcbs-equity-questions");
    expect(hcbsPagesFor("How do we check who a new rate exception rule burdens on the CADI waiver?")[0]).toBe("hcbs-equity-questions");
    expect(hcbsPagesFor("What is the equity impact of the 245D moratorium on provider standards?")[0]).toBe("hcbs-equity-questions");
  });

  it("Waiver Reimagine questions get the explainer, and HCBS in general the front door", () => {
    expect(hcbsPagesFor("Where does Waiver Reimagine stand now, and when will the new Disability Waiver Program start?")).toEqual(["hcbs-waiver-reimagine"]);
    expect(hcbsPagesFor("Where do I find HCBS resources for my job?")).toEqual(["hcbs-front-door"]);
  });

  it("an eligibility question is left to the program records, and other work is left alone", () => {
    expect(hcbsPagesFor(Q1)).toEqual([]);
    expect(hcbsPagesFor("How do I plan a community meeting with Somali families?")).toEqual([]);
    expect(hcbsPagesFor("How should I give feedback to a colleague about a policy?")).toEqual([]);
  });
});

describe("what Ask reads", () => {
  it("routes a policy change to the HCBS tools, the right depth and the federal public input process", () => {
    const [page] = hcbsEvidence(Q6);
    expect(page).toMatchObject({ slug: "hcbs-equity-questions", pinned: true, kind: "program_guide" });
    expect(page.content).toContain(POLICY_TOOLS);
    for (const text of ["Program Integrity & Continuity Safeguard Screen", "Policy Options, Scope & Tradeoff Companion", "A new service limit, cap or eligibility condition", "42 CFR 441.304(f)", "at least 30 days", "federally recognized Tribes", "Equity Analysis Toolkit"]) {
      expect(page.content, text).toContain(text);
    }
    expect(page.content).not.toMatch(/\]\(/);
  });

  it("gives each page's text with its address, without the owner's restricted words", () => {
    for (const slug of ["hcbs-front-door", "hcbs-waiver-reimagine", "hcbs-equity-questions"] as const) {
      const text = hcbsPageText(slug);
      expect(text).toMatch(/\(\/hcbs/);
      expect(text).not.toMatch(/\bpilot|case management (?:advisory )?work(?:ing)? ?group|checked on/i);
    }
  });

  it("cites the pages at addresses that open them", () => {
    expect(askCitationHref({ slug: "hcbs-equity-questions" })).toBe("/r/hcbs-equity-questions");
    expect(readFileSync("app/r/[slug]/page.tsx", "utf8")).toContain("hcbsPageHref(requestedSlug)");
  });
});

describe("Ask retrieval", () => {
  it("places the HCBS guidance right after the Toolkit the question names, and keeps it through re-ranking", async () => {
    const { passages } = await retrieve(Q6, { limit: 40, semantic: false });
    const at = passages.findIndex(p => p.slug === "hcbs-equity-questions");
    expect(at).toBeGreaterThan(0);
    expect(passages.slice(0, at).every(p => p.canonicalSource === "equity-analysis-toolkit")).toBe(true);
    expect(passages[at].pinned).toBe(true);
    expect(readFileSync("lib/ask/ask.ts", "utf8")).toContain("passages.filter(p => p.canonicalSource || p.pinned)");
  });

  it("prefers the CADI and DD policy summaries over a lesson for an eligibility question", async () => {
    const { passages } = await retrieve(Q1, { limit: 40, semantic: false });
    expect(passages[0].slug).toBe("community-access-for-disability-inclusion-waiver-policy-summary");
    expect(passages[1].slug).toBe("developmental-disabilities-waiver-policy-summary");
    expect(passages.findIndex(p => p.slug.startsWith("dsd-mental-health"))).toBeGreaterThan(1);
  });

  it("works the same in the DHS application", async () => {
    vi.stubEnv("PAC_UNIT", "dhs");
    const { passages } = await retrieve(Q6, { limit: 40, semantic: false });
    expect(passages.some(p => p.slug === "hcbs-equity-questions" && p.pinned)).toBe(true);
  });

  it("gives Ask text only: nothing in the HCBS evidence writes anywhere", () => {
    const code = ["lib/hcbs/evidence.ts", "lib/hcbs/pages.ts", "lib/search/acronyms.ts"].map(file => readFileSync(file, "utf8")).join("\n");
    expect(code).not.toMatch(/\bsql\(|insert into|update |delete from|fetch\(|writeFile/i);
  });
});
