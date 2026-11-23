import { describe, expect, it } from "vitest";
import { withoutResearchNotes } from "../lib/kb/research-notes";

describe("community readings show no research notes (owner decision 2026-11-22)", () => {
  it("removes a note clause and keeps the business details", () => {
    expect(withoutResearchNotes("Mi Cartagena Café (coffee shop, 702 W. Lake Dr. (ordering address); Explore Minnesota places it in Detroit Lakes, but that page could not be opened): Colombian coffee stand."))
      .toBe("Mi Cartagena Café (coffee shop, 702 W. Lake Dr. (ordering address); Explore Minnesota places it in Detroit Lakes): Colombian coffee stand.");
  });
  it("removes whole note sentences and keeps the rest", () => {
    expect(withoutResearchNotes("The center opened in St. Paul. Its own website did not load, so its current status could not be confirmed. Events continue monthly."))
      .toBe("The center opened in St. Paul. Events continue monthly.");
  });
});
