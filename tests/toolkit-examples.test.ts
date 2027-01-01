import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
vi.mock("server-only",()=>({}));
import { areas, examples, findExample, guideHref, prompts, steps, suggestExample, toolkitGuide, toolkitHome, worksheet } from "@/lib/equity-toolkit/decision-guide";
import { routingContext } from "@/lib/ask/routing-context";
import { policyEvidence } from "@/lib/ask/policy-evidence";
import { GET } from "@/app/learn/equity-toolkit/route";
import { DECISION_KINDS } from "@/lib/equity-toolkit/routing";
import { exactBet } from "@/lib/search/best-bets";

describe("DHS decision examples",()=>{
  it("covers the sixteen policy settings and other opportunities with distinct choices",()=>{
    expect(areas).toHaveLength(17);
    expect(areas.every(a=>a.examples.length===3)).toBe(true);
    expect(new Set(examples.map(e=>e.id)).size).toBe(51);
    expect(new Set(examples.map(e=>e.question)).size).toBe(51);
    expect(new Set(examples.map(e=>e.evidence)).size).toBe(51);
    expect(new Set(examples.flatMap(e=>e.paths.map(p=>p[1]))).size).toBe(102);
    expect(steps).toHaveLength(6);
    for(const kind of DECISION_KINDS) expect(findExample(kind.id)).toBeDefined();
    for (const e of examples){
      expect(prompts(e)).toHaveLength(6);
      expect(prompts(e).every(s=>s.length>30)).toBe(true);
      expect(suggestExample(e.question)?.id).toBe(e.id);
      expect(e.paths).toHaveLength(2);
      expect(e.aid.slug).not.toBe(e.course.slug);
      const report=toolkitGuide("https://example.org",e.id);
      expect(report.title).toBe(e.question);
      expect(report.sections).toHaveLength(8);
      expect(JSON.stringify(report)).toContain(e.review);
    }
  });
  it("gives staff separate case notes for every example and leaves the normal worksheet alone",async()=>{
    for (const e of examples) {
      const html=await (await GET(new Request("https://example.org"+worksheet(e.id)))).text();
      const body=JSON.parse(html.match(/id="kit-example" type="application\/json">([^<]+)<\/script>/)?.[1]??"null");
      expect(body.id).toBe(e.id);expect(body.prompts).toEqual(prompts(e));
      expect(body.href).toBe(guideHref(e.id));
    }
    const invalid=await(await GET(new Request("https://example.org/learn/equity-toolkit?example=__proto__"))).text();
    expect(invalid).not.toContain('id="kit-example"');
    expect(readFileSync("public/equity-toolkit-player/app.js","utf8")).toContain('dhs-toolkit-example-v1-');
  });
  it("keeps policy evidence distinct from simulations and selects a relevant example",()=>{
    for (const unit of ["dsd","dhs"] as const) expect(exactBet("Equity Analysis Toolkit",unit)?.href).toBe(toolkitHome);
    const p=policyEvidence("In which areas does the DHS Equity Analysis Toolkit apply?");
    expect(p?.sourceUrl).toContain("#page=2");expect(p?.content).toMatch(/recovery/i);
    expect(p?.content).not.toContain("Fictional");
    expect(routingContext({question:"Our portal outage interrupted service. What do we consider?"})).toContain(guideHref("outage"));
    expect(routingContext({question:"How do we evaluate a software procurement?"})).toContain(guideHref("vendor-access"));
    expect(routingContext({question:"Where to start on our RFP?"})).toContain(guideHref("contracts-grants"));
    expect(routingContext({question:"What is cultural humility?"})).toBe("");
  });
});
