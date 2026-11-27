import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import pilot from "@/lib/workplace/practice-pilot.json";
import books from "@/data/blocks/books.json";

const page = readFileSync("app/one-dsd/workplace/explore/page.tsx", "utf8");
describe("voluntary individual workplace practice", () => {
  it("offers three independent tools and 15 existing book resources", () => {
    expect(pilot.pilots).toHaveLength(3);
    const ids = new Set(books.items.map(book => book.legacy_id));
    const selections = pilot.pilots.flatMap(tool => tool.books);
    expect(selections).toHaveLength(15);
    expect(new Set(selections.map(book => book.resource_slug)).size).toBe(15);
    for (const tool of pilot.pilots) {
      expect(tool.id).toMatch(/^[a-z0-9-]+$/);
      expect(tool.topic_ids.length).toBeGreaterThan(0);
      expect(tool.tags.length).toBeGreaterThan(0);
      expect(tool.practice.length).toBeGreaterThan(0);
      expect(tool.ask_prompts.length).toBeGreaterThan(0);
      for (const book of tool.books) {
        expect(ids.has(`program-reading-${book.id}`)).toBe(true);
        expect(book.resource_slug).not.toBe(`book-${book.id}`);
        expect(book.resource_slug).toMatch(/^[a-z0-9-]+$/);
        expect(book.full_book_read).toBe(false);
        expect(book.verification_note).toBeTruthy();
      }
    }
  });
  it("keeps reflection optional without forms, completion machinery or privacy promises", () => {
    expect(page).toContain("Participation is voluntary and individual");
    expect(page).toContain("There are no completion requirements or reflection submissions on this page");
    expect(page).toContain("Nothing needs to be entered or submitted here");
    expect(page).not.toMatch(/<form|<input|<textarea|localStorage|sessionStorage|use client/);
    expect(page).not.toMatch(/completely private|anonymous|confidential|cohort/i);
  });
  it("keeps source scope honest and anchors and Ask navigation explicit", () => {
    expect(page).toContain('id="top-of-practices"');
    expect(page).toContain('href="#top-of-practices"');
    expect(page).toContain('id={tool.id}');
    expect(page).toContain("Full books were not read for this pass");
    expect(page).toContain("new URLSearchParams({ q:");
    expect(page).toContain("fictional practice situation");
    expect(page).toContain('workplace practice tool "${tool.title}"');
    expect(page).toContain("leave out identifying personnel or client details");
  });
});
