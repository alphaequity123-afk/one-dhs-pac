import { describe, expect, it } from "vitest";
import { isSafeResearchQuery, researchQuery, shouldSearchResearch } from "../lib/ask/search-policy";
import { checkCitations, evidenceBlock, researchByline, researchPassages, RESEARCH_GUIDANCE } from "../lib/ask/compose";
import { askCitationHref, isResearchCitation, isWebCitation } from "../lib/ask/citation-href";

describe("when Ask looks for published research", () => {
  it.each([
    "What does the research say about psychological safety in teams?",
    "Is there evidence that mentoring programs improve retention?",
    "How effective is motivational interviewing?",
    "Find peer-reviewed studies on trauma-informed supervision",
    "Does implicit bias training work?",
    "What evidence supports accessible meetings?",
    "Can you back that up with research?".replace("back that up with research", "show me research on reflective supervision"),
    "Are there any studies on burnout among child protection workers?",
    "Is this approach evidence-based?",
    "What does the DHS policy say, and is there any research on language access outcomes?",
  ])("searches for: %s", question => expect(shouldSearchResearch(question)).toBe(true));

  it.each([
    "What does the DHS Equity Policy require before a decision?",
    "What evidence do I need to submit for an appeal?",
    "What are the current eligibility rules for Medical Assistance?",
    "How do I request an interpreter for a meeting?",
    "Is the telework policy effective January 1?",
    "Does the new rule help counties apply for the waiver?",
    "Who approves an exception to the training requirement?",
    "Can I research a person's history in the case system?",
    "Help me plan a difficult conversation with my team",
    "A fictional team improved after training. Does that show the training is effective?",
  ])("does not search for: %s", question => expect(shouldSearchResearch(question)).toBe(false));

  it("leaves an attached document and a page the person is working through alone", () => {
    expect(shouldSearchResearch("What does the research say about this?", { attachment: true })).toBe(false);
    expect(shouldSearchResearch("How effective is this approach? Summarize this lesson", { pagePath: "/r/example" })).toBe(false);
    expect(shouldSearchResearch("Does active listening work here?", { pagePath: "/culture-navigator" })).toBe(false);
    expect(shouldSearchResearch("What do studies say about active listening?", { pagePath: "/culture-navigator" })).toBe(true);
  });
});

describe("what is sent to the research index", () => {
  it("sends a few topic words, not the question", () => {
    expect(researchQuery("What does the research say about psychological safety in teams?")).toBe("psychological safety teams");
    expect(researchQuery("How effective is motivational interviewing for adults with PTSD?")).toBe("motivational interviewing adults ptsd");
    expect(researchQuery("Is there evidence that mentoring programs improve retention?")).toBe("mentoring programs retention");
  });
  it("leaves out names, contact details, numbers, dates and quoted wording", () => {
    const query = researchQuery('My employee Maria Lopez (maria.lopez@state.mn.us, 651-555-0134, case 4471-22, born 03/14/1988) told Dr. Nguyen in St. Paul "I can\'t work with Jamal". What does the research say about conflict between coworkers?');
    expect(query).toBe("conflict coworkers");
    for (const question of [
      "Maria keeps interrupting in meetings. Is there evidence that facilitation training helps?",
      "Does research show that coaching helps Jamal Carter's team at DHS in Ramsey County?",
      "What do studies say about burnout? My SSN is 123-45-6789 and my number is 6515550134.",
      "Kelly O'Brien's supervisor, Ms. Hernandez-Ruiz, asked what studies say about peer support after case 2026-000123.",
    ]) {
      const sent = researchQuery(question)!;
      expect(sent).toMatch(/^[a-z -]+$/);
      expect(sent).not.toMatch(/maria|jamal|carter|kelly|brien|hernandez|ruiz|ramsey|dhs|\d|@/);
      expect(isSafeResearchQuery(sent)).toBe(true);
    }
  });
  it("uses the earlier question only when this one names no topic, and gives up when nothing safe remains", () => {
    expect(researchQuery("What does the research say about that?", "How do I build psychological safety on a new team?")).toBe("build psychological safety new team");
    expect(researchQuery("What does the research say?")).toBeNull();
    expect(researchQuery("Is there research on Maria?")).toBeNull();
  });
  it("accepts only plain lowercase topic words", () => {
    expect(isSafeResearchQuery("psychological safety teams")).toBe(true);
    expect(isSafeResearchQuery("trauma-informed supervision")).toBe(true);
    for (const query of ["burnout", "Maria Lopez burnout", "case 4471 burnout", "a@b.org burnout", "burnout; drop", "x ".repeat(9).trim(), "long ".repeat(30).trim()]) expect(isSafeResearchQuery(query)).toBe(false);
  });
});

describe("research sources in the answer", () => {
  const work = { id: "https://openalex.org/W1", title: "Psychological Safety: The History, Renaissance, and Future of an Interpersonal Construct", authors: ["Amy C. Edmondson", "Zhike Lei"], year: 2014, source: "Annual Review of Organizational Psychology and Organizational Behavior", type: "review", doi: "https://doi.org/10.1146/annurev-orgpsych-031413-091305", url: "https://doi.org/10.1146/annurev-orgpsych-031413-091305", openAccessUrl: "https://example.org/paper.pdf", citedBy: 3000, abstract: "Psychological safety describes perceptions of the consequences of taking interpersonal risks at work." };
  const noDoi = { ...work, id: "https://openalex.org/W2", title: "Team learning in public agencies", authors: ["A One", "B Two", "C Three", "D Four"], doi: null, url: "https://openalex.org/W2", openAccessUrl: null, type: "article", source: null };

  it("names authors, year and journal", () => {
    expect(researchByline(work)).toBe("Amy C. Edmondson and Zhike Lei (2014). Annual Review of Organizational Psychology and Organizational Behavior");
    expect(researchByline(noDoi)).toBe("A One et al. (2014)");
    expect(researchByline({ authors: ["A One", "B Two", "C Three"], year: null, source: "Journal" })).toBe("A One, B Two and C Three. Journal");
    expect(researchByline({ authors: [], year: null, source: null })).toBe("");
  });
  it("gives the writer clearly labelled research passages numbered after the others", () => {
    const passages = researchPassages([work, noDoi], 4);
    expect(passages.map(p => [p.n, p.slug])).toEqual([[4, "research-1"], [5, "research-2"]]);
    const block = evidenceBlock(passages);
    expect(block).toContain("[4] Amy C. Edmondson and Zhike Lei (2014). Annual Review of Organizational Psychology and Organizational Behavior › Research: Psychological Safety");
    expect(block).toContain("Abstract (the full paper was not read): Psychological safety describes");
    expect(block).toContain("a review article; published 2014");
    expect(block).toContain("free full text available (open access)");
    // One DSD's evidence block carries no Navigation line, so the DOI is checked on the passage that becomes the Sources link.
    expect(passages.map(p => p.sourceUrl)).toEqual(["https://doi.org/10.1146/annurev-orgpsych-031413-091305", "https://openalex.org/W2"]);
    expect(passages[1].content).toContain("a single study or article");
    expect(passages[1].content).not.toContain("open access");
  });
  it("tells the writer how to use research honestly", () => {
    expect(RESEARCH_GUIDANCE).toContain('Passages whose title starts with "Research:"');
    expect(RESEARCH_GUIDANCE).toContain("Only the abstract of each study was read, not the full paper");
    expect(RESEARCH_GUIDANCE).toContain("Distinguish a single study from a body of evidence");
    expect(RESEARCH_GUIDANCE).toContain("Do not overstate");
    expect(RESEARCH_GUIDANCE).toContain("it never overrides a requirement");
  });
  it("links a cited study to its DOI, or to its OpenAlex record, and carries the open access link", () => {
    const checked = checkCitations("A review links it to team learning [4]. One article looks at agencies [5].", researchPassages([work, noDoi], 4));
    expect(checked.citations.map(c => askCitationHref(c))).toEqual(["https://doi.org/10.1146/annurev-orgpsych-031413-091305", "https://openalex.org/W2"]);
    expect(checked.citations[0]).toMatchObject({ n: 1, slug: "research-1", parentTitle: "Amy C. Edmondson and Zhike Lei (2014). Annual Review of Organizational Psychology and Organizational Behavior", openAccessUrl: "https://example.org/paper.pdf" });
    expect(checked.citations[0].excerpt).toMatch(/^Abstract \(the full paper was not read\)/);
    expect("openAccessUrl" in checked.citations[1]).toBe(false);
    expect(isResearchCitation(checked.citations[0])).toBe(true);
    expect(isWebCitation(checked.citations[0])).toBe(false);
  });
  it("does not treat any other address as a research link", () => {
    expect(isResearchCitation({ slug: "research-1", sourceUrl: "https://evil.example/doi.org/10.1/x" })).toBe(false);
    expect(askCitationHref({ slug: "research-1", sourceUrl: "javascript:alert(1)" })).toBe("/r/research-1");
    expect(isResearchCitation({ slug: "inclusive-meetings", sourceUrl: "https://doi.org/10.1000/x" })).toBe(false);
  });
});
