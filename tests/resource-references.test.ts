import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { resourceReferences } from "@/lib/kb/resource-references";
import { resourceDocument } from "@/lib/downloads/resource";
import { documentToPlainText, renderHtml } from "@/lib/downloads/exporters/text";
import type { ResourceRow } from "@/lib/kb/resources";

describe("resource reference disclosure", () => {
  it("does not turn ordinary body links or missing references into evidence", () => {
    expect(resourceReferences({body: "Try https://example.org/tool for practice."})).toEqual([]);
    expect(resourceReferences({})).toEqual([]);
  });
  it("preserves original attribution and distinguishes further reading", () => {
    const refs = resourceReferences({source_name: "Original guidance", source_url: "https://example.org/guide", body: "## References\nAuthor (2021). Study https://example.org/study\n\n## Further reading\nCommunity reflections https://example.org/community\n\n## Practice\nhttps://example.org/tool"});
    expect(refs).toHaveLength(3);
    expect(refs[1].title).toContain("Author (2021)");
    expect(refs[2].note).toBe("Further reading");
    expect(JSON.stringify(refs)).not.toContain("example.org/tool");
  });
  it("deduplicates identical citations and never revives retired publisher targets", () => {
    const refs = resourceReferences({source_name: "Original", source_url: "https://example.org/a"}, ["Original", "Original", "Retained attribution https://academic.oup.com/book/32817"]);
    expect(refs).toHaveLength(3);
    expect(refs[2].title).toContain("Retained attribution");
    expect(refs[2].href).toBeUndefined();
    expect(JSON.stringify(refs)).not.toContain("academic.oup.com");
  });
  it("keeps balanced parentheses and removes Markdown destination punctuation", () => {
    expect(resourceReferences({}, ["[Study](https://example.org/a_(b))"])[0].href).toBe("https://example.org/a_(b)");
  });
  it("carries attribution, destinations and further-reading context into exports", () => {
    const doc = resourceDocument({title:"Resource", summary:"Summary", body:"## Further reading\nCommunity account https://example.org/community", source_url:"https://example.org/guide", source_name:"Original guidance", audience:[]} as unknown as ResourceRow, [], null, "https://app.example/r/resource");
    const plain = documentToPlainText(doc);
    const html = renderHtml(doc).toString();
    for (const output of [plain, html]) {
      expect(output).toContain("Original guidance");
      expect(output).toContain("https://example.org/guide");
      expect(output).toContain("Further reading");
      expect(output).toContain("Community account");
    }
  });
});


describe("book and pilot source sections", () => {
  it("uses the real book body builder's plain Publication details heading", async () => {
    const { bookReadingBody } = await import("@/lib/kb/book-reading");
    const body = bookReadingBody({ id: "reading-129", title: "Communicating Across Cultures", authors: "Stella Ting-Toomey", editionNote: "Program reading", sourceUrl: "https://openlibrary.org/works/OL1996240W", overview: ["An overview."], summary: ["Program-authored explanation."], mainPoints: ["Consider context."], relevance: ["Ask before assuming."], questions: ["What might another interpretation be?"] });
    const refs = resourceReferences({body, source_url: null, source_name: null});
    expect(refs).toHaveLength(1);
    expect(refs[0]).toMatchObject({href: "https://openlibrary.org/works/OL1996240W", note: "Publication information supplied with this reading"});
  });
  it("includes pilot book links but excludes framing prose and navigation", () => {
    const refs = resourceReferences({body: "## Sources and further reading\nOriginal program reflection informed by book summaries.\n\n[Book title](/r/book-reading-129). A conceptual perspective.\n\n[Explore this reflection](/one-dsd/workplace/explore#example)\n\nWhat might you try in 2026 using https://example.org/practice?"});
    expect(refs).toHaveLength(1);
    expect(refs[0].href).toBe("/r/book-reading-129");
  });
  it("stops at plain reflection headings and does not elevate a question's URL", () => {
    const refs = resourceReferences({body: "Publication details\nhttps://example.org/book\n\nQuestions for reflection\nHow would you review https://example.org/task?"});
    expect(refs).toHaveLength(1);
    expect(refs[0].href).toBe("https://example.org/book");
  });
});

 it("retains unlinked reference attribution and resolves reading links in downloads", () => {
  expect(resourceReferences({body:"## References\nAuthor (2020). A retained publication."})[0].title).toContain("Author (2020)");
  const doc=resourceDocument({title:"Practice",body:"## Sources and further reading\n[Book](/r/communicating-across-cultures)",audience:[]} as unknown as ResourceRow,[],null,"https://app.example/r/practice");
  expect(doc.sources?.[0].href).toBe("https://app.example/r/communicating-across-cultures");
 });
