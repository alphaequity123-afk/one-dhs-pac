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
  expect(result.navigation).toEqual([{title:"One DSD disability outreach guide",href:DSD_OUTREACH_GUIDE},{title:"DHS Equity Policy",href:DHS_EQUITY_POLICY_URL}]);
  expect(result.citations[0].sourceUrl).toBe(DHS_EQUITY_POLICY_URL+"#page=1");
});
