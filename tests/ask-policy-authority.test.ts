import { expect, it, vi } from "vitest";
import { readAskFeedback } from "@/lib/learning/applied-learning";
import { clarifyPolicyAttribution } from "@/lib/ask/policy-attribution";
import { completePolicyAnswer } from "@/lib/ask/policy-answer-notes";
import { policyEvidence, policyQuestion, policyTopics, withPolicyEvidence } from "@/lib/ask/policy-evidence";
import { policyNavigation } from "@/lib/ask/policy-navigation";
import { answerFromPassages, checkCitations } from "@/lib/ask/compose";
import { DHS_EQUITY_POLICY_URL } from "@/lib/ask/policy-evidence";
import { askCitationHref } from "@/lib/ask/citation-href";
const policySlug = "department-of-human-services-equity-policy-policy-summary";

vi.mock("server-only",()=>({}));
vi.mock("@/lib/db", () => ({ databaseConfigured: () => true, sql: vi.fn() }));
const provider=vi.hoisted(()=>vi.fn());
vi.mock("@/lib/ask/openai",()=>({MODELS:{answer:()=>"test",rerank:()=>"test"},aiConfigured:()=>true,respond:vi.fn(),respondStream:provider}));
vi.mock("@/lib/ask/retrieve",()=>({retrieve:async()=>({passages:[]}),graphContext:async()=>[],relatedFor:async()=>[]}));
import { ask } from "@/lib/ask/ask";
import { POST } from "@/app/api/ask/route";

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
  expect(fallback.text).toContain("staff training record");
  expect(fallback.text).not.toContain("manager-approved credit exception");
  expect(fallback.citations[0].sourceUrl).toBe(DHS_EQUITY_POLICY_URL + "#page=5");
});

it("keeps disability outreach local to DSD and excludes a subsequent unrelated question", () => {
  const earlier = "I opened One DHS to plan disability outreach. Which guide should I use?";
  expect(policyNavigation(earlier, undefined, "dsd")[1].href).toBe(DHS_EQUITY_POLICY_URL + "#page=1");
  expect(policyNavigation("Can another administration adopt it?", earlier, "dsd").map(link => link.href)).toEqual(["/practice/disability/outreach", DHS_EQUITY_POLICY_URL + "#page=3"]);
  expect(policyNavigation("How can I caption a presentation?", earlier, "dsd")).toEqual([]);
});

it.each([
  {
    earlier: "Which guide helps with disability outreach?",
    question: "If another administration adopts this intake process, who has to approve it?",
    page: 3,
    expectedEvidence: ["customized tool", "applies to all DHS employees"],
    expectedGuidance: ["before approval", "unresolved barrier"],
  },
  {
    earlier: "I advise my manager as an equity consultant on a yearlong service change.",
    question: "Our director will approve it. How do we assign responsibility?",
    page: 3,
    expectedEvidence: ["Equity Committee", "customized tool"],
    expectedGuidance: ["Equity Committee implement the policy and toolkit together", "who owns the operating change"],
  },
  {
    earlier: "The director will approve a new permanent notice for service users.",
    question: "What belongs with that proposal before it is approved?",
    page: 3,
    expectedEvidence: ["customized tool", "during the formation"],
    expectedGuidance: ["in a format they choose", "before approval"],
  },
  {
    earlier: "The pilot's closure rate has risen.",
    question: "What should I present along with the median callback wait?",
    page: 2,
    expectedEvidence: ["measurable outcomes"],
    expectedGuidance: ["median wait in minutes or hours", "eligible denominator", "observation period", "report unresolved requests separately", "proposed check"],
  },
])("grounds the writer's guidance when the learner asks: $question", async ({
  earlier, question, page, expectedEvidence, expectedGuidance,
}) => {
  provider.mockClear();
  provider.mockResolvedValueOnce("See the policy [1].");
  const result = await ask(question, [{ question: earlier, answer: "Let's look at the options." }]);
  const request = provider.mock.calls[0][0];
  for (const phrase of expectedEvidence) expect(request.input).toContain(phrase);
  for (const phrase of expectedGuidance) expect(request.instructions).toContain(phrase);
  expect(result.citations[0].sourceUrl).toBe(DHS_EQUITY_POLICY_URL + "#page=" + page);
});

it.each(["application/json", "application/x-ndjson"])("returns matching policy citation and navigation anchors for each decision via %s", async accept => {
  vi.stubEnv("PAC_UNIT", "dsd");
  try {
    const initial = "Which guide governs our disability outreach work?";
    const adoption = "If another division adopts the process, who decides?";
    for (const [question, page] of [[initial, 1], [adoption, 3]] as const) {
      provider.mockResolvedValueOnce("Check the policy for this decision [1].");
      const history = page === 1 ? [] : [{ question: initial, answer: "Use the division guide." }];
      const response = await POST(new Request("http://localhost/api/ask", {
        method: "POST", headers: { "content-type": "application/json", accept }, body: JSON.stringify({ question, history }),
      }));
      expect(response.status).toBe(200);
      const payload = accept === "application/json" ? await response.json() : JSON.parse((await response.text()).trim().split("\n").at(-1)!);
      expect(payload.navigation.map((item: { href: string }) => item.href)).toEqual(["/practice/disability/outreach", DHS_EQUITY_POLICY_URL + "#page=" + page]);
      expect(payload.citations[0].sourceUrl).toBe(DHS_EQUITY_POLICY_URL + "#page=" + page);
    }
  } finally {
    vi.unstubAllEnvs();
  }
});

it.each(["application/json", "application/x-ndjson"])("retains one page-specific role note with final answer and follow-up questions via %s", async accept => {
  const question = "As an equity consultant asked to own the change, what should I say to the director?";
  const answer = "Ask who controls the operating budget [1].";
  const followUp = "Who can commit staff time?";
  provider.mockClear();
  provider.mockResolvedValueOnce(answer + "\n\nQuestions to explore next:\n- " + followUp);
  const response = await POST(new Request("http://localhost/api/ask", { method: "POST",
    headers: { "content-type": "application/json", accept }, body: JSON.stringify({ question }) }));
  const result = accept === "application/json" ? await response.json() : JSON.parse((await response.text()).trim().split("\n").at(-1)!);
  expect(result.outcome).toBe("answered");
  expect(result.answer.match(/Equity Committee/g)).toHaveLength(1);
  expect(result.answer).toContain("work together to implement the DHS Equity Policy and toolkit. [2]");
  expect(result.citations[1]).toMatchObject({ n: 2, sourceUrl: DHS_EQUITY_POLICY_URL + "#page=1" });
  expect(JSON.stringify(result).split("work together to implement the DHS Equity Policy and toolkit.")).toHaveLength(2);
  expect(result.followUps).toEqual([followUp]);
});

it("preserves an adequate existing explanation verbatim and can add separate sourced acknowledgements when missing", () => {
  const roles = "The area equity director partners with the Equity Committee to implement the policy and toolkit.";
  const question = "Who owns implementation, the equity director or the manager?";
  const evidence = [policyEvidence(question)!];
  const citedRoles = completePolicyAnswer(roles, evidence, policyTopics(question));
  expect(citedRoles.answer).toBe(roles + " [2]");
  expect(citedRoles.evidence.at(-1)?.sourceUrl).toBe(DHS_EQUITY_POLICY_URL + "#page=1");
  expect(completePolicyAnswer(citedRoles.answer, citedRoles.evidence, policyTopics(question))).toEqual(citedRoles);
  expect(completePolicyAnswer("", evidence, policyTopics(question)).answer).toBe("");
  expect(completePolicyAnswer("Check the schedule.", evidence, policyTopics("How can I arrange a call?")).answer).toBe("Check the schedule.");
  const training = "Does my course count toward required training credit?";
  const completed = completePolicyAnswer("Check your official training record.", [policyEvidence(training)!], policyTopics(training));
  expect(completed.answer).toContain("annual staff commitment");
  expect(completed.evidence.at(-1)?.sourceUrl).toBe(DHS_EQUITY_POLICY_URL + "#page=4");
  expect(completePolicyAnswer(completed.answer, completed.evidence, policyTopics(training))).toEqual(completed);
});

// One codebase (2026-12-05): a sentence that names both requested advice and the implementation partnership follows
// One DHS's page-specific role citations: the general page-3 citation gives way to page 4 (advice) and page 1 (partnership).
it.each([
  ["The business area's equity director advises employees completing an analysis when requested; management promotes equity in planning, while equity directors and Equity Committees jointly implement the policy and toolkit.[1]",
   "The business area's equity director advises employees completing an analysis when requested; management promotes equity in planning, while equity directors and Equity Committees jointly implement the policy and toolkit. [2][3]"],
  ["The equity director works with the Equity Committee. Together they implement the policy and its tools.",
   "The equity director works with the Equity Committee. Together they implement the policy and its tools. [2]"],
])("cites an existing implementation partnership in place across singular, plural and two-sentence answers", (explanation, cited) => {
  const question = "Our director is approving this yearlong change. As an equity consultant, what should I do?";
  const evidence = [policyEvidence(question)!];
  const result = completePolicyAnswer(explanation + " Ask the director about resources.", evidence, policyTopics(question));
  expect(result.answer).toBe(cited + " Ask the director about resources.");
  expect(result.evidence.map(p => p.sourceUrl)).toContain(DHS_EQUITY_POLICY_URL + "#page=1");
  expect(completePolicyAnswer(result.answer, result.evidence, policyTopics(question))).toEqual(result);
});

it("distinguishes separate jobs from a stated implementation partnership", () => {
  const question = "Can our equity director assign work for the yearlong proposal going to the director?";
  const draft = "The equity director consults on the policy while the Equity Committee implements the toolkit.";
  const completed = completePolicyAnswer(draft, [policyEvidence(question)!], policyTopics(question));
  expect(completed.answer).toContain("work together to implement the DHS Equity Policy and toolkit");
  expect(completed.evidence.at(-1)?.sourceUrl).toBe(DHS_EQUITY_POLICY_URL + "#page=1");
});

it.each(["unless they are formally part of the required instrument", "except when the prompts are included in the customized tool"])("does not make questions a substitute for the entire instrument: %s", async exception => {
  const question = "Our director will approve this permanent change. Does answering four coaching questions meet the formal equity analysis requirement?";
  const draft = "Coaching questions may help the team prepare, but completing them alone does not satisfy the policy " + exception + ". Check the toolkit user guide. [1]";
  provider.mockImplementationOnce(async (options: { onDelta?: (delta: string) => void }) => { options.onDelta?.(draft); return draft; });
  const chunks: string[] = [];
  const result = await ask(question, [], event => { if (event.type === "text") chunks.push(event.delta); });
  expect(chunks.join("")).toBe(result.answer);
  expect(result.answer).toContain("complete the applicable instrument and include it with the proposal");
  expect(result.answer).not.toContain(exception);
  expect(result.answer).toContain("Check the toolkit user guide.");
  expect(result.citations[0].sourceUrl).toBe(DHS_EQUITY_POLICY_URL + "#page=3");
});

it("retains a policy page address in feedback and ignores a forged destination for the same citation", () => {
  const source = { n: 2, slug: policySlug, title: "DHS Equity Policy, page 1", sourceUrl: DHS_EQUITY_POLICY_URL + "#page=1" };
  const feedback = readAskFeedback(JSON.stringify({ text: "The director and committee share this work. [2]", sources: [source] }))!;
  expect(askCitationHref(feedback.sources[0])).toBe(source.sourceUrl);
  expect(askCitationHref({ ...source, sourceUrl: "https://example.org/#page=1" })).toBe(DHS_EQUITY_POLICY_URL);
});

it("does not convert an unsupported reference in the original answer into the citation for a policy note", () => {
  const question = "Who owns this service change, the manager or equity director?";
  const evidence = [policyEvidence(question)!];
  const complete = completePolicyAnswer("Unsupported claim [2]. Check the decision owner [1].", evidence, policyTopics(question));
  const checked = checkCitations(complete.answer, complete.evidence);
  expect(checked.invalidRefs).toBe(1);
  expect(checked.text).toContain("Unsupported claim.");
  expect(checked.citations.at(-1)?.sourceUrl).toBe(DHS_EQUITY_POLICY_URL + "#page=1");
});

it("keeps instructional examples out of every numbered policy reading", () => {
  const question = policyQuestion("The director will approve next year's disability outreach process. Who should own the change?", "Which policy and scope apply to disability outreach?");
  const primary = policyEvidence(question)!;
  expect(primary.content).toContain("customized tool");
  expect(primary.content).toContain("during the formation");
  expect(primary.content).not.toMatch(/coaching|learning.activity|invitation|callback|format they prefer/i);
});

it.each([
  ["Coaching questions may help prepare the analysis, but the policy expressly says learning-activity questions do not replace the required instrument.[1]", "Coaching questions can help prepare"],
  ["The DHS Equity Policy says a meeting after approval cannot establish that participants shaped the original decision. [1]", "A meeting after approval cannot show"],
  ["The DHS Equity Policy supports meaningful engagement while choices remain open and specifically recognizes invitation, timing and callback design as choices that may still be influenced after another decision is approved. [1]", "is a practical example"],
])("corrects an unsupported attribution observed in production: %s", async (claim, repaired) => {
  provider.mockClear();
  provider.mockResolvedValueOnce("Ask who can change the process. " + claim + " Preserve the recipient’s choice.\n\nQuestions to explore next:\n- Who will follow up?");
  const result = await ask("Our director will approve a permanent outreach procedure. What does the equity policy require?");
  expect(result.answer).toContain(repaired);
  expect(result.answer).toContain("Ask who can change the process.");
  expect(result.answer).toContain("Preserve the recipient’s choice.");
  expect(result.answer).not.toContain(claim);
  expect(result.followUps).toEqual(["Who will follow up?"]);
  expect(result.citations[0].sourceUrl).toBe(DHS_EQUITY_POLICY_URL + "#page=3");
});

it("preserves accurate and negative source statements and leaves unrelated answers untouched", () => {
  const evidence = policyEvidence("When is formal equity analysis required?")!;
  for (const text of [
    "The policy says the action must be accompanied by the Equity Analysis or Equity Scan. [1]",
    "The policy does not say that coaching questions are sufficient.",
    "If the invitation is still open, consider testing it with people affected.",
  ]) expect(clarifyPolicyAttribution(text, evidence)).toBe(text);
  const other = "Our local policy says the invitation lists callback choices.";
  expect(clarifyPolicyAttribution(other, undefined)).toBe(other);
});

it("keeps a superseded policy attribution out of streamed text as well as the final answer", async () => {
  const claim = "The policy expressly says coaching questions do not replace the instrument.[1]";
  provider.mockImplementationOnce(async (options: { onDelta?: (delta: string) => void }) => {
    options.onDelta?.(claim);
    return claim;
  });
  const chunks: string[] = [];
  const result = await ask("Which equity analysis must accompany a permanent change the director will approve?", [],
    event => { if (event.type === "text") chunks.push(event.delta); });
  expect(chunks.join("")).toBe(result.answer);
  expect(result.answer).not.toContain("expressly says");
});

it.each([
  "Respond by accepting the equity-analysis role without accepting unsupported operational or approval authority:",
  "Respond by accepting the analysis and advisory work—not unconfirmed operational ownership or approval authority.",
  "Accept the formal analysis assignment.",
])("does not assign the learner an analysis role in a heading or sentence: %s", async opening => {
  const q = "I’m the equity professional advising on a proposed yearlong service change. The manager asked me to own the fix. How should I respond?";
  const draft = opening + "\n\nI can document the equity concern and offer options. [1]";
  provider.mockImplementationOnce(async (options: { onDelta?: (delta: string) => void }) => {options.onDelta?.(draft); return draft;});
  const chunks: string[] = [];
  const result = await ask(q, [], event => { if (event.type === "text") chunks.push(event.delta); });
  expect(chunks.join("")).toBe(result.answer);
  expect(result.answer).toContain("Ask who has been assigned to complete the formal analysis");
  expect(result.answer).toContain("I can document the equity concern and offer options.");
  expect(result.answer).not.toContain(opening);
  expect(result.answer.match(/Equity Committee/g)).toHaveLength(1);
  expect(result.citations.some(c => c.sourceUrl === DHS_EQUITY_POLICY_URL + "#page=1")).toBe(true);
  expect(provider.mock.calls.at(-1)![0].instructions).toContain("before suggesting the learner take that work");
});

it("retains the completed outreach decision and the real invitation and callback choices", async () => {
  const q = "Our outreach process was approved yesterday. Can Friday’s information session count as community input into the decision?";
  const draft = "Not unless the underlying decision is still open. Friday’s session can still inform an invitation or callback change. [1]";
  provider.mockResolvedValueOnce(draft);
  const result = await ask(q);
  expect(result.answer).toContain("The session cannot change the decision already approved.");
  expect(result.answer).toContain("an invitation or callback change.");
  expect(result.answer).not.toContain("underlying decision");
  expect(provider.mock.calls.at(-1)![0].instructions).toContain("named decision was approved");
});

it.each([
  " and follow the Toolkit user guide.[1]",
  ", following the Toolkit user guide.[1]",
])("distinguishes required analysis from additional help in the user guide: %s", async ending => {
  const q = "For this permanent service change going to the director, what equity analysis does the policy require?";
  const requirement = "The action must be accompanied by the Equity Analysis, Equity Scan or a customized tool developed in consultation with an equity director";
  provider.mockResolvedValueOnce(requirement + ending);
  const result = await ask(q);
  expect(result.answer).toContain(requirement);
  expect(result.answer).not.toContain(ending);
  expect(result.answer).toMatch(/further guidance/i);
  expect(result.citations[0].sourceUrl).toBe(DHS_EQUITY_POLICY_URL + "#page=3");
  expect(policyEvidence(q)?.content).toContain("offers further guidance on applying an analysis or scan");
});

it("retrieves conditional policy requirements for a long-term service approval without requiring a job title in the question",()=>{
 expect(policyEvidence("What should I consider before approving a long-term service change?")?.sourceUrl).toBe(DHS_EQUITY_POLICY_URL + "#page=3");
 expect(policyEvidence("Should I approve a long-term vacation plan?")).toBeUndefined();
});
