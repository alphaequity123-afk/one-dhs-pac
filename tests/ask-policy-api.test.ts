import { beforeEach, expect, it, vi } from "vitest";
import { DHS_EQUITY_POLICY_URL } from "../lib/ask/policy-evidence";
import { OUTREACH_GUIDE } from "../lib/ask/policy-navigation";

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
  // What the reader is left with: the words after the last "start over", as the Ask box shows them.
  const restart = events.findLastIndex(event => event.type === "restart");
  return { ...events.at(-1), streamedAnswer: events.slice(restart + 1).filter(event => event.type === "text").map(event => event.delta).join("") };
}

beforeEach(() => {
  // These are One DHS cases (the outreach guide opens on the One DSD site); the suite runs under both units.
  vi.stubEnv("PAC_UNIT", "dhs");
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
  expect(result.navigation).toEqual([{title:"One DSD disability outreach guide",href:OUTREACH_GUIDE},{title:"DHS Equity Policy",href:DHS_EQUITY_POLICY_URL+"#page=1"}]);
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

const presentDSD = "I’m supporting a One DSD change to disability outreach. I opened One DHS. Which program should I use, and whose policy applies?";
const receiving = "If another administration adopts the same process later, whose decision do I need to revisit?";
const askForCall = "They want a call this evening. What can I promise before I know who is available?";
const invitationHistory = [{ question: "A person says the written invitation is hard to use. What can I do today?", answer: "Ask which contact format works." }];

it.each([false, true])("corrects both decision scope and suggested questions in the existing learner flow (stream=%s)", async stream => {
  services.writer.mockImplementationOnce(async ({onDelta}) => {
    const draft = "Use the One DSD guide. Confirm the actual decision owner and whether the receiving area requires a formal equity analysis. [1]\n\nQuestions to explore next:\n- Does the receiving area require a formal equity analysis for this change?\n- What if another administration adopts the same change?\n- Who owns this DSD outreach decision?";
    onDelta?.(draft);
    return draft;
  });
  const initial = await request(presentDSD, [], stream);
  if (stream) expect(initial.streamedAnswer).toBe(initial.answer);
  // The guide opens inside the same application (owner, 2026-12-05), so no note about another site is added.
  expect(initial.answer).not.toContain("notes stay in this tab");
  expect(initial.answer).not.toMatch(/receiving area/i);
  expect(initial.answer).toContain("this DSD change meets the DHS Equity Policy");
  expect(initial.followUps.join(" ")).not.toMatch(/receiving|another administration/i);
  expect(initial.followUps).toContain("Who owns this DSD outreach decision?");
  expect(initial.navigation).toEqual([{title:"One DSD disability outreach guide",href:OUTREACH_GUIDE}, {title:"DHS Equity Policy",href:DHS_EQUITY_POLICY_URL+"#page=1"}]);
  expect(services.writer.mock.calls[0][0].instructions).not.toMatch(/receiving administration|revisit who can authorize adoption/i);
  services.writer.mockResolvedValueOnce("Confirm who can decide in the receiving administration. [1]\n\nQuestions to explore next:\n- What can the receiving administration decide?");
  const next = await request(receiving, [{question:presentDSD,answer:initial.answer}], stream);
  expect(next.answer).toContain("receiving administration");
  expect(next.followUps).toContain("What can the receiving administration decide?");
  expect(next.navigation[1].href).toBe(DHS_EQUITY_POLICY_URL+"#page=3");
  expect(next.citations[0].sourceUrl).toBe(next.navigation[1].href);
});
it.each([false, true])("adds a reliable time to report back in the recorded callback exchange (stream=%s)", async stream => {
  const draft = "I’ll check whether someone is available this evening and let you know. Only give a specific callback time if you control it or have confirmed it. [1]";
  services.writer.mockImplementationOnce(async ({onDelta}) => { onDelta?.(draft); return draft; });
  const response = await request(askForCall,invitationHistory,stream);
  if (stream) expect(response.streamedAnswer).toBe(response.answer);
  expect(response.answer).not.toBe(draft);
  expect(response.answer).toMatch(/\b(?:when|by|time for|time to)\b.{0,110}\b(?:update|confirm|hear back|report back)|\b(?:update|confirm|hear back|report back)\b.{0,75}\b(?:when|by|time)\b/i);
  expect(response.answer).toContain("Only give a specific callback time");
});

it("continues to give a time to hear back with no retrieved passage and when the provider is offline", async () => {
  services.retrieve.mockResolvedValue({ passages: [] });
  services.writer.mockImplementationOnce(async ({onDelta}) => {
    const draft = "Check who can make the call before you promise coverage.";
    onDelta?.(draft);
    return draft;
  });
  const general = await request(askForCall,invitationHistory,true);
  expect(general.streamedAnswer).toBe(general.answer);
  expect(general.answer).toContain("Would it work if I update you by 4 p.m.");
  services.configured.mockReturnValue(false);
  services.retrieve.mockResolvedValue({passages:[{passageId:301,resourceId:"invitation",slug:"accessible-invitations",title:"Accessible invitations",heading:"Contact options",parentTitle:null,sourceUrl:null,content:"Ask before promising an evening telephone appointment. Check which contact arrangement works for the person."}]});
  const fallback = await request(askForCall,invitationHistory);
  expect(fallback.answer).toContain("Would it work if I update you by 4 p.m.");
  expect(fallback.citations[0].excerpt).not.toContain("Would it work if I update you by 4 p.m.");
});

it("keeps a DSD decision local when a colleague from another unit only helps arrange outreach", async () => {
  const q="I opened One DHS to plan disability outreach for DSD. Another unit is helping schedule a meeting. Which guide should I use?";
  const result=await request(q);
  expect(result.navigation[1].href).toBe(DHS_EQUITY_POLICY_URL+"#page=1");
  expect(services.writer.mock.calls[0][0].instructions).not.toMatch(/receiving administration|revisit who can authorize adoption/i);
});

it.each([
  "One DHS and One DSD keep notes separate.",
  "Your progress notes do not transfer between the sites.",
  "Copy your draft before opening One DSD.",
  "Your notes stay in this One DHS tab.",
])("keeps an existing learner-facing note handoff exactly once: %s", async existing => {
  services.writer.mockResolvedValueOnce("Open the One DSD outreach guide. [1] "+existing);
  const result=await request(presentDSD);
  expect(result.answer).toContain(existing);
  expect(result.answer).not.toContain("Copy any notes you want to take into One DSD.");
});

it.each([false,true])("preserves the source of optional DSD indicators without promoting the authoring scope (stream=%s)", async stream => {
  services.retrieve.mockResolvedValue({passages:[{passageId:92,resourceId:"data",slug:"division-measures",title:"DSD Equity Director toolkit",heading:"Indicators",parentTitle:null,sourceUrl:null,content:"Suggested indicators include processing time and successful service connection."}]});
  const draft = "The agency-wide Equity Director toolkit from DSD lists processing time and successful service connection as distinct indicators.[2] The DHS Equity Policy applies agency-wide.[1]";
  services.writer.mockImplementationOnce(async ({onDelta})=>{onDelta?.(draft);return draft;});
  const result=await request("Our pilot report says more inquiries closed on time. Can we describe that as better access?",[],stream);
  expect(result.answer).toContain("Equity Director toolkit from DSD lists processing time and successful service connection");
  expect(result.answer).not.toContain("agency-wide Equity Director toolkit");
  expect(result.answer).toContain("DHS Equity Policy applies agency-wide.");
  if(stream) expect(result.streamedAnswer).toBe(result.answer);
});


const scopeRepairQuestion = "I’m the equity professional advising on a proposed yearlong service change. The manager asked me to own the fix. How should I respond?";
it("grounds the approval and sources from the recorded role-assignment exchange before streaming", async () => {
  services.retrieve.mockResolvedValue({ passages: [] });
  const draft = "Respond by accepting a defined advisory contribution—not ownership of an operational fix unless that responsibility and authority are explicitly assigned. You might say:\n\n> “I can document the equity concern, assess evidence, compare options and recommend changes. Before I own implementation, we need to confirm who controls the service decision, staffing and funding; who is assigned to complete or coordinate the formal equity analysis; and who owns operational delivery. I’ll record unresolved barriers and bring them to the decision owner for response.”\n\nBecause the proposed service change lasts a year and is scheduled for manager approval, it must be accompanied by the DHS Equity Analysis, Equity Scan, or a customized tool developed in consultation with an equity director. If a customized tool is used, include the completed tool with the proposal; the Toolkit user guide can help with application.[1] Confirm whether you were formally assigned to complete or coordinate that analysis. If you are the business area’s equity director, the policy identifies an advisory role when employees request help; it does not make you the operational owner.[1]\n\nBefore approval, propose inviting affected people to test a real, changeable part of the service in their preferred format. Carry their concerns and unresolved access barriers into the analysis and decision review. The policy calls for meaningful, ongoing engagement during the formation of new or recurring practices.[1] The manager should then decide, identify operational owners, commit resources or explain constraints, and establish how concerns will receive a response.[2][3]\n\nThe area equity director and Equity Committee work together to implement the DHS Equity Policy and toolkit. [4]" + "\n\nQuestions to explore next:\n- Who can authorize the change?\n- What should the manager approve?";
  services.writer.mockImplementationOnce(async (options: { onDelta?: (s: string) => void }) => { options.onDelta?.(draft); return draft; });
  const result = await request(scopeRepairQuestion, [], true);
  expect(result.answer).not.toMatch(/is scheduled for manager approval|manager should then decide/i);
  expect(result.answer).toContain("whether that decision is scheduled");
  expect(result.answer).toContain("customized tool developed in consultation with an equity director");
  expect(result.answer).toContain("assess evidence, compare options");
  expect(result.streamedAnswer).toBe(result.answer);
  expect(result.followUps).toContain("Who can approve the change, and has that decision been scheduled?");
  const pageFor = (expression: RegExp) => {
    const n = Number(expression.exec(result.answer)?.[1]);
    return result.citations.find((s: { n: number }) => s.n === n)?.sourceUrl;
  };
  expect(pageFor(/customized tool developed in consultation with an equity director\.\s*\[(\d+)\]/)).toBe(DHS_EQUITY_POLICY_URL + "#page=3");
  expect(pageFor(/when employees request help[^\n]{0,90}?\[(\d+)\]/)).toBe(DHS_EQUITY_POLICY_URL + "#page=4");
  expect(result.citations.some((c: { sourceUrl?: string }) => c.sourceUrl === DHS_EQUITY_POLICY_URL + "#page=1")).toBe(true);
});
it.each([
  ["The manager will approve the proposal on Friday.", "The manager will approve the proposal."],
  ["The director will approve the proposal. What should the director clarify?", "The director will approve the proposal."],
])("honors the approver identified in the learner's follow-up: %s", async (latest, supported) => {
  services.writer.mockResolvedValueOnce(supported + " Check the source. [1]");
  const response = await request(latest,[{ question: scopeRepairQuestion, answer: "The manager should approve."}],true);
  expect(response.answer).toContain(supported);
  expect(response.streamedAnswer).toBe(response.answer);
});
it.each(["unconfigured","failed"])("preserves conditions and separate primary-source links when the writer is %s", async mode => {
  if (mode === "unconfigured") services.configured.mockReturnValue(false);
  else services.writer.mockRejectedValue(new Error("unavailable"));
  const response = await request(scopeRepairQuestion);
  expect(response.answer).toContain("has that approval been scheduled?");
  const citations = response.citations as { excerpt:string;sourceUrl:string }[];
  expect(citations.find(c => c.excerpt.includes("advises employees"))?.sourceUrl).toBe(DHS_EQUITY_POLICY_URL + "#page=4");
  expect(citations.find(c => c.excerpt.includes("Formal equity analysis"))?.sourceUrl).toBe(DHS_EQUITY_POLICY_URL + "#page=3");
  expect(citations.find(c => c.excerpt.includes("Equity Committee"))?.sourceUrl).toBe(DHS_EQUITY_POLICY_URL + "#page=1");
});
