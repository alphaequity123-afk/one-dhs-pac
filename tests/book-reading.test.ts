import { describe, expect, it } from "vitest";
import { bookReadingBody, type BookReading } from "../lib/kb/book-reading";
const reading: BookReading = { id: "reading-example", title: "A source", authors: "An author", editionNote: "First edition", sourceUrl: "https://example.org/book", overview: ["Short overview."], summary: ["The extended reasoning belongs here.", "A qualification follows in its own paragraph."], mainPoints: ["Main point."], relevance: ["An application."], questions: ["What would change?"] };
describe("complete reading import", () => {
  it("preserves the full explanation, paragraph boundaries and source attribution", () => {
    const body = bookReadingBody(reading);
    expect(body).toContain(reading.summary.join("\n\n"));
    expect(body.indexOf("Overview")).toBeLessThan(body.indexOf("Detailed summary"));
    for (const text of [reading.authors, reading.editionNote, reading.sourceUrl, ...reading.mainPoints, ...reading.relevance, ...reading.questions]) expect(body).toContain(text);
  });
  it("refuses to silently substitute a short overview for the missing full reading", () => {
    expect(() => bookReadingBody({ ...reading, summary: [] })).toThrow("Full explanation is missing");
  });
});
