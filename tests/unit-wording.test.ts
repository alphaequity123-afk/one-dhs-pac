import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

/** Smoke report 2026-12-20, bug 9: text about the site the reader is on names that site, not always One DSD. */
describe("Wording that names the reader's own site", () => {
  it("names the current application on the disability practice guides", () => {
    const page = read("app/practice/disability/[id]/page.tsx");
    expect(page).toContain("written for learning in {currentUnit().short}.");
    expect(page).not.toContain("learning in One DSD");
  });
  it("names the current application on the racism and anti-racism collection", () => {
    const page = read("app/learn/racism-and-antiracism/page.tsx");
    expect(page).toContain("{currentUnit().short} learning collection");
    expect(page).not.toContain("One DSD learning collection");
  });
});
