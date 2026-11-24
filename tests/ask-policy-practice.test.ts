import { expect, it } from "vitest";
import { DHS_EQUITY_POLICY_SLUG, DHS_EQUITY_POLICY_URL, filterPolicyPassages, policyEvidence, policyQuestion, withPolicyEvidence } from "../lib/ask/policy-evidence";

it.each([
  ["A director will approve a permanent statewide process. Which tool has to accompany that decision?", 3],
  ["Our manager will decide whether to use this invitation for the next year.", 3],
  ["Does attending this course count toward my annual requirement?", 5],
  ["May my supervisor waive the yearly assignment based on this optional exercise?", 5],
  ["Our team drafted a new outreach process. We can still change it. How should community partners be involved?", 3],
  ["I opened One DHS to plan disability outreach. Which program should I use?", 1],
  ["Our pilot report says more inquiries closed on time. Did access improve?", 2],
])("supplies the relevant original policy section for %s", (q, page) => {
  expect(policyEvidence(String(q))?.sourceUrl).toBe(DHS_EQUITY_POLICY_URL + "#page=" + page);
});
it.each(["Can someone call me about this invitation today?", "How does my manager change my annual leave schedule?", "How can I count responses in my course evaluation?", "Do these outside electives count toward my professional licensure credit?"])("keeps unrelated topics out of policy routing: %s", q => {
  expect(policyEvidence(q)).toBeUndefined();
});
it("uses both turns when approval supplies the missing fact", () => {
  const q=policyQuestion("The director will approve the proposal. What can I offer, and what should the director clarify?", "I’m the equity professional advising on a proposed yearlong service change. The manager asked me to own the fix.");
  const actual=policyEvidence(q)?.content;
  expect(actual).toContain("customized tool");
  expect(actual).toContain("Equity Committee");
  expect(policyEvidence(policyQuestion("How can I caption a presentation?",q))).toBeUndefined();
});
it("protects policy citations and filters superseded statements before writing or extracting excerpts", () => {
  const policy=policyEvidence("Does the voluntary leadership case count toward required training credit?")!;
  const stale={...policy, n:4, passageId:88, slug:"learning",content:"DHS-required training credit requires an express exception from management."};
  const other={...stale, slug:"related-guide",content:"A supervisor can help the learner apply a case."};
  expect(filterPolicyPassages([stale,other],policy)).toEqual([other]);
  expect(filterPolicyPassages([stale])).toEqual([stale]);
  expect(withPolicyEvidence([stale,other,{...stale,slug:DHS_EQUITY_POLICY_SLUG}],policy).map(s=>[s.n,s.slug,s.passageId])).toEqual([[1,DHS_EQUITY_POLICY_SLUG,null],[2,"related-guide",88]]);
});
