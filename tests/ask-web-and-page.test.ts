import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({ configured: vi.fn(), retrieve: vi.fn(), write: vi.fn(), web: vi.fn(), events: [] as string[] }));
vi.mock("@/lib/ask/openai", () => ({ MODELS: { answer: () => "test", rerank: () => "test" }, aiConfigured: m.configured, respond: vi.fn(), respondStream: m.write }));
vi.mock("@/lib/ask/retrieve", () => ({ retrieve: m.retrieve, graphContext: vi.fn(async () => []), relatedFor: vi.fn(async () => []) }));
vi.mock("@/lib/ask/web-search", async original => ({ ...(await original<typeof import("@/lib/ask/web-search")>()), searchWeb: m.web }));
import { ask, PAGE_TEXT_LIMIT, webPassages } from "@/lib/ask/ask";
import { cleanSourceUrl, findingsFrom, isOfficialSource } from "@/lib/ask/web-search";
import { askCitationHref, isWebCitation } from "@/lib/ask/citation-href";

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const passage = { passageId: 11, resourceId: 7, slug: "inclusive-meetings", title: "Inclusive meetings", parentTitle: null, heading: "", content: "Send materials at least three working days ahead.", sourceUrl: null };

beforeEach(() => {
  m.events.length = 0;
  m.configured.mockReturnValue(true);
  m.retrieve.mockImplementation(async () => { m.events.push("library start"); await wait(60); m.events.push("library end"); return { passages: [passage], timings: {} }; });
  m.web.mockImplementation(async () => { m.events.push("web start"); await wait(60); m.events.push("web end"); return [{ title: "Minimum wage in Minnesota", url: "https://www.dli.mn.gov/minwage", text: "The state minimum wage is $11.41 an hour from January 1, 2026, for all employers." }]; });
  m.write.mockResolvedValue("Send materials three working days ahead [1]. The 2026 state minimum wage is $11.41 an hour [2].");
});

describe("Ask searches the library and the web at the same time", () => {
  it("starts both searches before either finishes, and gives the writer both sets of passages", async () => {
    const result = await ask("What should I send ahead, and what is the minimum wage?");
    expect(m.events.slice(0, 2).sort()).toEqual(["library start", "web start"]);
    const prompt = m.write.mock.calls.at(-1)?.[0];
    expect(prompt.input).toContain("Send materials at least three working days ahead.");
    expect(prompt.input).toContain("Web: Minimum wage in Minnesota");
    expect(prompt.instructions).toContain('Passages whose title starts with "Web:"');
    expect(result.citations.map(c => c.slug)).toEqual(["inclusive-meetings", "web-1"]);
    expect(result.citations[1].sourceUrl).toBe("https://www.dli.mn.gov/minwage");
    expect(result.timings.web_sources).toBe(1);
  });
  it("answers from the web alone when the library has nothing", async () => {
    m.retrieve.mockResolvedValue({ passages: [], timings: {} });
    m.write.mockResolvedValue("The 2026 state minimum wage is $11.41 an hour [1].");
    const result = await ask("What is the Minnesota minimum wage in 2026?");
    expect(result.citations.map(c => c.slug)).toEqual(["web-1"]);
  });
  it("still answers from the library when the web search finds nothing", async () => {
    m.web.mockResolvedValue([]);
    m.write.mockResolvedValue("Send materials three working days ahead [1].");
    const result = await ask("What should I send ahead?");
    expect(result.citations.map(c => c.slug)).toEqual(["inclusive-meetings"]);
    expect(m.write.mock.calls.at(-1)?.[0].instructions).not.toContain('"Web:"');
  });
  it("does not search the web for a question about an attached document", async () => {
    await ask("What does my document say?", [], undefined, { attachment: { title: "notes.txt", text: "Renew by June." } });
    expect(m.web).not.toHaveBeenCalled();
  });
});

describe("Ask reads the page the person is on", () => {
  it("sends a long page's whole text with the question", async () => {
    const text = "African American Minnesotans have deep roots in Rondo. ".repeat(300).slice(0, PAGE_TEXT_LIMIT);
    await ask("What does this page say about Rondo?", [], undefined, { screen: { path: "/minnesota-communities/african-american", title: "African American community", text } });
    const prompt = m.write.mock.calls.at(-1)?.[0];
    expect(prompt.input).toContain("What the person is looking at");
    expect(prompt.input).toContain(text.slice(-200).trim());
    expect(m.web.mock.calls.at(-1)?.[0]).toContain('reading a page titled "African American community"');
  });
});

describe("web findings", () => {
  it("keeps one finding per source with the sentences it supports, and ignores NONE", () => {
    const text = "The minimum wage is $11.41. The training wage is $9.31. Cities may set more.";
    const found = findingsFrom(text, [
      { url: "https://www.dli.mn.gov/minwage", title: "DLI", start: 0, end: 25 },
      { url: "https://www.dli.mn.gov/minwage", title: "DLI", start: 29, end: 52 },
      { url: "javascript:alert(1)", title: "bad", start: 0, end: 5 },
    ]);
    expect(found).toEqual([{ url: "https://www.dli.mn.gov/minwage", title: "DLI", text: "The minimum wage is $11.41. The training wage is $9.31." }]);
    expect(findingsFrom("NONE", [])).toEqual([]);
  });
  it("links a web citation to its page and keeps library links inside the site", () => {
    expect(isWebCitation({ slug: "web-1", sourceUrl: "https://www.dli.mn.gov/minwage" })).toBe(true);
    expect(askCitationHref({ slug: "web-1", sourceUrl: "https://www.dli.mn.gov/minwage" })).toBe("https://www.dli.mn.gov/minwage");
    expect(askCitationHref({ slug: "web-1", sourceUrl: "javascript:alert(1)" })).toBe("/r/web-1");
    expect(askCitationHref({ slug: "inclusive-meetings", sourceUrl: null })).toBe("/r/inclusive-meetings");
  });
  it("web findings drop tracking tags and inline markdown links", () => {
    expect(cleanSourceUrl("https://mn.gov/governor/newsroom/press-releases/?id=1055-716738&utm_source=openai")).toBe("https://mn.gov/governor/newsroom/press-releases/?id=1055-716738");
    const text = "Eligible workers can take up to 12 weeks of medical leave ([mn.gov](https://mn.gov/x?utm_source=openai)). Benefits began January 1, 2026.";
    const found = findingsFrom(text, [{ url: "https://mn.gov/x?utm_source=openai", title: "Paid Leave", start: 0, end: 60 }]);
    expect(found[0].url).toBe("https://mn.gov/x");
    expect(found[0].text).toBe("Eligible workers can take up to 12 weeks of medical leave.");
  });
  it("puts government sources first and names a web source once", () => {
    expect(isOfficialSource("https://aspe.hhs.gov/topics/poverty")).toBe(true);
    expect(isOfficialSource("https://www.dli.mn.gov/minwage")).toBe(true);
    expect(isOfficialSource("https://bestamerica.org/x")).toBe(false);
    const text = "The 2026 guideline for one person is $15,960. It applies to the 48 contiguous states.";
    const found = findingsFrom(text, [
      { url: "https://bestamerica.org/x", title: "bestamerica.org", start: 0, end: 40 },
      { url: "https://aspe.hhs.gov/topics/poverty", title: "Poverty Guidelines", start: 0, end: 40 },
    ]);
    expect(found.map(f => f.url)).toEqual(["https://aspe.hhs.gov/topics/poverty", "https://bestamerica.org/x"]);
    const [named, plain] = webPassages(found, 1);
    expect(named.parentTitle).toBe("aspe.hhs.gov");
    expect(plain.parentTitle).toBeNull();
  });
});
