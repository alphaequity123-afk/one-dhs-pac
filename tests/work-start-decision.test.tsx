import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("@/lib/db", () => ({ databaseConfigured: () => false }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }), usePathname: () => "/work", useSearchParams: () => new URLSearchParams() }));
import WorkPage from "@/app/work/page";
import { render } from "@/lib/essentials/render";
import { GET } from "@/app/learn/equity-toolkit/route";
import { currentUnit } from "@/lib/unit";

const page = async (query: Record<string, string>) => renderToStaticMarkup(await WorkPage({ searchParams: Promise.resolve(query) }));

describe("Start from a decision on Your work", () => {
  it("works without a database or JavaScript: the result comes from the address", async () => {
    const html = await page({ decision: "contracts-grants", family: "finance-contracts", program: "homeless-grants" });
    expect(html).toContain('id="start-decision"');
    expect(html).toMatch(/<form[^>]*action="\/work#start-decision"[^>]*method="get"/);
    expect(html).toMatch(/<label for="start-decision-kind">/);
    expect(html).toMatch(/<label for="start-decision-family">/);
    expect(html).toMatch(/<label for="start-decision-program">/);
    expect(html).toContain("<legend>");
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain("A place to begin");
    expect(html).toContain("Equity scan");
    expect(html).toContain('href="/learn/equity-toolkit?track=scan#analysis-4"');
    expect(html).toContain("Open Step 4 in the Toolkit");
    expect(html).toContain("Decisions people often face in");
    expect(html).toContain("suggested connections");
    expect(html).toContain('href="/work?decision=contracts-grants&amp;family=finance-contracts&amp;program=homeless-grants#start-decision"');
    // The database-backed parts still say they are unavailable.
    expect(html).toContain("temporarily unavailable");
  });

  it("shows the form alone until someone asks, with the family's first decision preselected", async () => {
    const html = await page({ family: "data-research" });
    expect(html).toContain('id="start-decision"');
    expect(html).not.toContain("A place to begin");
    expect(html).toMatch(/<option value="data-evaluation" selected="">/);
  });

  it("falls back to the default decision for an unknown decision or program", async () => {
    const html = await page({ decision: "nonsense", program: "nowhere" });
    expect(html).not.toContain("A place to begin");
    const known = await page({ decision: "service-design", program: "nowhere" });
    expect(known).toContain("Full equity analysis");
    expect(known).toContain("Prepare your team first");
    expect(known).not.toContain("Decisions people often face in");
  });

  it("offers the equity pause, gently, for work with one person", async () => {
    const html = await page({ decision: "individual-planning", family: "supervisors" });
    expect(html).toContain("Equity pause");
    for (const q of ["Who will this affect?", "What do I know about them?", "What do I not know?", "Who can I ask?", "What could go wrong?"]) expect(html).toContain(q);
    expect(html).toContain('href="/learn/equity-toolkit/curriculum/02"');
    expect(html).not.toMatch(/\bmust\b|\brequired\b/i);
  });

  it("is on the One DSD compact page too, as a plain form that opens Your work", () => {
    const work = render("work");
    expect(work).toContain('id="start-decision"');
    expect(work).toContain('<form method="get" action="/work#start-decision">');
    expect(work).toContain('name="decision"');
    expect(render("work", { portable: true })).toMatch(/action="https:\/\/[a-z.]+peopleaccessculture.com\/work#start-decision"/);
    for (const view of ["home", "learn", "practice"] as const) expect(render(view)).not.toContain('id="start-decision"');
  });
});

describe("the Toolkit player's starting-point link and track", () => {
  it("adds Find your starting point beside Ask", async () => {
    const html = await (await GET(new Request("https://example.test/learn/equity-toolkit"))).text();
    expect(html).toContain('<a href="/ask">Ask</a><a href="/work#start-decision">Find your starting point</a></nav>');
    expect(html).not.toContain('s.mode=');
  });

  it("opens the analysis tool in the asked track, and ignores anything else", async () => {
    const scan = await (await GET(new Request("https://example.test/learn/equity-toolkit?track=scan"))).text();
    expect(scan).toContain('s.mode="scan"');
    // One DHS is served its release copy of the player (app/learn/equity-toolkit/route.ts).
    const player = currentUnit().id === "dhs" ? "/equity-toolkit-player-dhs/app.js" : "/equity-toolkit-player/app.js";
    expect(scan.indexOf(`<script src="${player}"></script>`)).toBeGreaterThan(scan.indexOf('s.mode="scan"'));
    const odd = await (await GET(new Request('https://example.test/learn/equity-toolkit?track=%22%3E%3Cscript%3E'))).text();
    expect(odd).not.toContain("s.mode=");
  });
});
