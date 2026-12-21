import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { noPageNote } from "@/lib/ask/ask";

describe("Ask says so when it cannot see the page it is asked about", () => {
  it("adds the note when the question names a page and none came with it", () => {
    for (const question of ["What is this page asking me to do?", "Summarize this lesson in two sentences.", "Explain this", "What am I looking at?", "How do I apply the second idea on my screen?"]) {
      expect(noPageNote(question, {}), question).toContain("no page came with this question");
    }
  });

  it("adds nothing when the page, a lesson, a document or a general question is in hand", () => {
    expect(noPageNote("What is this page asking me to do?", { screen: { path: "/x", title: "X" } })).toBe("");
    expect(noPageNote("Summarize this lesson.", { leadershipModule: "listen-and-adapt" })).toBe("");
    expect(noPageNote("Summarize this lesson.", { learningTopic: "tone-policing" })).toBe("");
    expect(noPageNote("Summarize this page.", { attachment: { title: "a" } })).toBe("");
    expect(noPageNote("How do I prepare an accessible meeting?", {})).toBe("");
    expect(noPageNote("Is this a good way to give feedback?", {})).toBe("");
  });
});
