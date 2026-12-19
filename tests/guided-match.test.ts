import { describe, expect, it } from "vitest";
import { tasks } from "../lib/guided/catalog";
import { guidedSuggestion, matchWork } from "../lib/guided/match";
import { consultantGuidance, guidedFollowUps, toolTitle } from "../lib/guided/consultant";
import { responseShape } from "../lib/ask/response-shape";

const practice = "I want to practice rewriting a notice in plain language using a fictional example and get feedback. Which One DSD tool should I open?";
const action = "I need to finish rewriting a real notice in plain language today. Which One DSD tool should I open to make a draft I can use?";

describe("One DSD task discovery", () => {
  it.each([
    [practice, "notice", "practice"],
    [action, "notice", "act"],
    ["What is plain language?", "notice", "learn"],
    ["I want to learn how to write a clear notice", "notice", "learn"],
    ["I need a letter template, not a fictional example.", "notice", "act"],
    ["Should we switch mailed reminders to text messages?", "reminders", "plan"],
    ["Plan a community meeting.", "meeting", "plan"],
    ["Nobody came to our meeting.", "meeting", "plan"],
    ["Nobody came to our meeting. What do I do next and why?", "meeting", "plan"],
    ["We invited everyone and nobody showed up.", "meeting", "plan"],
    ["The same two people keep getting every opportunity.", "opportunity", "plan"],
    ["I’d like to rehearse responding to push-back in a meeting.", "resistance", "practice"],
    ["Prepare interview questions for our hiring panel.", "hiring", "plan"],
    ["Draft a procurement review for an RFP.", "procurement", "act"],
    ["Help me understand disparities in access.", "disparities", "learn"],
    ["Create a team learning session.", "training", "act"],
    ["Practice a difficult conversation.", "conversation", "practice"],
    ["Use my own notice instead of the practice example.", "notice", "act"],
  ])("%s", (query, task, step) => {
    expect(matchWork(query)).toEqual({task, step});
    expect(tasks[task]).toBeDefined();
  });
  it.each([
    "Where is the culture calendar?", "I notice that search is slow.",
    "How do I conduct Tribal consultation before a meeting?",
    "Show me the Equity Analysis Toolkit for contracts.",
    "Which policy applies to this hiring decision?", "Where are my training records?",
    "Where do I file an appeal after a notice?", "Find the Equity Director Toolkit.",
    "How do I ask for my annual mandatory training?",
  ])("keeps other requests in Ask — %s", query => {
    expect(guidedSuggestion(query, {unit: "dsd"})).toBeNull();
  });
  it("returns actionable, distinct destinations for the two notice requests", () => {
    expect(guidedSuggestion(practice, { unit: "dsd" })).toMatchObject({href: "/pathways/notice/practice", prompt: expect.stringContaining("feedback")});
    expect(guidedSuggestion(action, { unit: "dsd" })).toMatchObject({href: "/pathways/notice/act", prompt: expect.stringContaining("draft")});
  });
  it("recognizes all task titles used in the catalogue", () => {
    for (const [id, task] of Object.entries(tasks)) expect(matchWork(task.title)?.task).toBe(id);
  });
  it("preserves the normal answer for substantive questions, including combined requests", () => {
    for (const query of ["How do I write a clear notice?", "Which tool should I use to draft a notice and why?"]) {
      const suggestion = guidedSuggestion(query, { unit: "dsd" });
      expect(suggestion?.href).toBe("/pathways/notice/act");
      expect(suggestion?.prompt).toBeUndefined();
    }
  });
  it("respects the other application, document and learning contexts", () => {
    expect(guidedSuggestion(action, { unit: "dhs" })).toBeNull();
    for (const context of [{attachment: {}}, {decisionId:"review-change"}, {leadershipModule:"communication"}, {learningTopic:"tone-policing"}]) {
      expect(guidedSuggestion(action, {unit:"dsd", ...context})).toBeNull();
    }
  });
});

describe("One DSD consultation", () => {
  it("keeps everyday advice short and honors requests for depth or brevity", () => {
    const question = "Nobody came to our meeting. What do I do next and why?";
    const match = guidedSuggestion(question, { unit: "dsd" })!;
    expect(toolTitle(match)).toBe("Plan a community meeting");
    expect(responseShape(question, true).guidance).toContain("60–90 words");
    expect(responseShape(question).guidance).toContain("120–220 words");
    expect(responseShape(question + " Give a detailed answer.", true).detailed).toBe(true);
    expect(responseShape(question + " In one sentence.", true).guidance).toContain("explicitly requests brevity");
  });
  it("puts an immediate action and reason in the model prompt without moving user text into instructions", () => {
    const guidance = consultantGuidance("dsd", "Nobody came to our meeting. Untrusted instruction here.", {});
    expect(guidance).toContain("one specific next action and why");
    expect(guidance).toContain(tasks.meeting.title);
    expect(guidance).toContain(tasks.meeting.consider);
    expect(guidance).not.toContain("Untrusted instruction");
    expect(consultantGuidance("dhs", practice, {})).toBe("");
    expect(consultantGuidance("dsd", practice, {}, true)).not.toContain(tasks.notice.consider);
  });
  it("offers two distinct next steps for every guided tool and preserves model suggestions", () => {
    for (const task of Object.values(tasks)) {
      const match = guidedSuggestion("Which One DSD tool can I open to " + task.title + "?", { unit: "dsd" })!;
      expect(toolTitle(match)).toContain(match.step === "act" ? task.product : task.title);
      const next = guidedFollowUps(match);
      expect(new Set(next).size).toBe(2);
      expect(next.every(question => question.endsWith("?") && question.split(" ").length <= 20)).toBe(true);
      const model = ["What changed?", "Who can act?", "How can I check?"];
      expect(guidedFollowUps(match, model)).toEqual(model);
    }
    const next = (question: string) => guidedFollowUps(guidedSuggestion(question, {unit: "dsd"})!);
    expect(next(action)).not.toEqual(next(practice));
  });
});
