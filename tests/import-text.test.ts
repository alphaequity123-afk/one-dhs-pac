import { describe, expect, it } from "vitest";
import { readableImportBody } from "../lib/kb/import-text";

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
