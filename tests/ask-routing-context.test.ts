import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { answerInput } from "@/lib/ask/compose";
import { matchDecisionKind, routingContext, routingSignalApplies } from "@/lib/ask/routing-context";

describe("Ask's tentative routing signal", () => {
  it("names the program, the decision and a starting step for a notice in CADI", () => {
    const question = "We are rewriting the CADI notice of action";
    expect(matchDecisionKind(question)).toBe("notices");
    const block = routingContext({ question });
    expect(block).toContain("Community Access for Disability Inclusion (CADI) Waiver");
    expect(block).toContain("Toolkit Step 3");
    expect(block).toContain("/learn/equity-toolkit?track=scan#analysis-3");
    expect(block).toContain("A starting point many teams use");
    expect(block).toMatch(/tentative/);
    expect(block).toContain("suggested connections");
    expect(block).toContain("/work#start-decision");
  });

  it("is never written as an obligation", () => {
    for (const question of ["We are rewriting the CADI notice of action", "Drafting an RFP for homelessness grants", "A budget change item for the elderly waiver", "Support plan meeting under informed choice", "Hiring for a new job description"]) {
      const block = routingContext({ question });
      expect(block, question).not.toBe("");
      expect(block, question).not.toMatch(/\brequired\b|\bmust\b|\bmandatory\b|\bshall\b/i);
    }
  });

  it("is not added for questions that name neither a program nor a decision", () => {
    for (const question of ["How do I practice psychological safety with my team?", "What is cultural humility?", "Tell me about the Hmong community brief"]) {
      expect(routingSignalApplies({ question }), question).toBe(false);
      expect(routingContext({ question }), question).toBe("");
    }
    expect(answerInput("What is cultural humility?", [], [], { routing: routingContext({ question: "What is cultural humility?" }) })).not.toContain("starting point");
  });

  it("keeps Tribal consultation with the offices responsible for it", () => {
    const block = routingContext({ question: "Do we need Tribal consultation before changing the CADI waiver notice?" });
    expect(block).toContain("Office of Indian Affairs");
    expect(block).toContain("does not describe a consultation");
  });

  it("prefers the program of the page the person is on, and the person's job family", () => {
    const block = routingContext({ question: "How should we design a new service definition?", screenPath: "/areas/dsd", family: "policy-program" });
    expect(block).toContain("Toolkit Step 1");
    expect(block).toContain("the full equity analysis");
  });

  it("reaches the answer as context beside the passages, never in place of them", () => {
    const routing = routingContext({ question: "We are rewriting the CADI notice of action" });
    const input = answerInput("We are rewriting the CADI notice of action", [], [], { routing });
    expect(input.indexOf("A starting point many teams use")).toBeLessThan(input.indexOf("Passages:"));
    expect(input).toContain("Treat it as tentative context, not a source");
  });
});
