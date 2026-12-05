import { describe, expect, it } from "vitest";
import { ANSWER_INSTRUCTIONS, applyRerank, checkCitations, connectionsBlock, parseRerank, type EvidencePassage } from "@/lib/ask/compose";

const passages = [1, 2, 3].map(n => ({ n, passageId: 100 + n, slug: `r${n}`, title: `Resource ${n}`, parentTitle: null, heading: "", content: `Passage ${n} text.`, sourceUrl: null })) satisfies EvidencePassage[];

describe("citations", () => {
  it("removes invented module markers and validates the remaining citation", () => {
    const result = checkCitations("Consider access [3, module:participation-before-decision]. Another [99, module:invented]. [module:fake]", passages);
    expect(result.text).toBe("Consider access [1]. Another.");
    expect(result.citations.map(c => c.slug)).toEqual(["r3"]);
    expect(result.invalidRefs).toBe(1);
    const spaced = checkCitations("Consider access [3, 7, module participation-before-decision].", passages);
    expect(spaced.text).toBe("Consider access [1].");
    expect(spaced.invalidRefs).toBe(1);
  });
  it("drops references to passages the writer was not given and renumbers in order of use", () => {
    const result = checkCitations("Requests can be made in plain words [3]. Supervisors route them [1][7].", passages);
    expect(result.text).toBe("Requests can be made in plain words [1]. Supervisors route them [2].");
    expect(result.citations.map(c => c.slug)).toEqual(["r3", "r1"]);
    expect(result.invalidRefs).toBe(1);
  });
  it("checks and renumbers each number in a grouped reference such as [3, 7]", () => {
    const result = checkCitations("Send materials ahead [3]. Keep shared notes visible [1, 3]. Partners help [2; 7].", passages);
    expect(result.text).toBe("Send materials ahead [1]. Keep shared notes visible [2][1]. Partners help [3].");
    expect(result.citations.map(c => c.slug)).toEqual(["r3", "r1", "r2"]);
    expect(result.invalidRefs).toBe(1);
  });
  it("counts long factual sentences that carry no citation", () => {
    const result = checkCitations("An employee can ask for an accommodation at any time and does not need to use any special legal words to do it. The agency decides [1].", passages);
    expect(result.uncitedSentences).toBe(1);
  });
  it("does not count an honest statement that something is not covered", () => {
    const result = checkCitations("The resources here do not say how long the employer has to respond to the request in every case.", passages);
    expect(result.uncitedSentences).toBe(0);
  });
});

describe("rerank", () => {
  it("reads scores and keeps search order for ties, dropping passages judged not useful", () => {
    const scores = parseRerank('{"scores": {"101": 1, "102": 3, "103": 0}}');
    expect(applyRerank(passages, scores, 5).map(p => p.passageId)).toEqual([102, 101]);
  });
  it("falls back to search order when the reranker reply is unreadable", () => {
    expect(applyRerank(passages, parseRerank("not json"), 2).map(p => p.passageId)).toEqual([101, 102]);
  });
});

it("identifies a division resource and its agency learning audience without assigning policy authority", () => {
  const block = connectionsBlock([{title:"Equity Director toolkit",fromDsd:true,competencies:[],deepFor:[],areas:[],connected:[{title:"Regional support",kind:"related",deepFor:[],fromDsd:false,areas:["aging"]}]}],{family:id=>id,competency:id=>id,area:()=>"Aging"});
  expect(block).toContain("learning audience: staff across DHS");
  expect(block).toContain("from DSD");
  expect(block).toContain("learning audience: Aging");
  expect(block).not.toContain("agency-wide");
  expect(ANSWER_INSTRUCTIONS).toContain("do not establish department-wide authority");
});
