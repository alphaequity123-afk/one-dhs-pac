import { describe, expect, it } from "vitest";
import { assemble, segment, sentences } from "@/lib/depth/segment";

describe("reading segmenter", () => {
  it("does not split at abbreviations, initials, acronyms or decimals", () => {
    expect(sentences("St. Paul and Minn. Stat. 256B.0659 apply. The U.S. Census found 3.5 percent. J. Smith agreed, e.g. in 2020. Next one.")).toEqual([
      "St. Paul and Minn. Stat. 256B.0659 apply.", "The U.S. Census found 3.5 percent.", "J. Smith agreed, e.g. in 2020.", "Next one.",
    ]);
  });
  it("splits after closing quotes and keeps question and exclamation marks", () => {
    expect(sentences('She said, "Ask me." Then she waited! Did it work? Yes.')).toEqual(['She said, "Ask me."', "Then she waited!", "Did it work?", "Yes."]);
  });
  it("keeps headings, list items and contact cards as their own whole pieces", () => {
    const blocks = segment("What tokenism is\n\nTokenism uses representation. It signals inclusion.\n\n- First item.\n- Second item.\n\nDisability Hub MN\n1-866-333-2466\nSt. Paul office");
    expect(blocks.map(b => b.kind)).toEqual(["heading", "paragraph", "list", "paragraph"]);
    expect(blocks[1].pieces.map(p => p.text)).toEqual(["Tokenism uses representation.", "It signals inclusion."]);
    expect(blocks[2].pieces.map(p => p.text)).toEqual(["- First item.", "- Second item."]);
    expect(blocks[3].pieces).toHaveLength(1);
  });
  it("treats a short question line followed by text as a heading", () => {
    expect(segment("Can staff influence the strategy?\n\nExamine when staff are invited.")[0].kind).toBe("heading");
  });
  it("rebuilds only from original words, with each kept section's heading once and no empty sections", () => {
    const body = "Intro sentence one. Intro two.\n\nSection A\n\nA one. A two.\n\nSection B\n\nB one.";
    const blocks = segment(body);
    const text = assemble(blocks, new Set(["b0.0", "b2.1"]));
    expect(text).toBe("Intro sentence one.\n\nSection A\n\nA two.");
    for (const line of text.split(/\n+/)) expect(body).toContain(line);
  });
});

describe("reading segmenter, cases from the live readings", () => {
  it("splits a heading line sitting directly on its text", () => {
    const b = segment("Dates and Calendar\nThe civic year runs through New Year's Day. MLK Day is in January.");
    expect(b.map(x => x.kind)).toEqual(["heading", "paragraph"]);
    expect(b[1].pieces[0].text).toBe("The civic year runs through New Year's Day.");
  });
  it("reads a quoted line ending in a period as a sentence, not a heading", () => {
    expect(segment('"Let me check my priorities and get back to you by tomorrow."')[0].kind).toBe("paragraph");
  });
  it("keeps bullet lines whole even when mixed with other lines", () => {
    const b = segment("Before you start, note these.\n• Builds on: Using cultural frameworks responsibly (Intermediate)\n• Time: about 20 minutes");
    expect(b[0].kind).toBe("list");
    expect(b[0].pieces).toHaveLength(3);
  });
});
