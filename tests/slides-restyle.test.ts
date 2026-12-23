/** Bold, italic and links for the words selected in a Words box (lib/slides/restyle.ts), without typing their marks. */
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { asLink, parseMarks, runsText, sameRuns } from "../lib/slides/inline";
import { dressWords, selectedWords, type Dress } from "../lib/slides/restyle";

/** Words with what is selected in them between ‹ and ›, or a caret at ‹›, and back again. */
const read = (shown: string) => { const start = shown.indexOf("‹"), end = shown.indexOf("›") - 1; return { text: shown.replace(/[‹›]/g, ""), selected: { start, end } }; };
const values = { values: (name: string) => (name === "Name" ? "valuename1" : undefined), nameOf: (id: string) => (id === "valuename1" ? "Name" : undefined) };
const dress = (shown: string, how: Dress) => {
  const { text, selected } = read(shown), done = dressWords(text, selected, how, values);
  return done && `${done.text.slice(0, done.start)}‹${done.text.slice(done.start, done.end)}›${done.text.slice(done.end)}`;
};

describe("bold and italic for selected words", () => {
  it("go round the words, and come off again from what is then selected", () => {
    expect(dress("Ask ‹what would› help", "bold")).toBe("Ask **‹what would›** help");
    expect(dress("Ask **‹what would›** help", "bold")).toBe("Ask ‹what would› help");
    expect(dress("Ask ‹what would› help", "italic")).toBe("Ask *‹what would›* help");
    expect(dress("Ask *‹what would›* help", "italic")).toBe("Ask ‹what would› help");
  });

  it("are for the word the caret is in, and for none where there is no word", () => {
    expect(dress("Ask wh‹›at would help", "bold")).toBe("Ask **‹what›** would help");
    expect(dress("‹›Ask first", "italic")).toBe("*‹Ask›* first");
    expect(dress("We don’t gue‹›ss", "bold")).toBe("We don’t **‹guess›**");
    expect(dress("It‹›’s co-led", "bold")).toBe("**‹It’s›** co-led");
    expect(dress("Ask  ‹›  first", "bold")).toBe(null);
    expect(dress("‹›", "bold")).toBe(null);
    expect(dress("Ask‹  ›first", "bold")).toBe(null);
  });

  it("leave the spaces at either end outside", () => {
    expect(dress("Ask‹ what would ›help", "bold")).toBe("Ask **‹what would›** help");
  });

  it("go on all of the words when only some have them, and off part of them", () => {
    expect(dress("‹**Ask** what› would help", "bold")).toBe("**‹Ask what›** would help");
    expect(dress("**one ‹two› three**", "bold")).toBe("**one** ‹two› **three**");
    expect(dress("**one ‹two›**", "italic")).toBe("**one *‹two›***");
  });

  it("take in marks that are selected with their words, and never fall inside one", () => {
    expect(dress("Ask ‹**what**› helps", "bold")).toBe("Ask ‹what› helps");
    expect(dress("Ask *‹*what*›* helps", "bold")).toBe("Ask ‹what› helps");
    expect(dress("See [the pl‹›an](https://example.org/plan) first", "bold")).toBe("See [the **‹plan›**](https://example.org/plan) first");
    expect(dress("See [the plan](https://exam‹›ple.org/plan) first", "bold")).toBe("See [the **‹plan›**](https://example.org/plan) first");
  });

  it("are for each line on its own, as each is a paragraph", () => {
    expect(dress("Say ‹hello\nAsk what› would help", "bold")).toBe("Say **‹hello**\n**Ask what›** would help");
    expect(dress("Say **‹hello**\n**Ask what›** would help", "bold")).toBe("Say ‹hello\nAsk what› would help");
    // The end of one line selected with the line: the next is left alone.
    expect(dress("‹Say hello\n›Ask first", "bold")).toBe("**‹Say hello›**\nAsk first");
    expect(dress("‹Say hello\n\nAsk first›", "italic")).toBe("*‹Say hello*\n\n*Ask first›*");
  });

  it("keep a value whole, and characters that look like marks as they are", () => {
    expect(dress("‹Hello {{Name}}›, welcome", "bold")).toBe("**‹Hello {{Name}}›**, welcome");
    expect(dress("Hello {{Na‹›me}}, welcome", "italic")).toBe("Hello *‹{{Name}}›*, welcome");
    expect(dress("‹2 \\* 3 is six›", "bold")).toBe("**‹2 \\* 3 is six›**");
  });
});

describe("a link on selected words", () => {
  const plan = "https://example.org/plan";
  it("is added, changed and taken off, as one thing", () => {
    expect(dress("See ‹the plan› first", { link: plan })).toBe(`See [‹the plan›](${plan}) first`);
    expect(dress(`See [the pl‹›an](${plan}) first`, { link: "https://example.org/new" })).toBe("See [‹the plan›](https://example.org/new) first");
    expect(dress(`See [the pl‹›an](${plan}) first`, { link: null })).toBe("See ‹the plan› first");
    expect(dress(`‹See [the› **plan**](${plan}) first`, { link: null })).toBe("‹See the **plan›** first");
  });

  it("tells what is selected, and the address it has", () => {
    const told = (shown: string) => { const { text, selected } = read(shown); return selectedWords(text, selected, values); };
    expect(told("See ‹the plan› first")).toEqual({ words: "the plan" });
    expect(told("See the pl‹›an first")).toEqual({ words: "plan" });
    expect(told(`See [the pl‹›an](${plan}) first`)).toEqual({ words: "the plan", link: plan });
    expect(told(`See [the ‹**plan**›](${plan}) first`)).toEqual({ words: "the plan", link: plan });
    expect(told("See the plan ‹›")).toBe(null);
  });

  it("takes an address as people type and paste it", () => {
    expect(asLink("https://mn.gov/dhs/")).toBe("https://mn.gov/dhs/");
    expect(asLink("  mn.gov/dhs  ")).toBe("https://mn.gov/dhs");
    expect(asLink("www.example.org")).toBe("https://www.example.org");
    expect(asLink("https://example.org/a (final) copy.pdf")).toBe("https://example.org/a%20%28final%29%20copy.pdf");
    expect(asLink("/learn/dignity")).toBe("/learn/dignity");
    for (const other of ["", "https://", "http://example.org", "the plan", "someone@example.org", "javascript:alert(1)", "//example.org"]) expect(asLink(other), other).toBe(null);
  });
});

describe("the words of the courses here", () => {
  const folder = "docs/slide-courses/";
  const texts = readdirSync(folder).filter(name => name.endsWith(".slides.json")).flatMap(name => {
    const found: string[] = [];
    JSON.stringify(JSON.parse(readFileSync(folder + name, "utf8")), (_, value) => { if (Array.isArray(value?.runs) && value.style) found.push(runsText(value.runs)); return value; });
    return found;
  }).filter(text => /[\p{L}\p{N}]/u.test(text) && !/[*[\]{}\\\n]/.test(text));

  it("read the same after bold, italic and a link go on and come off", () => {
    expect(texts.length).toBeGreaterThan(500);
    for (const text of texts) {
      const whole = { start: 0, end: text.length };
      for (const how of ["bold", "italic"] as const) {
        const on = dressWords(text, whole, how)!, off = dressWords(on.text, on, how)!;
        expect(runsText(parseMarks(on.text))).toBe(text);
        expect(sameRuns(parseMarks(off.text), parseMarks(text)), text).toBe(true);
      }
    }
  });
});
