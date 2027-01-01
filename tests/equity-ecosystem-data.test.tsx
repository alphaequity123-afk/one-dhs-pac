import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import ecosystem from "@/data/equity-toolkit/ecosystem.json";
import goalModel from "@/data/equity-toolkit/equity-goals.json";
import { EQUITY_CHAIN, ECOSYSTEM_GOALS, adsaGoalConnectionLines } from "@/lib/equity-toolkit/ecosystem";
import { EquityChain, WhereGoalsSit } from "@/components/equity-toolkit/ecosystem-chain";

vi.mock("server-only", () => ({}));

/** AGENTS.md, "The equity chain": the owner's order, from the agency down to the division. */
const ORDER = ["DHS Equity Policy", "DHS Equity Analysis Toolkit", "National CLAS Standards", "DHS equity ecosystem goals", "Aging and Disability Services Administration six implementation goals", "Disability Services Division"];

describe("the equity chain and the DHS equity ecosystem layer", () => {
  it("keeps the six positions in the owner's order", () => {
    expect(EQUITY_CHAIN.map(item => item.position)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(EQUITY_CHAIN.map(item => item.title)).toEqual(ORDER);
    const html = renderToStaticMarkup(<EquityChain />);
    const at = ORDER.map(title => html.indexOf(title));
    expect(at.every(i => i >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });

  it("links chain items only to pages both front doors serve", () => {
    const allowed = ["/r/department-of-human-services-equity-policy-policy-summary", "/learn/equity-toolkit", "/r/dc-i60-the-national-clas-standards", "/learn/equity-toolkit/goals#dhs-equity-ecosystem", "/learn/equity-toolkit/goals"];
    for (const item of EQUITY_CHAIN) if (item.href) expect(allowed).toContain(item.href);
    expect(JSON.stringify(EQUITY_CHAIN)).not.toMatch(/https?:/);
  });

  it("has four ecosystem goals, each with outcomes, metrics and where they come from", () => {
    expect(ECOSYSTEM_GOALS).toHaveLength(4);
    for (const goal of ECOSYSTEM_GOALS) {
      expect(goal.desiredOutcomes.length).toBeGreaterThan(0);
      expect(goal.keyMetrics.length).toBeGreaterThan(0);
      expect(goal.source.outcomes.location).toBeTruthy();
    }
  });

  it("points every ADSA link at a real goal, gives every link a basis and every inferred link evidence", () => {
    const ids = new Set(goalModel.goals.map(g => g.id));
    for (const goal of ecosystem.goals) {
      for (const link of goal.adsaGoals) {
        expect(ids.has(link.goal), link.goal).toBe(true);
        expect(["stated", "inferred"]).toContain(link.basis);
        if (link.basis === "inferred") expect(link.evidence.length).toBeGreaterThan(10);
      }
      for (const link of goal.dsd) {
        expect(["stated", "inferred"]).toContain(link.basis);
        if (link.basis === "inferred") expect(link.evidence.length).toBeGreaterThan(10);
      }
    }
  });

  it("labels every inferred ecosystem-to-ADSA link as the application's suggested connection", () => {
    const lines = adsaGoalConnectionLines();
    for (const goal of goalModel.goals) {
      const linked = ecosystem.goals.some(e => e.adsaGoals.some(a => a.goal === goal.id && a.basis === "inferred"));
      if (linked) expect(lines[goal.id]).toMatch(/\(suggested connection\)\.$/);
    }
    const html = renderToStaticMarkup(<WhereGoalsSit dsd />);
    expect(html.match(/suggested connection: the outcome map itself does not mention ADSA/g)).toHaveLength(4);
    expect(html).toContain("How the Disability Services Division carries it");
    expect(renderToStaticMarkup(<WhereGoalsSit dsd={false} />)).not.toContain("How the Disability Services Division carries it");
  });

  it("keeps ruled-out words and personal names out of the mapping data", () => {
    for (const file of ["data/equity-toolkit/ecosystem.json", "data/equity-toolkit/routing.json", "data/workforce/programs-services.json", "data/equity-toolkit/routing-titles.json"]) {
      const text = readFileSync(file, "utf8");
      expect(text, file).not.toMatch(/\bpilot\b|digital twin|checked on/i);
      expect(text, file).not.toMatch(new RegExp(["Ga", "ry"].join("") + "\\s+" + ["Ba", "nks"].join(""), "i"));
    }
  });
});

describe("Where this program sits, on the program introduction", () => {
  it("shows the chain outside the narrated segments and leaves the narrated data untouched", async () => {
    vi.resetModules();
    vi.stubEnv("PAC_UNIT", "dsd");
    const { default: Page } = await import("@/app/program-introduction/page");
    const html = renderToStaticMarkup(<Page />);
    const chain = html.indexOf("How policy, tools and goals fit together");
    expect(html).toContain("Welcome to One DSD");
    expect(chain).toBeGreaterThan(html.indexOf("Welcome to One DSD"));
    expect(chain).toBeLessThan(html.indexOf("introduction-segment") === -1 ? Infinity : html.indexOf("introduction-segment"));
    expect(html).toContain("DHS Equity Policy");
    const data = readFileSync("data/program-introduction.json", "utf8");
    expect(data).not.toContain("Where this program sits");
    vi.unstubAllEnvs();
  });
});
