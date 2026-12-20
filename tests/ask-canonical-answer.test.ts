import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({ retrieve: vi.fn(), write: vi.fn(), rerank: vi.fn(), web: vi.fn() }));
vi.mock("@/lib/ask/openai", () => ({ MODELS: { answer: () => "test", rerank: () => "test" }, aiConfigured: () => true, respond: m.rerank, respondStream: m.write }));
vi.mock("@/lib/ask/retrieve", () => ({ retrieve: m.retrieve, graphContext: vi.fn(async () => []), relatedFor: vi.fn(async () => []) }));
vi.mock("@/lib/ask/web-search", async original => ({ ...(await original<typeof import("@/lib/ask/web-search")>()), searchWeb: m.web }));
import { ask } from "@/lib/ask/ask";
import { CANONICAL_LABEL } from "@/lib/ask/compose";
import { TRIBAL_DEFERENCE_SENTENCE } from "@/lib/ask/tribal-deference";

const passage = (passageId: number, slug: string, content: string, canonicalSource?: string) => ({ passageId, resourceId: `00000000-0000-4000-8000-${String(passageId).padStart(12, "0")}`, slug, title: slug, kind: "guide", tier: null, collection: null, parentTitle: null, sourceUrl: null, heading: "", content, score: 1, keywordRank: 1, semanticRank: null, ...(canonicalSource ? { canonicalSource } : {}) });
const library = () => [
  passage(1, "community-karen", "Karen Minnesotans: ask each family which language and interpreter they prefer.", "community-karen"),
  passage(2, "training-assertive-communication-all-staff", "State your request plainly."),
  ...Array.from({ length: 10 }, (_, i) => passage(10 + i, `guide-${i}`, `Guide ${i} text.`)),
];

beforeEach(() => {
  vi.unstubAllEnvs();
  m.retrieve.mockReset().mockImplementation(async () => ({ passages: library(), canonical: ["community-karen"], usedEmbedding: false, timings: {} }));
  m.web.mockReset().mockResolvedValue([{ title: "A public page", url: "https://example.org/karen", text: "A public page about meetings." }]);
  m.write.mockReset().mockResolvedValue("Ask the family which language and interpreter they prefer. [1]");
  m.rerank.mockReset();
});

describe("Ask answers from canonical sources first", () => {
  it("gives the writer the brief as passage 1, marked as canonical, ahead of other pages and the web", async () => {
    const result = await ask("What should a case manager keep in mind when first meeting a Karen family?");
    const prompt = m.write.mock.calls.at(-1)![0];
    expect(prompt.input.indexOf("[1] community-karen")).toBeGreaterThan(-1);
    expect(prompt.input).toContain(`[1] community-karen\n${CANONICAL_LABEL}: Karen Minnesotans.`);
    expect(prompt.input.indexOf("[1] community-karen")).toBeLessThan(prompt.input.indexOf("Web: A public page"));
    expect(prompt.input.split("\n").filter((line: string) => line.startsWith(CANONICAL_LABEL))).toHaveLength(1);
    expect(prompt.instructions).toContain("takes precedence over other program pages and over the web");
    expect(result.citations.map(c => c.slug)).toEqual(["community-karen"]);
  });
  it("keeps a named canonical source when the passages are re-ordered", async () => {
    vi.stubEnv("ASK_RERANK_BUDGET_MS", "500");
    // The re-ordering scores every other passage above the brief.
    m.rerank.mockImplementation(async () => JSON.stringify({ scores: Object.fromEntries(library().map(p => [p.passageId, p.passageId === 1 ? 0 : 3])) }));
    await ask("What should a case manager keep in mind when first meeting a Karen family?");
    expect(m.rerank).toHaveBeenCalled();
    const input = m.write.mock.calls.at(-1)![0].input;
    expect(input).toContain("[1] community-karen");
    expect(input).toContain("[2] training-assertive-communication-all-staff");
  });
  it("defers to the responsible offices on a Tribal question, in the instructions and in the answer", async () => {
    m.retrieve.mockImplementation(async () => ({ passages: [passage(1, "community-tribal-nations", "Contact the person or area responsible for Tribal relations or liaison before planning consultation or engagement.", "community-tribal-nations")], canonical: ["community-tribal-nations"], usedEmbedding: false, timings: {} }));
    m.write.mockResolvedValue("Hold a listening session with community members first. [1]");
    const result = await ask("How do I contact a Tribal Nation about a new program?");
    expect(m.write.mock.calls.at(-1)![0].instructions).toContain("Each Tribal Nation is a sovereign government");
    expect(result.answer.endsWith(TRIBAL_DEFERENCE_SENTENCE)).toBe(true);
    expect(result.timings.guard_tribal_deference).toBe(1);
    expect(result.citations.map(c => c.slug)).toEqual(["community-tribal-nations"]);
  });
  it("leaves an answer that already defers, and any other question, unchanged", async () => {
    m.write.mockResolvedValue("Contact the Office of Indian Affairs before planning consultation. [1]");
    const tribal = await ask("How do I contact a Tribal Nation about a new program?");
    expect(tribal.answer).toBe("Contact the Office of Indian Affairs before planning consultation. [1]");
    expect(tribal.timings.guard_tribal_deference).toBe(0);
    m.write.mockResolvedValue("Ask the family which language and interpreter they prefer. [1]");
    const other = await ask("What should a case manager keep in mind when first meeting a Karen family?");
    expect(other.answer).not.toContain("Office of Indian Affairs");
    expect(other.timings.guard_tribal_deference).toBe(-1);
  });
});
