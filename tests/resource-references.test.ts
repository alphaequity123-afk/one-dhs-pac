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
