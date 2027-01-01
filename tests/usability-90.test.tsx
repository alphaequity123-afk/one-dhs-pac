import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("server-only", () => ({}));
const services = vi.hoisted(() => ({ retrieve: vi.fn() }));
vi.mock("@/lib/ask/retrieve", () => ({ retrieve: services.retrieve }));

const read = (path: string) => readFileSync(path, "utf8");

/** Usability re-measure, 2026-12-21: the fixes for issues 1, 5, 6, 7, 9 and 10 and the phone tap targets. */
describe("the header Search's quick list", () => {
  // The same matching as public/essentials/app.js: every typed word appears in the row's text or its match words.
  const matches = (row: string, query: string) => {
    const text = (row.replace(/<[^>]+>/g, " ") + " " + (row.match(/data-key="([^"]*)"/)?.[1] ?? "")).toLowerCase();
    return query.toLowerCase().split(/\s+/).every(word => text.includes(word));
  };
  it("finds the HCBS pages, Minnesota Communities and the style finder for the words people typed", async () => {
    const { render } = await import("@/lib/essentials/render");
    const html = render("home" as never, { available: true, owner: false, updates: [], communities: [], pathways: [] } as never);
    const start = html.indexOf('id="results"');
    const rows = html.slice(start, html.indexOf("</ul>", start)).split("</li>");
    const first = (query: string) => rows.find(row => matches(row, query))?.match(/href="([^"]*)"/)?.[1];
    expect(first("HCBS")).toBe("/hcbs");
    expect(first("home and community-based services")).toBe("/hcbs");
    expect(first("waiver")).toBe("/hcbs");
    expect(first("Waiver Reimagine")).toBe("/hcbs/waiver-reimagine");
    expect(first("CADI")).toBe("/hcbs");
    expect(first("community briefs")).toBe("/minnesota-communities#directory");
    expect(first("leadership styles")).toBe("/learn/leadership?full=1#find-a-style");
    expect(first("Culture Calendar")).toBe("/calendar");
  });
});

describe("/api/search", () => {
  beforeEach(() => { services.retrieve.mockReset(); vi.resetModules(); vi.doMock("@/lib/db", () => ({ databaseConfigured: () => true })); });
  it("lists the site's own pages for a program acronym beside the ranked library results", async () => {
    services.retrieve.mockResolvedValue({ passages: [{ resourceId: "r1", slug: "community-access-for-disability-inclusion-waiver-policy-summary", title: "CADI waiver policy summary", parentTitle: null, content: "Community Access for Disability Inclusion" }] });
    const { GET } = await import("../app/api/search/route");
    const body = await (await GET(new Request("http://test.local/api/search?q=CADI"))).json();
    expect(body.results[0].id).toBe("community-access-for-disability-inclusion-waiver-policy-summary");
    expect(body.pages.map((page: { href: string }) => page.href)).toEqual(["/hcbs", "/hcbs/waiver-reimagine", "/hcbs/equity-questions"]);
    const other = await (await GET(new Request("http://test.local/api/search?q=meetings"))).json();
    expect(other.pages).toEqual([]);
  });
});

describe("community briefs", () => {
  it("name the conversation guide as the questions to bring to work, and only where a brief has one", async () => {
    const { BriefPractice } = await import("@/components/brief-practice");
    const html = renderToStaticMarkup(createElement(BriefPractice, { slug: "community-somali", title: "Somali Minnesotans" }));
    expect(html).toContain('<h2 id="brief-questions-title">Questions to bring to your work</h2>');
    expect(html.indexOf("Questions to bring to your work")).toBeLessThan(html.indexOf("Meet "));
    // Owner, 2026-12-21: the heading only, no lead-in paragraph.
    expect(html).not.toContain("find a question worth asking");
    expect(html).not.toMatch(/\b(must|required|mandatory)\b/i);
    expect(renderToStaticMarkup(createElement(BriefPractice, { slug: "unlisted", title: "Other" }))).toBe("");
  });
});

describe("the landing cards", () => {
  it("never show two cards with the same name in the same week", async () => {
    const { picksThisWeek, sections } = await import("@/lib/essentials/featured");
    const plain = (title: string) => title.toLowerCase().replace(/^the\s+/, "").trim();
    for (const unit of ["dsd", "dhs"] as const) {
      const weeks = sections(unit).reduce((n, s) => n * s.picks.length, 1);
      for (let w = 0; w < Math.min(weeks, 60); w++) {
        const titles = picksThisWeek(unit, new Date(Date.UTC(2026, 11, 21 + 7 * w, 15))).map(s => plain(s.pick.title));
        expect(new Set(titles).size, `${unit} week ${w}: ${titles.join(", ")}`).toBe(titles.length);
      }
    }
    // Both Equity Analysis Toolkit picks stay on One DHS, each under its own name.
    const titles = sections("dhs").flatMap(s => s.picks.map(p => p.title));
    expect(titles).toContain("Equity Analysis Toolkit");
    expect(titles).toContain("Equity Analysis Toolkit: the e-learning course");
  });
});

describe("Ask reads an answer aloud only through a voice that can be reached", () => {
  afterEach(() => { vi.unstubAllGlobals(); for (const name of ["LIVE_VOICE_KEY", "LIVE_VOICE_SECRET", "JOHN_VOICE_URL", "KELLY_VOICE_URL"]) delete process.env[name]; });
  const ask = async (voice: string, health: (url: string) => Response | Promise<Response>) => {
    vi.resetModules();
    process.env.LIVE_VOICE_KEY = "k"; process.env.LIVE_VOICE_SECRET = "s";
    process.env.JOHN_VOICE_URL = "https://john.example/speech"; process.env.KELLY_VOICE_URL = "https://kelly.example/speech";
    const calls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (input: string | URL) => { calls.push(String(input)); return health(String(input)); }));
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { GET } = await import("@/app/api/ask/speak/route");
    const reply = await GET(new Request(`https://site.example/api/ask/speak?voice=${voice}`, { headers: { "sec-fetch-site": "same-origin", host: "site.example" } }) as never);
    return { status: reply.status, body: await reply.json(), calls };
  };

  it("reports whether John's service answers, without reading any text", async () => {
    expect(await ask("john", () => Response.json({ voice: "john" }))).toEqual({ status: 200, body: { voice: "john", available: true }, calls: ["https://john.example/health"] });
    expect((await ask("john", () => new Response("down", { status: 502 }))).body).toEqual({ voice: "john", available: false });
    expect((await ask("john", () => { throw new Error("unreachable"); })).body.available).toBe(false);
    // A service that names another voice is not John's voice.
    expect((await ask("john", () => Response.json({ voice: "kelly" }))).body.available).toBe(false);
    expect((await ask("someone", () => Response.json({}))).status).toBe(400);
  });

  it("asks before reading, and never sends a reading to a service that cannot be reached", async () => {
    vi.resetModules();
    const { voiceReachable } = await import("@/components/ask-speech");
    const down = vi.fn(async () => Response.json({ voice: "john", available: false }));
    expect(await voiceReachable("john", down as never)).toBe(false);
    expect(await voiceReachable("john", down as never)).toBe(false);
    expect(down).toHaveBeenCalledTimes(1);
    const broken = vi.fn(async () => { throw new Error("offline"); });
    expect(await voiceReachable("kelly", broken as never)).toBe(true);
    const speaker = read("components/ask-speech.ts");
    expect(speaker).toContain('await voiceReachable(this.voice) ? await fetch("/api/ask/speak", request) : new Response(null, { status: 503 })');
    // A failed Kelly reading must leave the text available and send nothing to an alternate reader.
    expect(speaker).not.toContain("/api/ask/read-aloud");
    vi.resetModules();
    const { KellySpeaker } = await import("@/components/ask-speech");
    vi.stubGlobal("AudioContext", class {});
    const requests: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      requests.push(url);
      return url.includes("?") ? Response.json({voice:"kelly",available:true}) : new Response(null,{status:503});
    }));
    const failed = vi.fn();
    const voice = new KellySpeaker(vi.fn(), failed, "ask");
    await voice.speak("A sample answer.");
    expect(failed).toHaveBeenCalledTimes(1);
    expect(requests).toEqual(["/api/ask/speak?voice=kelly", "/api/ask/speak"]);
  });
});

describe("phone tap targets and keyboard focus", () => {
  it("give standalone links and checkboxes a 24-pixel hit area on a narrow screen, without changing the type", () => {
    const hubs = read("public/essentials/style.css");
    const phone = hubs.slice(hubs.lastIndexOf("@media (max-width: 39rem)")).split(/\n}/)[0];
    for (const selector of [".intro-link a", ".tile h3 a", ".goal-rows a", ".goals-more a", ".footer-row > a", "footer li a", "footer summary"]) expect(phone).toContain(selector);
    expect(phone).toContain("min-height: 1.5rem");
    for (const block of phone.split("}")) if (block.includes("min-height: 1.5rem")) expect(block).not.toMatch(/font-size/);
    const app = read("app/finish.css");
    const rule = app.slice(app.lastIndexOf("@media (max-width: 48rem)"));
    for (const selector of [".pac-footer li > a", 'nav[aria-label="Breadcrumb"]', ".resource-ask a", 'input[type="checkbox"]']) expect(rule).toContain(selector);
    expect(rule).toContain("min-height: 24px");
    for (const block of rule.split("}")) if (block.includes("min-height: 24px")) expect(block).not.toMatch(/font-size/);
    expect(read("app/r/[slug]/page.tsx")).toContain('<p className="resource-ask">');
  });

  it("shows a focus ring on course search fields and selects", () => {
    const theme = read("app/recovered-theme.css");
    const base = 'html body main :is(input:not([type="radio"]):not([type="checkbox"]):not([type="range"]):not([type="file"]), select, textarea):not(.rise *)';
    expect(theme).toContain(base + " {");
    // The focus rule names the same fields, so it is not outweighed by the rule above, and it keeps the outline.
    const focus = theme.slice(theme.indexOf(base + ":focus-visible {"));
    expect(focus.length).toBeLessThan(theme.length);
    expect(focus.slice(0, focus.indexOf("}"))).not.toContain("outline: none");
    expect(theme).toMatch(/html :is\(input, textarea, select\):focus-visible \{ outline: 3px solid/);
  });
});
