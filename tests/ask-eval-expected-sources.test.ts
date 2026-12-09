import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
// @ts-expect-error -- plain JavaScript helper shared with the eval runner
import { compareSources, citedSlugs, expectedSlug } from "../evals/ask/expected-sources.mjs";

describe("reading an expected source", () => {
  it("takes the slug off the resource prefix", () => {
    expect(expectedSlug("resource:ja-language-access-checklist")).toBe("ja-language-access-checklist");
  });

  it("accepts a bare slug", () => {
    expect(expectedSlug("ja-language-access-checklist")).toBe("ja-language-access-checklist");
  });

  it("ignores case and surrounding space", () => {
    expect(expectedSlug("  resource:JA-Language-Access  ")).toBe("ja-language-access");
  });

  it("returns nothing for an empty or malformed entry", () => {
    expect(expectedSlug("")).toBeNull();
    expect(expectedSlug("resource:")).toBeNull();
    expect(expectedSlug(null)).toBeNull();
  });
});

describe("reading the citations", () => {
  it("collects the slugs", () => {
    expect(citedSlugs([{ slug: "a-one" }, { slug: "B-Two" }])).toEqual(["a-one", "b-two"]);
  });

  it("survives citations with no slug", () => {
    expect(citedSlugs([{ slug: "a" }, {}, { slug: null }])).toEqual(["a"]);
    expect(citedSlugs(undefined)).toEqual([]);
  });
});

describe("comparing what was wanted with what was cited", () => {
  it("passes when the expected source was cited", () => {
    const out = compareSources(["resource:a"], [{ slug: "a" }, { slug: "b" }]);
    expect(out.anyFound).toBe(true);
    expect(out.hitRate).toBe(1);
    expect(out.missing).toEqual([]);
  });

  it("fails when a well-formed answer cited the wrong source", () => {
    const out = compareSources(["resource:a"], [{ slug: "z" }]);
    expect(out.anyFound).toBe(false);
    expect(out.hitRate).toBe(0);
    expect(out.missing).toEqual(["a"]);
  });

  it("reports a partial hit across several expected sources", () => {
    const out = compareSources(["resource:a", "resource:b"], [{ slug: "a" }]);
    expect(out.hitRate).toBe(0.5);
    expect(out.found).toEqual(["a"]);
    expect(out.missing).toEqual(["b"]);
  });

  it("passes on one of several, since a question can often be answered from any of them", () => {
    expect(compareSources(["resource:a", "resource:b"], [{ slug: "b" }]).anyFound).toBe(true);
  });

  it("does not apply when the case names no expected source", () => {
    const out = compareSources(undefined, [{ slug: "a" }]);
    expect(out.applicable).toBe(false);
    expect(out.anyFound).toBe(true);
  });

  it("fails when nothing at all was cited", () => {
    expect(compareSources(["resource:a"], []).anyFound).toBe(false);
  });
});

describe("the golden set this measures", () => {
  const rows = readFileSync(new URL("../evals/ask/golden.jsonl", import.meta.url), "utf8")
    .split(/\r?\n/).filter(line => line.trim()).map(line => JSON.parse(line));

  it("is substantial", () => {
    expect(rows.length).toBeGreaterThanOrEqual(150);
  });

  it("mostly names the source each question was written against", () => {
    const withSources = rows.filter(r => Array.isArray(r.expectedSources) && r.expectedSources.length);
    expect(withSources.length).toBeGreaterThanOrEqual(130);
  });

  it("writes every expected source in a form the comparison can read", () => {
    const unreadable = rows
      .flatMap(r => r.expectedSources ?? [])
      .filter((entry: string) => !expectedSlug(entry));
    expect(unreadable).toEqual([]);
  });
});

// @ts-expect-error -- plain JavaScript helper shared with the eval runner
import { compareSourcesWithTitles, resolveExpectedTitles } from "../evals/ask/expected-sources.mjs";

describe("matching across the two identifier spaces", () => {
  const titles = new Map([["pn-equity-in-practice", "equity in practice: six perspectives and seven questions"]]);

  it("counts a hit when the slug differs but the resource is the same", () => {
    const citations = [{ slug: "equity-in-practice-six-perspectives-and-seven-questions", title: "Equity in Practice: six perspectives and seven questions" }];
    const out = compareSourcesWithTitles(["resource:pn-equity-in-practice"], citations, titles);
    expect(out.anyFound).toBe(true);
    expect(out.missing).toEqual([]);
  });

  it("still fails when a genuinely different resource was cited", () => {
    const citations = [{ slug: "something-else", title: "Something else entirely" }];
    expect(compareSourcesWithTitles(["resource:pn-equity-in-practice"], citations, titles).anyFound).toBe(false);
  });

  it("behaves like the plain comparison when no titles were resolved", () => {
    const citations = [{ slug: "pn-equity-in-practice", title: "whatever" }];
    expect(compareSourcesWithTitles(["resource:pn-equity-in-practice"], citations).anyFound).toBe(true);
  });

  it("reads a title out of the page and ignores the site name after the bar", async () => {
    const fake = async () => ({ ok: true, text: async () => "<title>Equity in Practice | One DSD People, Access and Culture</title>" });
    const out = await resolveExpectedTitles("https://example.test", ["resource:pn-equity-in-practice"], fake);
    expect(out.get("pn-equity-in-practice")).toBe("equity in practice");
  });

  it("leaves out a source whose page cannot be reached", async () => {
    const fake = async () => ({ ok: false, text: async () => "" });
    const out = await resolveExpectedTitles("https://example.test", ["resource:gone"], fake);
    expect(out.size).toBe(0);
  });
});

// @ts-expect-error -- plain JavaScript helper shared with the eval runner
import { expectedKind, isCheckable } from "../evals/ask/expected-sources.mjs";

describe("the kinds of expectation the golden file holds", () => {
  it("reads the kind off the entry", () => {
    expect(expectedKind("resource:a")).toBe("resource");
    expect(expectedKind("page:/learn/clas")).toBe("page");
    expect(expectedKind("reading:229c48a437e8")).toBe("reading");
  });

  it("treats a bare slug as a resource", () => {
    expect(expectedKind("ja-language-access-checklist")).toBe("resource");
  });

  it("checks resources, and only resources, against the citations", () => {
    expect(isCheckable("resource:a")).toBe(true);
    expect(isCheckable("ja-language-access-checklist")).toBe(true);
    for (const other of ["page:/learn/clas", "reading:229c", "org:ext-dhs", "scenario:x", "agency:y"]) {
      expect(isCheckable(other)).toBe(false);
    }
  });

  it("counts the expectations it could not judge rather than failing them", () => {
    const out = compareSources(["resource:a", "page:/x", "reading:y"], [{ slug: "a" }]);
    expect(out.applicable).toBe(true);
    expect(out.hitRate).toBe(1);
    expect(out.unchecked).toBe(2);
  });

  it("does not apply at all when nothing is checkable", () => {
    const out = compareSources(["page:/x", "org:y"], [{ slug: "a" }]);
    expect(out.applicable).toBe(false);
    expect(out.unchecked).toBe(2);
  });
});
