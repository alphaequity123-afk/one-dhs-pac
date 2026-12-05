import { describe, expect, it } from "vitest";
import { evidenceBlock, scenarioLabel, type EvidencePassage } from "@/lib/ask/compose";
import { answerFailedNotice } from "@/lib/ask/answer-failed";
import { chooseVoice } from "@/lib/ask/voices";
import { REASONING_GUIDANCE } from "@/lib/ask/reasoning-guidance";

const passage = (over: Partial<EvidencePassage>): EvidencePassage => ({ n: 1, passageId: 1, slug: "r1", title: "Resource", parentTitle: null, heading: "", content: "Text.", sourceUrl: null, ...over });

describe("training scenarios are labelled as examples", () => {
  it.each([
    ["Practice scenario: a late report", null, ""],
    ["Resource", "Case study collection", ""],
    ["Resource", null, "Role-play: the hard conversation"],
    ["Vignette three", null, ""],
    ["Resource", null, "Practice exercise 2"],
  ])("labels %s / %s / %s", (title, parentTitle, heading) => {
    expect(scenarioLabel({ title, parentTitle, heading })).toMatch(/^\nTraining scenario: .*not the person's situation/);
  });
  it("leaves ordinary passages unlabelled", () => {
    expect(scenarioLabel({ title: "Reasonable accommodation policy", parentTitle: null, heading: "Who to ask" })).toBe("");
  });
  it("puts the label in the evidence the model reads", () => {
    expect(evidenceBlock([passage({ title: "Case example: scheduling" })])).toContain("Training scenario:");
    expect(REASONING_GUIDANCE).toContain("never present a scenario's people, events, dates or details as facts about the person's own situation");
  });
});

describe("a failed answer says so", () => {
  it("starts with a bold notice that the passages are quoted", () => {
    const notice = answerFailedNotice(new Error("timeout"));
    expect(notice).toMatch(/^\*\*Ask could not finish writing an answer this time\. Below are the most relevant library passages, quoted directly/);
    expect(notice.endsWith("**\n\n")).toBe(true);
  });
  it("explains when the question was too long", () => {
    expect(answerFailedNotice(new Error("This model's maximum context length is 8192 tokens"))).toContain("because the question and its sources were too long.");
  });
});

describe("voice choice never substitutes silently", () => {
  it("accepts the approved voices and defaults to Kelly", () => {
    expect(chooseVoice(undefined)).toEqual({ ok: true, voice: "kelly" });
    expect(chooseVoice("John")).toEqual({ ok: true, voice: "john" });
    expect(chooseVoice("geffen")).toEqual({ ok: true, voice: "geffen" });
  });
  it("refuses any other voice with a clear message", () => {
    const choice = chooseVoice("alloy");
    expect(choice.ok).toBe(false);
    if (!choice.ok) expect(choice.error).toBe('The voice "alloy" is not available. Choose Kelly, John or Geffen.');
  });
  it("refuses an approved voice a route cannot read", () => {
    const choice = chooseVoice("john", ["kelly"]);
    expect(choice.ok).toBe(false);
    if (!choice.ok) expect(choice.error).toBe("John's voice is not available here. Choose Kelly.");
  });
});
