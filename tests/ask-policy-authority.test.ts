import { expect, it, vi } from "vitest";
import { policyEvidence, withPolicyEvidence } from "@/lib/ask/policy-evidence";
import { policyNavigation } from "@/lib/ask/policy-navigation";
import { answerFromPassages, checkCitations } from "@/lib/ask/compose";
import { DHS_EQUITY_POLICY_URL } from "@/lib/ask/policy-evidence";
import { askCitationHref } from "@/lib/ask/citation-href";
const policySlug = "department-of-human-services-equity-policy-policy-summary";

vi.mock("server-only",()=>({}));
const provider=vi.hoisted(()=>vi.fn());
vi.mock("@/lib/ask/openai",()=>({MODELS:{answer:()=>"test",rerank:()=>"test"},aiConfigured:()=>true,respond:vi.fn(),respondStream:provider}));
vi.mock("@/lib/ask/retrieve",()=>({retrieve:async()=>({passages:[]}),graphContext:async()=>[],relatedFor:async()=>[]}));
import { ask } from "@/lib/ask/ask";

it("uses the reviewed policy with a working original-source citation even when the library has no passage",async()=>{
  provider.mockResolvedValueOnce("For this yearlong change, a director's scheduled approval calls for a formal analysis or scan [1].");
  const result=await ask("What does the Minnesota DHS Equity Policy require before this director approves a yearlong change?");
  const input=provider.mock.calls[0][0].input;
  expect(input).toContain("accompanied by");
  expect(input).toContain("customized tool");
  expect(input).not.toContain("ask the four toolkit questions");
  expect(result.citations[0]).toMatchObject({slug:policySlug,sourceUrl:DHS_EQUITY_POLICY_URL + "#page=3",passageId:null});
});
it("replaces a stale policy-summary passage and preserves the numbering for other evidence",()=>{
  const authority=policyEvidence("When is formal equity analysis required?")!;
  const stale={...authority,n:4,passageId:890,content:"legacy guidance"};
  const separate={...authority,n:1,slug:"community-feedback",passageId:7,title:"Working with partners"};
  const evidence=withPolicyEvidence([separate,stale],authority);
  expect(evidence.map(({n,slug})=>[n,slug])).toEqual([[1,policySlug],[2,separate.slug]]);
  expect(checkCitations("Get the required tool [1]. Discuss this example [2].",evidence).citations.map(c=>c.passageId)).toEqual([null,7]);
  expect(policyEvidence("How do I caption a presentation?")).toBeUndefined();
});

it("opens the official page from a live citation and the published document from saved practice feedback", () => {
  expect(askCitationHref({ slug: policySlug, sourceUrl: DHS_EQUITY_POLICY_URL + "#page=3" })).toBe(DHS_EQUITY_POLICY_URL + "#page=3");
  expect(askCitationHref({ slug: policySlug })).toBe(DHS_EQUITY_POLICY_URL);
  expect(askCitationHref({ slug: "community-feedback" })).toBe("/r/community-feedback");
});

it("carries the learner’s prior question without carrying an earlier answer about a management credit exception", async () => {
  provider.mockClear();
  provider.mockResolvedValueOnce("Check your assigned training record [1].");
  await ask("Does that count toward the annual requirement?", [
    { question: "Does my voluntary leadership case count as toolkit training?", answer: "Obsolete: management can award the required credit here." },
  ]);
  const request = provider.mock.calls[0][0];
  expect(request.input).toContain("voluntary leadership case");
  expect(request.input).not.toContain("Obsolete: management");
  expect(request.input).toContain("staff commitment");
});

it("retains all applicable qualifications when the provider cannot write an answer", () => {
  const credit = policyEvidence("Does this leadership case count for annual training credit?")!;
  const fallback = answerFromPassages([credit]);
  expect(fallback.text).toContain("Check the official record");
  expect(fallback.text).toContain("manager-approved credit exception");
  expect(fallback.citations[0].sourceUrl).toBe(DHS_EQUITY_POLICY_URL + "#page=5");
});

it("keeps disability outreach local to DSD and excludes a subsequent unrelated question", () => {
  const earlier = "I opened One DHS to plan disability outreach. Which guide should I use?";
  expect(policyNavigation("Can another administration adopt it?", earlier, "dsd").map(link => link.href)).toEqual(["/practice/disability/outreach", DHS_EQUITY_POLICY_URL]);
  expect(policyNavigation("How can I caption a presentation?", earlier, "dsd")).toEqual([]);
});
