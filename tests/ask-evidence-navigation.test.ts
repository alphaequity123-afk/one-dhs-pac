import { describe, expect, it } from "vitest";
import { answerInput, checkCitations, evidenceBlock, type EvidencePassage } from "@/lib/ask/compose";
import { DHS_EQUITY_POLICY_SLUG, DHS_EQUITY_POLICY_URL } from "@/lib/ask/policy-evidence";

const course: EvidencePassage = {
  n: 1, passageId: 91, slug: "disability-rights-identity-and-belonging",
  title: "Disability, Rights, Identity, and Belonging", parentTitle: null,
  heading: "Outcomes", content: "Examine conditions that shape participation in services and work.", sourceUrl: null,
};

describe("Ask evidence navigation", () => {
  it("gives the answer writer the same course address as the Sources citation", () => {
    const input = answerInput("Where can I open this course?", [course]);
    const citation = checkCitations("Open the course under Sources [1].", [course]).citations[0];
    expect(input).toContain('"applicationPath":"/r/' + citation.slug + '"');
    expect(input).toContain(course.content);
    expect(input).not.toContain("originalSourceUrl");
  });

  it("distinguishes the reading page from its external source publication", () => {
    const input = evidenceBlock([{ ...course, sourceUrl: "https://example.org/rights.pdf#page=4" }]);
    expect(input).toContain('"applicationPath":"/r/disability-rights-identity-and-belonging"');
    expect(input).toContain('"originalSourceUrl":"https://example.org/rights.pdf#page=4"');
  });

  it("uses only the actual PDF destination for the policy citation, including its page", () => {
    const input = evidenceBlock([{ ...course, passageId: null, slug: DHS_EQUITY_POLICY_SLUG, sourceUrl: DHS_EQUITY_POLICY_URL + "#page=3" }]);
    expect(input).toContain('"originalSourceUrl":"' + DHS_EQUITY_POLICY_URL + '#page=3"');
    expect(input).not.toContain("applicationPath");
    expect(input).not.toContain("/r/" + DHS_EQUITY_POLICY_SLUG);
    expect(evidenceBlock([{ ...course, slug: DHS_EQUITY_POLICY_SLUG }])).toContain(DHS_EQUITY_POLICY_URL);
  });

  it("preserves resolvable local guidance and does not invent pages for synthetic evidence", () => {
    expect(evidenceBlock([{ ...course, passageId: -5001, slug: "dsd-workplace-overview" }])).toContain('"applicationPath":"/r/dsd-workplace-overview"');
    expect(evidenceBlock([{ ...course, passageId: null, slug: "external-reference" }])).not.toContain("applicationPath");
  });

  it("does not turn malformed source identifiers into navigation destinations", () => {
    const input = evidenceBlock([{ ...course, slug: "../manage?token=secret", sourceUrl: "javascript:alert(1)" }]);
    expect(input).not.toContain("Navigation:");
    expect(input).toContain(course.content);
    expect(evidenceBlock([{ ...course, passageId: null, sourceUrl: "https://user:password@example.org/" }])).not.toContain("Navigation:");
  });
});
