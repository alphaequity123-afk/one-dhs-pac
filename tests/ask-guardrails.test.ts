import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({ configured: vi.fn(), retrieve: vi.fn(), write: vi.fn(), web: vi.fn() }));
vi.mock("@/lib/ask/openai", () => ({ MODELS: { answer: () => "test", rerank: () => "test" }, aiConfigured: m.configured, respond: vi.fn(), respondStream: m.write }));
vi.mock("@/lib/ask/retrieve", () => ({ retrieve: m.retrieve, graphContext: vi.fn(async () => []), relatedFor: vi.fn(async () => [{ slug: "wg", title: GROUP_FULL + " notes", kind: "reading" }]) }));
vi.mock("@/lib/ask/web-search", async original => ({ ...(await original<typeof import("@/lib/ask/web-search")>()), searchWeb: m.web }));
import { ask, type AskProgress } from "@/lib/ask/ask";
import { WORKING_GROUP_NAME, namesWorkingGroup, neutralWorkingGroupName } from "@/lib/kb/working-group-wording";
import { neutralResult, neutralStream } from "@/lib/ask/working-group-guard";
import { APPLICATION_ADDRESS, APPLICATION_SLUG, applicationFacts, applicationPassage, asksAboutApplication } from "@/lib/ask/application-evidence";
import { waiverChangeGuidance, withPinnedPassages } from "@/lib/ask/canonical-evidence";
import { askCitationHref } from "@/lib/ask/citation-href";
import { canonicalHref } from "@/lib/ask/canonical-sources";
import { hcbsEvidence } from "@/lib/hcbs/evidence";

/**
 * The spellings the owner rule covers, written out from the helper's own pattern (lib/kb/working-group-wording.ts)
 * rather than copied here: each alternative with its optional parts filled in.
 */
const SPELLINGS = WORKING_GROUP_NAME.source.split("|").map(alternative => alternative
  .replace(/\\b/g, "").replace(/\(\?:([^)]*)\)\?/g, "$1").replace(/(.)\?/g, "$1"));
const [GROUP_FULL, GROUP_SHORT, ACRONYM] = SPELLINGS;
const ADDRESS = "https://mn.gov/dhs/partners-and-providers/news-initiatives-reports-workgroups/long-term-services-and-supports/wcmawg/";

const passage = { passageId: 11, resourceId: "r1", slug: "case-management-reading", title: "Case management", parentTitle: null, heading: "", content: "Case managers support informed choice.", sourceUrl: null, score: 1, keywordRank: 1, semanticRank: null, kind: "reading", tier: null, collection: null };

beforeEach(() => {
  vi.stubEnv("PAC_UNIT", "dsd");
  m.configured.mockReturnValue(true);
  m.retrieve.mockReset().mockResolvedValue({ passages: [passage], timings: {} });
  m.web.mockReset().mockResolvedValue([{ title: `${GROUP_FULL} (${ACRONYM})`, url: ADDRESS, text: `The ${GROUP_FULL} advises DHS on case management. ${ACRONYM} meets monthly.` }]);
  m.write.mockReset();
});

describe("the spellings under test come from the helper", () => {
  it("are three real spellings the helper recognizes", () => {
    expect(SPELLINGS).toHaveLength(3);
    for (const spelling of SPELLINGS) expect(namesWorkingGroup(spelling), spelling).toBe(true);
    expect(namesWorkingGroup(ADDRESS)).toBe(false);
  });
});

describe("everything Ask returns leaves the working group's formal name out", () => {
  it("the answer, its sources (web included), related readings and suggested questions come out neutral, addresses intact", () => {
    const result = neutralResult({
      answer: `The program works with the ${GROUP_FULL} (${ACRONYM}). Read more at ${ADDRESS}.`,
      citations: [{ n: 1, passageId: null, slug: "web-1", title: `Web: ${GROUP_SHORT}`, parentTitle: "mn.gov", excerpt: `${ACRONYM} meets monthly.`, sourceUrl: ADDRESS }],
      related: [{ slug: "x", title: `${GROUP_FULL} charter`, kind: "reading" }],
      followUps: [`What does the ${ACRONYM} report on?`],
    });
    expect(namesWorkingGroup(JSON.stringify({ ...result, citations: result.citations.map(c => ({ ...c, sourceUrl: "" })) }))).toBe(false);
    expect(result.answer).toContain("case management working group");
    expect(result.answer).toContain(ADDRESS);
    expect(result.citations[0].sourceUrl).toBe(ADDRESS);
    expect(result.followUps[0]).toBe("What does the case management working group report on?");
  });

  it("words streamed while the answer is written never show the name, wherever the pieces break", () => {
    const text = `${"Here is some context about case management in Minnesota. ".repeat(3)}The ${GROUP_FULL}, also called ${ACRONYM}, is described at ${ADDRESS} and meets monthly. ${"More text follows here. ".repeat(6)}`;
    for (const size of [1, 3, 7, 16, 41]) {
      const shown: string[] = [];
      let seen = "";
      const sink = neutralStream<AskProgress>(event => { if (event.type === "text") { seen += event.delta; shown.push(seen); } })!;
      for (let i = 0; i < text.length; i += size) sink({ type: "text", delta: text.slice(i, i + size) });
      sink.flush();
      expect(seen, `pieces of ${size}`).toBe(neutralWorkingGroupName(text));
      for (const partial of shown) expect(namesWorkingGroup(partial), partial).toBe(false);
    }
  });

  it("a restarted attempt starts the shown words over", () => {
    const events: AskProgress[] = [];
    const sink = neutralStream<AskProgress>(event => events.push(event))!;
    sink({ type: "text", delta: "x".repeat(200) + " " + "y".repeat(200) });
    sink({ type: "restart" });
    sink({ type: "text", delta: `Short ${ACRONYM}.` });
    sink.flush();
    const after = events.slice(events.findIndex(e => e.type === "restart") + 1).map(e => e.type === "text" ? e.delta : "").join("");
    expect(after).toBe("Short case management working group.");
  });

  it("a web result never brings the name to the writer, and the finished answer and stream are neutral", async () => {
    m.write.mockImplementation(async ({ onDelta }: { onDelta?: (delta: string) => void }) => {
      const reply = `The program works with the ${GROUP_FULL} [2]. Its acronym is ${ACRONYM} [2].\n\nQuestions to explore next:\n- What does the ${ACRONYM} examine?\n- When does the ${GROUP_SHORT} report?`;
      for (const piece of reply.match(/[\s\S]{1,5}/g)!) onDelta?.(piece);
      return reply;
    });
    const streamed: string[] = [];
    let seen = "";
    const result = await ask("Which case management working group does this program work with, and what is the group's official name?", [], event => { if (event.type === "text") { seen += event.delta; streamed.push(seen); } });
    const prompt = m.write.mock.calls.at(-1)![0] as { input: string; instructions: string };
    expect(namesWorkingGroup(prompt.input)).toBe(false);
    expect(prompt.input).toContain(ADDRESS);
    expect(prompt.instructions).toContain('called only "the case management working group"');
    expect(namesWorkingGroup(result.answer)).toBe(false);
    for (const citation of result.citations) expect(namesWorkingGroup(`${citation.title} ${citation.parentTitle ?? ""} ${citation.excerpt}`)).toBe(false);
    expect(result.citations.find(c => c.slug === "web-1")?.sourceUrl).toBe(ADDRESS);
    for (const followUp of result.followUps) expect(namesWorkingGroup(followUp)).toBe(false);
    for (const related of result.related) expect(namesWorkingGroup(related.title)).toBe(false);
    for (const partial of streamed) expect(namesWorkingGroup(partial)).toBe(false);
    expect(result.timings.guard_working_group).toBe(1);
  });

  it("the guard sits at the single place every answer leaves, beside the owner-name filter", () => {
    const code = readFileSync("lib/ask/ask.ts", "utf8");
    const finish = code.slice(code.indexOf("async function finish("));
    expect(finish).toMatch(/withoutOwnerName\(result\.answer\)[\s\S]*neutralResult\(result\)/);
    expect(code).toContain("const onProgress = neutralStream(pageProgress)");
    // Every answer, as it streams and when it is finished, passes the same checks (lib/ask/checked-stream.ts).
    expect(code).toMatch(/watch\("working_group", ownerless, neutralWorkingGroupName\(ownerless\)\)/);
    expect(code).toContain("checkedStream(pageProgress, settled => check(settled.trim(), false).text)");
  });

  it("spoken Ask is told the rule and its library lookups are neutral", () => {
    const code = readFileSync("lib/ask/live-setup.ts", "utf8");
    expect(code).toContain("Never say the formal name or the acronym of the case management working group");
    expect(code).toContain("summary: neutralWorkingGroupName(");
  });
});

describe("the application's own facts", () => {
  const ABOUT = [
    "Is using this application required for my job, and will it count in my performance review?",
    "Does my supervisor see what I read or ask here?",
    "Do I need to sign in to keep my journal notes, and where are they saved?",
    "Will my supervisor see what I read?",
    "Where are my journal notes saved?",
    "Is using this application required?",
    "Does this site track who I am?",
  ];
  const NOT_ABOUT = [
    "DSD is drafting a waiver amendment that lowers service limits for chore and homemaker services. How should we use the DHS Equity Analysis Toolkit on that change?",
    "Is an equity analysis required before a supervisor approves a policy change?",
    "What should we take into account when a waiver change is required?",
    "How do I keep case notes private from a coworker?",
    "Which case management working group does this program work with, and what is the group's official name?",
    "What was the final score of last night's Minnesota Vikings game?",
  ];

  it.each(ABOUT)("is given for: %s", question => expect(asksAboutApplication(question)).toBe(true));
  it.each(NOT_ABOUT)("is not given for: %s", question => expect(asksAboutApplication(question)).toBe(false));

  it("says only what is true, invitingly: voluntary, no sign-in, nothing tracked, journal encrypted in the browser", () => {
    const text = applicationFacts("One DSD People, Access and Culture");
    for (const fact of [/\bvoluntary\b/, /no staff sign-in/, /nothing is reported to supervisors/, /journal is encrypted and kept only in your own browser/, /Practice notes and drafts stay in your browser/,
      /choices you make in practice scenarios are not scored or kept/, /monthly totals for the page and never for a person/, /counted by category, with no names/,
      /sent to an outside AI service/, /does not save the question or the answer/, /stored without names, and the program owner reads them/]) expect(text).toMatch(fact);
    // Tone: an invitation, never a requirement, and nothing claimed beyond what the application does.
    expect(text).not.toMatch(/\bmust\b|\bshall\b|\bmandatory\b|\banonymous\b|never leaves your device|end-to-end/i);
    expect(text).not.toMatch(/\bG(?:ary)\b|digital twin/i);
  });

  it("each fact matches the code it describes", () => {
    expect(readFileSync("lib/private-notebook.ts", "utf8")).toMatch(/kept only in this browser and encrypted at rest/);
    expect(readFileSync("app/api/inside-dsd/ideas/route.ts", "utf8")).toMatch(/insert into inside_dsd_ideas \(idea\) values/);
    expect(readFileSync("app/api/quality/feedback/route.ts", "utf8")).toMatch(/insert into quality_feedback\(unit,context,target,category\)/);
    expect(readFileSync("lib/quality/tallies.ts", "utf8")).toMatch(/journal\|personal-settings/);
    expect(readFileSync("components/branching-simulation.tsx", "utf8")).toMatch(/path taken is kept only on this page/);
    expect(readFileSync("app/about/page.tsx", "utf8")).toContain('id="participation-title"');
  });

  it("is cited as a page of the application that explains taking part", () => {
    expect(askCitationHref({ slug: APPLICATION_SLUG })).toBe(APPLICATION_ADDRESS);
    expect(canonicalHref(APPLICATION_SLUG)).toBe(APPLICATION_ADDRESS);
    expect(APPLICATION_ADDRESS).toBe("/about#participation-title");
    expect(readFileSync("app/r/[slug]/page.tsx", "utf8")).toContain("applicationHref(requestedSlug)");
    expect(applicationPassage({ name: "One DHS People, Access and Culture" }).content).toMatch(/^One DHS People, Access and Culture is voluntary\./);
  });

  it("reaches the writer first, with plain guidance, and without other products from the web", async () => {
    m.write.mockResolvedValue("Using the application is voluntary [1].");
    const result = await ask("Is using this application required for my job, and will it count in my performance review?");
    const prompt = m.write.mock.calls.at(-1)![0] as { input: string; instructions: string };
    expect(prompt.input).toMatch(/About this application[\s\S]*Case managers support informed choice/);
    expect(prompt.instructions).toContain("This question is about this application itself");
    expect(m.web).not.toHaveBeenCalled();
    expect(result.citations[0]).toMatchObject({ slug: APPLICATION_SLUG });
    expect(result.timings.application_facts).toBe(1);
  });

  it("leaves other questions as they were", async () => {
    m.write.mockResolvedValue("Case managers support informed choice [1].");
    await ask("How do case managers support informed choice?");
    const prompt = m.write.mock.calls.at(-1)![0] as { input: string; instructions: string };
    expect(prompt.input).not.toContain("About this application");
    expect(prompt.instructions).not.toContain("This question is about this application itself");
  });
});

describe("waiver changes reach the answer with public comment", () => {
  const Q6 = "DSD is drafting a waiver amendment that lowers service limits for chore and homemaker services. How should we use the DHS Equity Analysis Toolkit on that change?";

  it("keeps pinned guidance among the passages the writer reads, even past the usual count", () => {
    type Item = { slug: string; pinned?: boolean; canonicalSource?: string };
    const ordinary: Item[] = Array.from({ length: 10 }, (_, i) => ({ slug: `p${i}` }));
    const chosen = withPinnedPassages([...ordinary, { slug: "hcbs-equity-questions", pinned: true }], 8, 30);
    expect(chosen).toHaveLength(8);
    expect(chosen.map(p => p.slug)).toContain("hcbs-equity-questions");
    const canonical: Item[] = Array.from({ length: 8 }, (_, i) => ({ slug: `c${i}`, canonicalSource: "toolkit" }));
    expect(withPinnedPassages([...canonical, { slug: "hcbs-equity-questions", pinned: true }], 8, 30).map(p => p.slug)).not.toContain("hcbs-equity-questions");
  });

  it("tells the writer to name the public comment period, citing the HCBS guidance", () => {
    const guidance = waiverChangeGuidance(Q6, hcbsEvidence(Q6));
    expect(guidance).toMatch(/public comment period/);
    expect(guidance).toMatch(/42 CFR 441\.304\(f\)/);
    expect(hcbsEvidence(Q6)[0].content).toMatch(/at least 30 days[\s\S]*42 CFR 441\.304\(f\)[\s\S]*public comment period/);
    expect(waiverChangeGuidance("How do I write a plain-language notice?", hcbsEvidence("How do I write a plain-language notice?"))).toBe("");
    expect(waiverChangeGuidance(Q6, [])).toBe("");
  });

  it("the eval question's answer is written with the HCBS guidance and the public comment instruction", async () => {
    m.retrieve.mockResolvedValue({ passages: [...Array.from({ length: 9 }, (_, i) => ({ ...passage, passageId: 100 + i, slug: `toolkit-${i}`, canonicalSource: "equity-analysis-toolkit" })).slice(0, 6), ...hcbsEvidence(Q6), passage, { ...passage, passageId: 12, slug: "other" }], timings: {} });
    m.web.mockResolvedValue([]);
    m.write.mockResolvedValue("Plan the public comment period early [7].");
    await ask(Q6);
    const prompt = m.write.mock.calls.at(-1)![0] as { input: string; instructions: string };
    expect(prompt.input).toContain("42 CFR 441.304(f)");
    expect(prompt.instructions).toContain("public comment period completed at least 30 days");
  });
});
