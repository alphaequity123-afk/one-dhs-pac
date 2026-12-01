import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { sentenceParagraphs, textBlocks, withoutRepeatedTitle } from "@/lib/downloads/resource";
import { footerName, linkRuns } from "@/lib/downloads/links";
import { runsToText } from "@/lib/downloads/model";

describe("download formatting (owner rule 2026-12-01)", () => {
  it("never prints a long exported reading as one wall, and never cuts a sentence or an address", () => {
    const text = Array.from({ length: 30 }, (_, i) => `Sentence ${i} about the U.S. and St. Paul history.`).join(" ") + " Explore it at https://www.mnhs.org/blackhistory-blackvoices. Then read more.";
    const parts = sentenceParagraphs(text);
    expect(parts.length).toBeGreaterThan(1);
    expect(parts.join(" ")).toBe(text);
    expect(parts.some(p => p.includes("https://www.mnhs.org/blackhistory-blackvoices"))).toBe(true);
    expect(parts.every(p => !p.startsWith("Paul") && !p.startsWith("S. "))).toBe(true);
  });
  it("sets short label lines as headings and directory lines as a bold-named list", () => {
    const blocks = textBlocks("About this course\n\nFor coordinators and supervisors.\n\nLearning objectives\n\nDescribe a choice.");
    expect(blocks.map(b => b.kind)).toEqual(["heading", "paragraph", "heading", "paragraph"]);
    const directory = textBlocks("A Cafe (restaurant, St. Paul): Food Status: could not confirm open.\n\nB Shop (retail, Minneapolis): Books\n\nC Hall (venue, Duluth): Music");
    expect(directory).toHaveLength(1);
    expect(directory[0].kind).toBe("list");
    if (directory[0].kind === "list") expect(directory[0].items[0][0]).toEqual({ text: "A Cafe (restaurant, St. Paul)", bold: true });
  });
  it("drops the repeated title and the brief's label line", () => {
    expect(withoutRepeatedTitle("Title Title Community brief Equity and Inclusion Operations Consultant English U.S.-born people", "Title")).toBe("U.S.-born people");
  });
  it("turns addresses into links with readable words and keeps them whole in plain text", () => {
    const runs = linkRuns("AARP, 2023 (https://www.aarp.org/states/minnesota) and see https://mn.gov/dhs/");
    expect(runs.find(r => r.link === "host")?.text).toBe("aarp.org");
    expect(runs.find(r => r.link === "url")?.href).toBe("https://mn.gov/dhs/");
    expect(runsToText(runs)).toBe("AARP, 2023 (https://www.aarp.org/states/minnesota) and see https://mn.gov/dhs/");
  });
  it("prints no web address in the page footer", () => {
    expect(footerName({ attribution: "One DHS People, Access and Culture. Copy made from the published page: https://example.org/r/x" })).toBe("One DHS People, Access and Culture");
  });
});
