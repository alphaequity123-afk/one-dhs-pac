import { describe, expect, it } from "vitest";
import {
  COMMUNITY_PRACTICES,
  COMMUNITY_PRACTICE_SKILL,
  communityIdFromSlug,
  practiceForSlug,
} from "../lib/community-practice/practices";

describe("community practice lookup", () => {
  it("reads the community id out of a course slug", () => {
    expect(communityIdFromSlug("cultural-intelligence-korean")).toBe("korean");
    expect(communityIdFromSlug("cultural-intelligence-rural")).toBe("rural");
  });

  it("is not fooled by another resource", () => {
    expect(communityIdFromSlug("community-somali")).toBeUndefined();
    expect(communityIdFromSlug("cultural-intelligence")).toBeUndefined();
    expect(communityIdFromSlug("")).toBeUndefined();
    expect(communityIdFromSlug("div-a11-white-supremacy-culture")).toBeUndefined();
  });

  it("finds a written practice by course slug", () => {
    const practice = practiceForSlug("cultural-intelligence-somali");
    expect(practice?.id).toBe("somali");
    expect(practice?.community).toBe("Somali Minnesota");
  });

  it("returns nothing for a community course not yet written", () => {
    expect(practiceForSlug("cultural-intelligence-japanese")).toBeUndefined();
    expect(practiceForSlug("cultural-intelligence-thai")).toBeUndefined();
  });

  it("returns nothing for a slug that is not a community course", () => {
    expect(practiceForSlug("community-somali")).toBeUndefined();
    expect(practiceForSlug("dhs-equity-analysis-toolkit")).toBeUndefined();
  });
});

describe("every written practice", () => {
  it("has a unique id", () => {
    const ids = COMMUNITY_PRACTICES.map(p => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(COMMUNITY_PRACTICES.map(p => [p.id, p] as const))("%s is complete", (_id, practice) => {
    expect(practice.community.length).toBeGreaterThan(2);
    expect(practice.anchor.length).toBeGreaterThan(5);
    expect(practice.situation.length).toBeGreaterThan(80);
    expect(practice.carry.length).toBeGreaterThan(20);
    expect(practice.questions.length).toBeGreaterThanOrEqual(2);
    expect(practice.choices.length).toBeGreaterThanOrEqual(3);
  });

  it.each(COMMUNITY_PRACTICES.map(p => [p.id, p] as const))("%s says the situation is illustrative", (_id, practice) => {
    // The program never presents an invented situation as a real person's case.
    expect(practice.situation).toMatch(/^Illustrative situation:/);
  });

  it.each(COMMUNITY_PRACTICES.map(p => [p.id, p] as const))("%s offers a move that asks the person", (_id, practice) => {
    expect(practice.choices.some(choice => choice.move === "asks the person")).toBe(true);
  });

  it.each(COMMUNITY_PRACTICES.map(p => [p.id, p] as const))("%s offers the generalization as a real temptation", (_id, practice) => {
    // The practice is worthless if the wrong move is obviously wrong, so at least one choice has to be
    // the plausible, convenient thing a busy person would actually do.
    expect(practice.choices.some(choice => choice.move === "acts on the generalization")).toBe(true);
  });

  it.each(COMMUNITY_PRACTICES.map(p => [p.id, p] as const))("%s coaches every choice at length", (_id, practice) => {
    for (const choice of practice.choices) {
      expect(choice.text.length).toBeGreaterThan(20);
      // Feedback that only says "correct" teaches nothing; each one has to explain what the move costs or buys.
      expect(choice.feedback.length).toBeGreaterThan(120);
    }
  });

  it.each(COMMUNITY_PRACTICES.map(p => [p.id, p] as const))("%s asks questions rather than stating them", (_id, practice) => {
    for (const question of practice.questions) expect(question.endsWith("?")).toBe(true);
  });

  it.each(COMMUNITY_PRACTICES.map(p => [p.id, p] as const))("%s never scores the reader", (_id, practice) => {
    const text = JSON.stringify(practice).toLowerCase();
    for (const word of ["correct answer", "incorrect", "you scored", "points", "well done", "best answer"]) {
      expect(text).not.toContain(word);
    }
  });
});

describe("the shared skill", () => {
  it("is about the move and not the community", () => {
    expect(COMMUNITY_PRACTICE_SKILL.moves).toHaveLength(3);
    expect(COMMUNITY_PRACTICE_SKILL.explanation).toMatch(/preparation/i);
  });
});
