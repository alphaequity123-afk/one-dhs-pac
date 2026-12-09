import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { cacheKey, cacheable, normalizeQuestion } from "../lib/ask/answer-cache";

const original = process.env.ASK_ANSWER_CACHE;
beforeEach(() => { process.env.ASK_ANSWER_CACHE = "on"; });
afterEach(() => { if (original === undefined) delete process.env.ASK_ANSWER_CACHE; else process.env.ASK_ANSWER_CACHE = original; });

describe("normalizing a question", () => {
  it("treats case, spacing and trailing punctuation as the same question", () => {
    const plain = normalizeQuestion("What is equity?");
    expect(normalizeQuestion("what is equity")).toBe(plain);
    expect(normalizeQuestion("  What   is  equity ?? ")).toBe(plain);
    expect(normalizeQuestion("WHAT IS EQUITY.")).toBe(plain);
  });

  it("treats curly and straight quotation marks alike", () => {
    expect(normalizeQuestion("what is a “setting”")).toBe(normalizeQuestion('what is a "setting"'));
  });

  it("keeps genuinely different questions apart", () => {
    expect(normalizeQuestion("what is equity")).not.toBe(normalizeQuestion("what is equality"));
  });
});

describe("the cache key", () => {
  const base = { question: "What is equity?", family: null, area: null };

  it("is the same for the same question in the same unit", () => {
    expect(cacheKey(base, "dhs")).toBe(cacheKey({ ...base, question: "what is equity" }, "dhs"));
  });

  it("separates the two front doors", () => {
    expect(cacheKey(base, "dhs")).not.toBe(cacheKey(base, "dsd"));
  });

  it("separates a different job family or area, which order the sources", () => {
    expect(cacheKey(base, "dhs")).not.toBe(cacheKey({ ...base, family: "policy" }, "dhs"));
    expect(cacheKey(base, "dhs")).not.toBe(cacheKey({ ...base, area: "disability" }, "dhs"));
  });

  it("separates a spoken answer, which is shaped to be heard", () => {
    expect(cacheKey(base, "dhs")).not.toBe(cacheKey({ ...base, spoken: true }, "dhs"));
  });

  it("separates a leadership module and a learning topic", () => {
    expect(cacheKey(base, "dhs")).not.toBe(cacheKey({ ...base, leadershipModule: "m1" }, "dhs"));
    expect(cacheKey(base, "dhs")).not.toBe(cacheKey({ ...base, learningTopic: "belonging" }, "dhs"));
  });
});

describe("deciding what may be reused", () => {
  const fresh = { historyLength: 0, hasAttachment: false, hasScreen: false };

  it("allows a first question with nothing personal about it", () => {
    expect(cacheable(fresh)).toBe(true);
  });

  it("refuses a follow-up, which depends on what came before", () => {
    expect(cacheable({ ...fresh, historyLength: 1 })).toBe(false);
  });

  it("refuses a question about an attachment", () => {
    expect(cacheable({ ...fresh, hasAttachment: true })).toBe(false);
  });

  it("refuses a question about what is on screen", () => {
    expect(cacheable({ ...fresh, hasScreen: true })).toBe(false);
  });

  it("is off unless it has been turned on", () => {
    process.env.ASK_ANSWER_CACHE = "off";
    expect(cacheable(fresh)).toBe(false);
    delete process.env.ASK_ANSWER_CACHE;
    expect(cacheable(fresh)).toBe(false);
  });
});
