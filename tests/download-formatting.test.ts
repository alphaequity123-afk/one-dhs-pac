import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { directorySummary, readableBody, sentenceParagraphs, textBlocks, wholeSentences, withoutRepeatedTitle } from "@/lib/downloads/resource";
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

import { pageDocument } from "@/lib/downloads/page-document";
describe("save this page", () => {
  it("copies only the page's own content, never the site's menus, Ask panel, feedback or footer", () => {
    const html = `<html><head><title>Practice · One DHS</title></head><body><header class="site-header"><a class="skip" href="#main">Skip to main content</a><nav id="site-nav" aria-label="Program"><a href="/learn">Learn</a></nav></header>
      <main id="main"><div class="shell reading"><h1>Equity-centered practice</h1><p>This framework guides the work.</p><ol><li><strong>Connect the work.</strong> Consider people.</li><li><strong>Notice barriers.</strong> Separate observation.</li></ol><h2>Foundations</h2><p>The <a href="https://www.oecd.org/x">OECD guidelines</a> inform this.</p></div>
      <p class="shell page-copy"><span>Save this page:</span><a href="/api/downloads/page?path=/x&format=pdf">PDF</a></p>
      <section id="page-ask" class="shell page-ask" data-ask-panel><h2>Ask about this page</h2><textarea></textarea></section></main>
      <aside aria-label="Improve this application"><details><summary>Help improve this page</summary></details></aside><footer class="pac-footer"><p>Gary Banks, Equity and Inclusion Operations Consultant</p></footer></body></html>`;
    const doc = pageDocument(html, "https://example.org/equity-centered-practice", "One DHS People, Access and Culture")!;
    const text = JSON.stringify(doc);
    expect(doc.title).toBe("Equity-centered practice");
    expect(doc.subtitle).toBe("This framework guides the work.");
    for (const chrome of ["Skip to main content", "Learn", "Ask about this page", "Help improve", "Gary Banks, Equity and Inclusion Operations Consultant", "Save this page"]) expect(text).not.toContain(chrome);
    expect(doc.sections[0].blocks[0]).toMatchObject({ kind: "list", ordered: true });
    expect(doc.sections[1].heading).toBe("Foundations");
    expect(text).toContain('"href":"https://www.oecd.org/x"');
  });
});

describe("labeled sentences", () => {
  it("start their own paragraph", () => {
    const parts = sentenceParagraphs("The page explains the option. Counties must offer the choice. What to check for equity: Confirm the offer was documented. Last updated: 2021-02-25.");
    expect(parts).toEqual(["The page explains the option. Counties must offer the choice.", "What to check for equity: Confirm the offer was documented.", "Last updated: 2021-02-25."]);
  });
});

describe("walls inside paragraphed readings", () => {
  it("splits a long run-together block even when the reading has another paragraph", () => {
    const sentence = "Check the requirements that apply to the case before you design the next step. ";
    const body = `Title Title Community brief Equity and Inclusion Operations Consultant English ${sentence.repeat(30)}\n\nA short closing paragraph.`;
    const out = readableBody(body, "Title");
    const parts = out.split(/\n{2,}/);
    expect(parts.length).toBeGreaterThan(3);
    expect(parts.every(part => part.length < 1000)).toBe(true);
    expect(out.startsWith("Check the requirements")).toBe(true);
    expect(parts.at(-1)).toBe("A short closing paragraph.");
  });
  it("leaves headed and listed readings as written", () => {
    const body = "## Heading\n\nShort paragraph.\n\n- one\n- two";
    expect(readableBody(body, "Title")).toBe(body);
  });
  it("ends a summary that was cut at the source on a whole sentence or word", () => {
    expect(wholeSentences("Math fell from 30 to 18 percent. Reading fell from 34 to 31 percent, against 44 an")).toBe("Math fell from 30 to 18 percent. Reading fell from 34 to 31 percent, against 44…");
    expect(wholeSentences("TU Dance (dance company, St. Paul): Contemporary dance company ROHO Collecti")).toBe("TU Dance (dance company, St. Paul): Contemporary dance company ROHO…");
    expect(wholeSentences("A complete summary.")).toBe("A complete summary.");
  });
});

describe("reading shapes on screen", () => {
  it("turns paragraph-long bullets into a heading and paragraphs", () => {
    const long = "- Ramadan and Eid. " + "Mosques and groups hold iftars across the state in many places. ".repeat(14);
    const out = readableBody(`${long}\n- A short item.`, "Title");
    expect(out.startsWith("## Ramadan and Eid\n\n")).toBe(true);
    expect(out.endsWith("- A short item.")).toBe(true);
  });
  it("gives a run-on table its rows back and keeps prose lines apart", () => {
    expect(readableBody("Intro line.\n| 2001 | 12,000 | | 2004 | 15,000 |", "T")).toBe("Intro line.\n\n| 2001 | 12,000 |\n| 2004 | 15,000 |");
  });
  it("summarizes a directory part by its names", () => {
    const body = ["A One (restaurant, X): text", "B Two (salon, Y): text", "C Three (retail, Z): text", "D Four (retail, Z): text", "E Five (retail, Z): text"].join("\n\n");
    expect(directorySummary(body)).toBe("A One, B Two, C Three, D Four and 1 more.");
    expect(directorySummary("Just prose.\n\nMore prose.")).toBeNull();
  });
  it("does not make a citation a heading", () => {
    expect(readableBody(`Chang et al. 2019\n${"A sentence of study detail goes here. ".repeat(30)}`, "T")).not.toContain("## Chang");
  });
});
