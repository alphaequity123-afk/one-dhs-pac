import { beforeEach, expect, it, vi } from "vitest";
import { DHS_EQUITY_POLICY_URL } from "../lib/ask/policy-evidence";
import { DSD_OUTREACH_GUIDE } from "../lib/ask/outreach";

vi.mock("server-only", () => ({}));
const services = vi.hoisted(() => ({
  configured: vi.fn(() => true), writer: vi.fn(), retrieve: vi.fn(), graph: vi.fn(async () => []),
}));
vi.mock("@/lib/db", () => ({ databaseConfigured: () => true, sql: vi.fn() }));
vi.mock("@/lib/ask/openai", () => ({
  MODELS: { answer: () => "test", rerank: () => "test" },
  aiConfigured: services.configured, respondStream: services.writer, respond: vi.fn(),
}));
vi.mock("@/lib/ask/retrieve", () => ({
  retrieve: services.retrieve, graphContext: services.graph, relatedFor: async () => [],
}));
import { POST } from "../app/api/ask/route";

const stale = "The old leadership case awards required training credit when a director approves an exception.";
const earlier = "I completed a voluntary One DSD leadership case. Does it count for annual Toolkit training?";
async function request(question: string, history: { question: string; answer: string }[] = [], stream = false) {
  const response = await POST(new Request("http://test.local/api/ask", {
    method: "POST", headers: { "content-type": "application/json", accept: stream ? "application/x-ndjson" : "application/json" },
    body: JSON.stringify({ question, history }),
  }));
  expect(response.status).toBe(200);
  if (!stream) return response.json();
  const events = (await response.text()).trim().split("\n").map(line => JSON.parse(line));
  expect(events.at(-1).type).toBe("done");
  return events.at(-1);
}

beforeEach(() => {
  vi.clearAllMocks();
  services.configured.mockReturnValue(true);
  services.retrieve.mockResolvedValue({ passages: [{ passageId: 91, resourceId: "course", slug: "old-course", title:"Growth plan", heading:"Practice", parentTitle:null, sourceUrl:"https://example.org/book", content:stale }] });
  services.writer.mockResolvedValue("Check the agency training record and the separate annual acknowledgement. [1]");
});
it.each([false, true])("uses the controlling passage with a stale prior reply in both JSON and streamed requests (%s)", async stream => {
  const result=await request("My supervisor liked my decision record. Does that establish credit?", [{ question: earlier, answer: stale }], stream);
  const input=services.writer.mock.calls[0][0].input;
  expect(input).not.toContain(stale);
  expect(input).toContain("electronically sign their agreement");
  expect(result.citations).toHaveLength(1);
  expect(result.citations[0].sourceUrl).toBe(DHS_EQUITY_POLICY_URL+"#page=5");
});
it.each(["unconfigured", "failed"])("returns supported training guidance when the writer is %s", async mode => {
  if (mode==="unconfigured") services.configured.mockReturnValue(false);
  else services.writer.mockRejectedValue(new Error("unavailable"));
  const result=await request(earlier);
  expect(result.answer).not.toContain(stale);
  expect(result.answer).toContain("training record");
  expect(result.answer).toContain("annual staff commitment");
  expect(result.answer).toContain("electronically sign their agreement");
  expect(result.answer).toContain("**Applying the policy**");
  expect(result.citations[0].excerpt).not.toContain("manager-approved");
  expect(result.citations[0].sourceUrl).toBe(DHS_EQUITY_POLICY_URL+"#page=5");
});
it.each([false,true])("sends an actionable division handoff along with the primary policy (%s)", async stream => {
  services.retrieve.mockResolvedValue({ passages: [] });
  const result=await request("I opened One DHS for a DSD change to disability outreach. Which program should I use?",[],stream);
  expect(result.navigation).toEqual([{title:"One DSD disability outreach guide",href:DSD_OUTREACH_GUIDE},{title:"DHS Equity Policy",href:DHS_EQUITY_POLICY_URL+"#page=1"}]);
  expect(result.citations[0].sourceUrl).toBe(DHS_EQUITY_POLICY_URL+"#page=1");
});

it.each([false, true])("keeps the formal-analysis citation and the outreach navigation on page 3 for a receiving administration (%s)", async stream => {
  services.writer.mockResolvedValue("Check the adopting administration's authority and the long-term approval conditions. [1]");
  const response = await request("If a different administration adopts the same process, who decides?", [
    { question: "I opened One DHS to plan disability outreach for DSD. Which guide applies?", answer: "The current task is division-specific." },
  ], stream);
  expect(response.citations[0].sourceUrl).toBe(DHS_EQUITY_POLICY_URL + "#page=3");
  expect(response.navigation[1].href).toBe(response.citations[0].sourceUrl);
});

it.each([
  ["A director will approve a recurring service invitation for the next year. What needs to accompany the proposal?",
    ["before approval", "person affected", "decision owner"]],
  ["I’m an equity consultant advising a manager on a yearlong service change. Who owns the work?",
    ["Equity Committee", "together", "designated equity director", "resources"]],
  ["How could we measure service access and the median callback wait?",
    ["minutes or hours", "eligible denominator", "unresolved requests", "cited toolkit"]],
])("sends the writer practical guidance for the decision described: %s", async (question, checks) => {
  await request(question as string);
  const instructions = services.writer.mock.calls[0][0].instructions as string;
  for (const phrase of checks as string[]) expect(instructions).toContain(phrase);
});

it.each([false, true])("retains the separate annual commitment and agreement in the final answer (%s)", async stream => {
  services.retrieve.mockResolvedValue({ passages: [] });
  services.writer.mockResolvedValue("Your assigned training is listed in your official record. [1] A made-up rule [2].\n\nQuestions to explore next:\n- How do I check my assignment?");
  const result = await request(earlier, [], stream);
  expect(result.answer).toContain("annual staff commitment");
  expect(result.answer).toContain("electronic agreement");
  expect(result.answer).not.toContain("A made-up rule [2]");
  expect(result.citations.map((s: { sourceUrl: string }) => s.sourceUrl)).toEqual([DHS_EQUITY_POLICY_URL + "#page=5", DHS_EQUITY_POLICY_URL + "#page=4"]);
  expect(result.followUps).toEqual(["How do I check my assignment?"]);
});
it("separates the governance partnership from an advisor's operational assignment and only adds it when needed", async () => {
  const question = "An equity consultant advises my manager on a yearlong service change. Who owns the work?";
  services.writer.mockResolvedValueOnce("Ask the director to confirm the owner of the operational change. [1]");
  const result = await request(question);
  expect(result.answer).toContain("equity director and Equity Committee work together");
  expect(result.citations.at(-1).sourceUrl).toBe(DHS_EQUITY_POLICY_URL + "#page=1");
  services.writer.mockResolvedValueOnce("The equity director and Equity Committee jointly implement the policy and toolkit. [1]");
  const addressed = await request(question);
  expect(addressed.answer.match(/Equity Committee/g)).toHaveLength(1);
});

it.each([
  ["The policy specifically says questions from a learning activity do not replace that required instrument.[1]", "Coaching questions can help prepare"],
  ["The policy expressly says learning-activity questions do not replace the instrument.[1]", "Coaching questions can help prepare"],
  ["The DHS Equity Policy says a meeting after approval cannot establish that participants shaped the original decision. [1]", "A meeting after approval cannot show"],
  ["The DHS Equity Policy supports meaningful engagement while choices remain open and specifically recognizes invitation, timing and callback design as choices that may still be influenced after another decision is approved. [1]", "is a practical example"],
])("checks the published attribution before showing policy text in the streamed answer: %s", async (claim, repaired) => {
  services.writer.mockImplementationOnce(async (options: { onDelta?: (s: string) => void }) => {
    const draft = claim + " Ask who can change the plan.\n\nQuestions to explore next:\n- Who will follow up?";
    options.onDelta?.(draft);
    return draft;
  });
  const response = await POST(new Request("http://test.local/api/ask", {
    method: "POST", headers: { "content-type": "application/json", accept: "application/x-ndjson" },
    body: JSON.stringify({question: "Our director will approve next year's outreach procedure. What does the equity policy require?"}),
  }));
  const events = (await response.text()).trim().split("\n").map(line => JSON.parse(line));
  const result = events.at(-1);
  expect(result.type).toBe("done");
  expect(result.answer).toContain(repaired);
  expect(result.answer).toContain("Ask who can change the plan.");
  expect(events.filter(e => e.type === "text").map(e => e.delta).join("")).toBe(result.answer);
  expect(result.followUps).toEqual(["Who will follow up?"]);
  expect(result.citations[0].sourceUrl).toBe(DHS_EQUITY_POLICY_URL + "#page=3");
  expect(result.citations[0].excerpt).not.toMatch(/coaching|learning.activity|invitation|callback/i);
});

it.each([
  [earlier, "The DHS Equity Policy separates voluntary leadership work from assigned training, which is delivered through the agency learning platform and documented annually in your training record; it does not provide a manager-approved credit exception.[1]", "Completing a voluntary leadership case alone does not establish credit", "#page=5"],
  ["I’m the equity professional advising on a proposed yearlong service change. The manager asked me to own the fix.", "The area equity director and Equity Committee implement the policy and toolkit together; management promotes equity in planning and must confirm ownership and resources.[1]", "For this change, ask the decision owner", "#page=3"],
])("keeps local operational advice out of the official credit and role duties (%s)", async (question, claim, correction, page) => {
  services.writer.mockResolvedValueOnce(claim);
  const result=await request(question);
  expect(result.answer).toContain(correction);
  expect(result.answer).not.toContain(claim);
  expect(result.citations[0].sourceUrl).toBe(DHS_EQUITY_POLICY_URL+page);
  if (page==="#page=3") {
    expect(result.answer).toContain("Equity Committee implement the policy and toolkit together");
    expect(result.answer).toContain("management promotes equity in planning");
  }
});

it("answers the approval the learner named without introducing a separate decision", async () => {
  const q = "Our outreach process was approved yesterday. Can Friday’s information session count as community input into the decision?";
  services.writer.mockResolvedValueOnce("Not unless the underlying decision is still open. Approval of the outreach process does not by itself establish whether Friday’s session can influence the decision. A meeting after a final decision cannot show that participants influenced that earlier decision. [1] Ask which implementation choices are still open.\\n\\n**Focused question:** Was only the outreach process approved yesterday, or was the underlying program decision also finalized?");
  const result = await request(q, [], true);
  expect(result.answer).toContain("decision already approved");
  expect(result.answer).toContain("implementation choices are still open");
  expect(result.answer).not.toMatch(/underlying|does not by itself establish|Focused question/);
  expect(services.writer.mock.calls[0][0].instructions).toContain("named decision was approved");
});
it("asks who was assigned to analyze the decision and preserves the advisory contribution", async () => {
  const q = "I’m the equity professional advising on a proposed yearlong service change. The manager asked me to own the fix. How should I respond?";
  services.writer.mockResolvedValueOnce("Respond by accepting the analysis and advisory work—not unconfirmed operational ownership or approval authority. I can document the equity concern and offer options. [1]");
  const result = await request(q, [], true);
  expect(result.answer).toContain("Ask who has been assigned to complete the formal analysis");
  expect(result.answer).toContain("I can document the equity concern");
  expect(result.answer).toContain("Equity Committee");
  expect(result.answer).not.toContain("accepting the analysis");
  expect(services.writer.mock.calls[0][0].instructions).toContain("before suggesting the learner take that work");
});

it("keeps the analysis assignment check out of unrelated training questions", async () => {
  await request("I’m an equity consultant. Does this voluntary course count toward assigned annual Toolkit training?");
  expect(services.writer.mock.calls[0][0].instructions).not.toContain("before suggesting the learner take that work");
});

it.each([
  "The proposal must be accompanied by the DHS Equity Analysis or Equity Scan—or a customized tool developed in consultation with an equity director—and follow the Toolkit user guide.[1]",
  "It must be accompanied by an Equity Scan or a customized tool developed in consultation with an equity director, following the Toolkit user guide.[1]",
  "The DHS Equity Policy requires staff to follow the Toolkit user guide.[1]",
])("keeps the user guide distinct from the required instrument: %s", async claim => {
  services.writer.mockResolvedValueOnce(claim);
  const result = await request("Which equity analysis must accompany a yearlong change our director will approve?",[],true);
  expect(result.answer).toMatch(/user guide offers further guidance on applying an analysis or scan/i);
  expect(result.answer).not.toMatch(/and follow the toolkit|following the toolkit|requires staff to follow/i);
  expect(result.citations[0].sourceUrl).toBe(DHS_EQUITY_POLICY_URL+"#page=3");
  expect(services.writer.mock.calls[0][0].input).toContain("offers further guidance");
});
it("retains an optional indicator without assigning agency-wide authority to the DSD toolkit", async () => {
  services.retrieve.mockResolvedValue({passages:[{passageId:92,resourceId:"data",slug:"division-measures",title:"Director toolkit",heading:"Indicators",parentTitle:null,sourceUrl:null,content:"Suggested indicators include successful service connection."}]});
  services.writer.mockResolvedValueOnce("Successful connection is a suggested indicator in the Equity Director toolkit from DSD, which applies agency-wide where relevant.[2]");
  const result = await request("What should I put beside the pilot closure rate and median callback wait?");
  expect(result.answer).toContain("suggested indicator");
  expect(result.answer).not.toContain("applies agency-wide");
  expect(result.citations[0].slug).toBe("division-measures");
});
