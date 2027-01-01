import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import books from "../data/amplify/bookshelf.json";
import { WorkplaceProgram } from "../components/workplace-program";
import { clubPath } from "../components/book-cover";
import BookGuide from "../app/one-dsd/amplify/book-club/[book]/page";

describe("Amplify Equity bookshelf", () => {
  it("keeps a place for the group’s own reading alongside the collection", () => {
    const html = renderToStaticMarkup(WorkplaceProgram({program:"amplify",view:"book-club"}));
    expect(html).toContain('id="your-book"');
    expect(html).toContain("Book club invitation");
    expect(html).toContain("amplify-book-club.zip");
    expect(new Set(books.map(b=>b.id)).size).toBe(8);
    expect(new Set(books.map(b=>b.topic)).size).toBe(4);
    for (const book of books) {
      expect(html).toContain(clubPath + "/" + book.id);
      expect(html).toContain(`<h3 class="cloth-name">${book.title}</h3>`);
    }
    expect(renderToStaticMarkup(WorkplaceProgram({program:"amplify",view:"discussion"}))).not.toContain('id="bookshelf"');
  });
  it.each(books)("offers a full session and an editable guide for $title", async b => {
    const html=renderToStaticMarkup(await BookGuide({params: Promise.resolve({book:b.id})}));
    expect(html).toContain("/r/"+b.slug);
    expect(html).toContain(b.source);
    expect(html).toContain("Copy invitation");
    expect(html).toContain(b.scene);
    expect(b.questions).toHaveLength(3);
    for(const q of b.questions) expect(html).toContain(q);
    expect(html).toContain(b.tryIt);
    expect(html).toContain(b.check);
    expect(html).toContain("/amplify-books/"+b.id+".docx");
    expect(html).not.toMatch(/<form|type="submit"|RACI|blueprint/);
    expect(readFileSync("public/amplify-books/"+b.id+".docx").subarray(0,2).toString()).toBe("PK");
  });
});
