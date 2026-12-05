import { describe, expect, it } from "vitest";
import { chunkResource, sentences, CHUNK } from "@/lib/kb/chunk";
import { keywordQuery, stripInternalIds } from "@/lib/kb/text";

describe("chunking", () => {
  it("preserves every word in long unpunctuated text", () => {
    const words = Array.from({ length: 1500 }, (_, i) => `word${i}`);
    const result = chunkResource({ title: "Transcript", body: words.join(" ") });
    const indexed = new Set(result.flatMap(p => p.content.split(/\s+/)));
    for (const word of words) expect(indexed.has(word), word).toBe(true);
  });
  it("preserves the tail of a long token", () => {
    const body = "x".repeat(5000) + "TAIL";
    const result = chunkResource({ title: "Long token", body });
    expect(result.map(p => p.content).join("")).toBe(body);
  });
  const body = Array.from({ length: 40 }, (_, i) => `Sentence ${i + 1} explains one part of the accommodation process in some detail for staff.`).join(" ");
  const passages = chunkResource({ title: "Requesting a reasonable accommodation", context: "Courses", body });
  it("splits long text into passages near the target size", () => {
    expect(passages.length).toBeGreaterThan(1);
    for (const p of passages) expect(p.content.length).toBeLessThanOrEqual(CHUNK.max + 400);
  });
  it("puts the resource title in every passage heading", () => {
    for (const p of passages) expect(p.heading).toBe("Courses · Requesting a reasonable accommodation");
  });
  it("repeats the last sentence of a passage at the start of the next, so conditions are not cut off", () => {
    const lastOfFirst = sentences(passages[0].content).slice(-1)[0];
    expect(passages[1].content.startsWith(lastOfFirst)).toBe(true);
  });
  it("keeps abbreviations inside their sentence", () => {
    expect(sentences("The U.S. Supreme Court decided Olmstead in 1999. Minn. Stat. 256B applies.")).toHaveLength(2);
  });
});

describe("text", () => {
  it("builds an OR query that keeps short acronyms", () => {
    expect(keywordQuery("How do I request an ADA accommodation?")).toBe("request | ada | accommodation");
  });
  it("removes internal course ids from flattened text", () => {
    expect(stripInternalIds("Recognize the request dc-l62-reasonable-accommodation-the-supervisor-s-role in ordinary words")).toBe("Recognize the request in ordinary words");
  });
});
