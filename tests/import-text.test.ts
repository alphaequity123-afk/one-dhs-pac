import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { readableImportBody, withoutTrailingSearchKeywords } from "../lib/kb/import-text";

describe("readable imported content", () => {
  it("keeps teaching paragraphs and list items separate without executable markup", () => {
    expect(readableImportBody('<p>Explain the decision.</p><p>Ask what would help.</p><ul><li>Review the evidence.</li><li>Choose a response.</li></ul><script>bad()</script>'))
      .toBe('Explain the decision.\n\nAsk what would help.\n\n• Review the evidence.\n• Choose a response.');
  });
  it("preserves course destinations while removing repeated internal identifiers", () => {
    const slug = 'dc-i33-direct-and-indirect-communication';
    expect(readableImportBody(`${slug} <a href="/courses/${slug}">Direct and indirect communication</a>`))
      .toBe(`Direct and indirect communication (/courses/${slug})`);
  });
  it("decodes entities and removes exported image paths without altering official wording", () => {
    expect(readableImportBody('/images/people.webp <p>Only if A &amp; B apply, use &#8220;the required route&#8221;.</p>'))
      .toBe('Only if A & B apply, use “the required route”.');
  });
  it("does not remove an images segment from an external source URL", () => {
    expect(readableImportBody('W3C Images Tutorial (https://www.w3.org/WAI/tutorials/images/)')).toBe('W3C Images Tutorial (https://www.w3.org/WAI/tutorials/images/)');
  });
});

describe("search keywords never reach a reader", () => {
  const tags = ["tribal", "nation", "ojibwe", "dakota", "sovereignty", "consultation", "ICWA", "indian policy"];
  it("removes the keyword run and the language names the export put after the last sentence", () => {
    expect(withoutTrailingSearchKeywords("Ask which process and contacts apply. tribal nation ojibwe dakota sovereignty consultation ICWA indian policy Ojibwe Dakota English", tags))
      .toBe("Ask which process and contacts apply.");
    expect(withoutTrailingSearchKeywords("Involve them as partners. partnership principles spine\n", ["partnership", "principles", "spine"])).toBe("Involve them as partners.");
  });
  it("leaves prose alone when the keywords are not the end of the text", () => {
    const prose = "tribal nation ojibwe dakota sovereignty consultation ICWA indian policy is a list of topics. The page continues with a full sentence that ends properly.";
    expect(withoutTrailingSearchKeywords(prose, tags)).toBe(prose);
    expect(withoutTrailingSearchKeywords("A sentence about consultation", ["consultation"])).toBe("A sentence about consultation");
    expect(withoutTrailingSearchKeywords("Text with no tags.")).toBe("Text with no tags.");
  });
  it("leaves no built resource ending in its own keywords, the Tribal Nations brief included", () => {
    const root = new URL("../", import.meta.url);
    const keywords = new Map<string, string>();
    for (const line of gunzipSync(readFileSync(new URL("data/kb/source/one-dsd-export.jsonl.gz", root))).toString("utf8").split("\n")) {
      if (!line.trim()) continue;
      const doc = JSON.parse(line) as { id: string; origin?: string; tags?: string[] };
      if (doc.origin === "staff" && (doc.tags?.length ?? 0) > 1) keywords.set(doc.id, doc.tags!.map(tag => tag.trim()).join(" "));
    }
    expect(keywords.size).toBeGreaterThan(50);
    const resources = readFileSync(new URL("data/kb/resources.jsonl", root), "utf8").split("\n").filter(Boolean).map(line => JSON.parse(line) as { slug: string; legacy_id: string; summary: string; body: string });
    const leaking = resources.filter(resource => { const run = keywords.get(resource.legacy_id); return run && `${resource.summary}\n${resource.body}`.includes(run); }).map(resource => resource.slug);
    expect(leaking).toEqual([]);
    const tribal = resources.find(resource => resource.slug === "community-tribal-nations")!;
    expect(tribal.body.endsWith("which process and contacts apply.")).toBe(true);
    expect(tribal.body).not.toMatch(/ICWA indian policy|Ojibwe Dakota English/);
  });
});
