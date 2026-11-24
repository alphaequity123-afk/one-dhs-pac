import { describe, expect, it } from "vitest";
import { appliedLearningQuestion, readAskReviewDraft, askFeedbackKey, readAskFeedback } from "@/lib/learning/applied-learning";
import { resourceAskHref } from "@/lib/learning/ask-links";
describe("applied learning handoff", () => {
  it("builds a useful review from the person's own task and proposed action", () => {
    const question = appliedLearningQuestion("Inclusive meetings", { task: "Plan a scheduling discussion", perspectives: "Ask about language and access", action: "Offer more than one way to participate" });
    expect(question).toContain("Inclusive meetings");
    expect(question).toContain("Plan a scheduling discussion");
    expect(question).toContain("Ask about language and access");
    expect(question).toContain("Offer more than one way to participate");
    expect(question).toMatch(/distinguish.*guidance.*suggestions.*requirements/i);
    expect(question!.length).toBeLessThan(2000);
  });
  it("requires a task and a proposed next step", () => {
    expect(appliedLearningQuestion("Resource", { task: "", perspectives: "", action: "Try it" })).toBeNull();
    expect(appliedLearningQuestion("Resource", { task: "Plan", perspectives: "", action: " " })).toBeNull();
  });
  it("does not put staff notes or suggested questions in the address", () => {
    const url = new URL(resourceAskHref({ slug: "inclusive-meetings", title: "Inclusive meetings" }), "https://example.test");
    expect([...url.searchParams.keys()]).toEqual(["resource"]);
    expect(url.href).not.toContain("Plan");
  });
});

describe("practice review draft", () => {
  it("keeps the question and working notes together for the person to review", () => {
    const draft = { kind: "practice-review-v1", question: "Help me review this plan.", attachment: { title: "Evaluation plan", text: "My working notes", note: "Review before submitting." } };
    expect(readAskReviewDraft(JSON.stringify(draft))).toEqual({ question: draft.question, attachment: draft.attachment });
  });
  it("rejects malformed and oversized drafts instead of silently truncating", () => {
    expect(readAskReviewDraft("{bad")).toBeNull();
    expect(readAskReviewDraft(JSON.stringify({ kind: "practice-review-v1", question: "Review", attachment: { title: "Plan", text: "x".repeat(50001), note: "" } }))).toBeNull();
  });
});

describe("feedback returned to work", () => {
  it("preserves the answer and safe source links without storing it in the address", () => {
    const feedback = { text: "Consider who is missing from the discussion.", sources: [{ n: 1, title: "Inclusive meetings", slug: "inclusive-meetings" }] };
    expect(readAskFeedback(JSON.stringify(feedback))).toEqual(feedback);
    expect(askFeedbackKey("practice", "measurement")).not.toContain(feedback.text);
  });
  it("preserves a reviewed PDF page and rejects an invalid saved page", () => {
    const source = { n: 1, title: "DHS Equity Policy", slug: "department-of-human-services-equity-policy-policy-summary", policyPage: 3 };
    expect(readAskFeedback(JSON.stringify({ text: "Review the procedure", sources: [source] }))?.sources[0].policyPage).toBe(3);
    expect(readAskFeedback(JSON.stringify({ text: "Review", sources: [{ ...source, policyPage: 99 }] }))).toBeNull();
  });
  it("rejects unsafe links and oversized feedback", () => {
    expect(readAskFeedback(JSON.stringify({ text: "Review", sources: [{ n: 1, title: "Source", slug: "//other.example" }] }))).toBeNull();
    expect(readAskFeedback(JSON.stringify({ text: "x".repeat(12001), sources: [] }))).toBeNull();
  });
});
