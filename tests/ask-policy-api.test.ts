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
  expect(input).toContain("electronic agreement");
  expect(result.citations).toHaveLength(1);
  expect(result.citations[0].sourceUrl).toBe(DHS_EQUITY_POLICY_URL+"#page=5");
});
it.each(["unconfigured", "failed"])("returns supported training guidance when the writer is %s", async mode => {
  if (mode==="unconfigured") services.configured.mockReturnValue(false);
  else services.writer.mockRejectedValue(new Error("unavailable"));
  const result=await request(earlier);
  expect(result.answer).not.toContain(stale);
  expect(result.answer).toContain("training record");
  expect(result.answer).toContain("acknowledgement");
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
