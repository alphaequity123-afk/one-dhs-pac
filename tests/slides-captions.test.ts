import { describe, expect, it } from "vitest";
import { captionsFromScript, CAPTION_LINE, clockTime, readVtt, sentenceStarts, splitSentences, spreadByCharacters, srtToVtt, vttTime, wrapWords, writeVtt } from "../lib/slides/captions";

describe("sentences", () => {
  it("splits at a full stop, question mark or exclamation mark followed by a space or line break", () => {
    expect(splitSentences("Who is affected? Name them! Then plan.\nAsk again.")).toEqual(["Who is affected?", "Name them!", "Then plan.", "Ask again."]);
  });

  it("ends a sentence at a blank line, keeps closing quotes, and joins list numbers to their sentence", () => {
    expect(splitSentences("First paragraph without a stop\n\nSecond one.")).toEqual(["First paragraph without a stop", "Second one."]);
    expect(splitSentences('She said, "Call me Friday." Then she waited.')).toEqual(['She said, "Call me Friday."', "Then she waited."]);
    expect(splitSentences("In this lesson you will explore three steps. 1. Assemble a team. 2. Find gaps.")).toEqual([
      "In this lesson you will explore three steps.", "1. Assemble a team.", "2. Find gaps.",
    ]);
    expect(splitSentences("Use plain words, e.g. names of groups. Then check.")).toEqual(["Use plain words, e.g. names of groups.", "Then check."]);
    expect(splitSentences("Version 2.5 is here. Decimals stay whole.")).toEqual(["Version 2.5 is here.", "Decimals stay whole."]);
  });
});

describe("sentences of a very long script", () => {
  /** The rule as it was first written, kept here to compare with: it joined list numbers by moving every later piece. */
  function firstWritten(script: string): string[] {
    const sentences: string[] = [];
    for (const paragraph of script.split(/\n\s*\n/)) {
      const text = paragraph.replace(/\s+/g, " ").trim();
      if (!text) continue;
      let start = 0;
      const pieces: string[] = [];
      const ends = /[.?!]["'\u201d\u2019)\]]*(?=\s)/g;
      for (let match = ends.exec(text); match; match = ends.exec(text)) {
        const end = match.index + match[0].length;
        const piece = text.slice(start, end).trim();
        if (/(?:^|\s)(?:e\.g|i\.e|etc|vs|Dr|Mr|Mrs|Ms|St|No|U\.S)\.$/i.test(piece)) continue;
        pieces.push(piece);
        start = end;
      }
      const rest = text.slice(start).trim();
      if (rest) pieces.push(rest);
      for (let i = 0; i < pieces.length; i++) {
        if (/^\(?\d{1,2}[.)]$/.test(pieces[i]) && i + 1 < pieces.length) {
          pieces[i + 1] = `${pieces[i]} ${pieces[i + 1]}`;
          pieces.splice(i, 1);
          i--;
        }
      }
      for (const piece of pieces) sentences.push(piece);
    }
    return sentences;
  }

  it("are the same sentences as before, for every mix of list numbers, short forms, quotes and blank lines", () => {
    const parts = ["1.", "2)", "(3)", "12.", "123.", "e.g.", "i.e.", "Dr.", "U.S.", "etc.", "No.", "xDr.", "Plan it.", "Ask why?", 'She said "yes."', "Stop!)", "word", "a", "\n\n", "\n", "  ", "3.5", "(4).", "1.\n\n", "Mrs.", "vs."];
    let seed = 20261223;
    const next = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 0x100000000;
    for (let round = 0; round < 3000; round++) {
      const script = Array.from({ length: 1 + Math.floor(next() * 14) }, () => parts[Math.floor(next() * parts.length)]).join(next() < 0.8 ? " " : "");
      expect(splitSentences(script), JSON.stringify(script)).toEqual(firstWritten(script));
    }
  });

  it("are found in the time a script that long takes to read, not in minutes", () => {
    // Each of these took many seconds, or stopped with an error, when later pieces were moved for every list number,
    // every sentence was handed over as an argument, and every short form made the script be read again from its start.
    const started = performance.now();
    expect(splitSentences("1. ".repeat(100_000))).toHaveLength(50_000);
    expect(splitSentences("a. ".repeat(130_000))).toHaveLength(130_000);
    expect(splitSentences(`${"e.g. ".repeat(60_000)}done.`)).toHaveLength(1);
    expect(splitSentences(`${"Dr. ".repeat(60_000)}Who?  Then stop.`)).toHaveLength(2);
    expect(performance.now() - started).toBeLessThan(4000);
  });
});

describe("captions made from a script", () => {
  it("starts a cue at each sentence, wraps at two lines of about 42 characters, and spreads time by characters", () => {
    const script = "Short one. This sentence is long enough that it needs to wrap onto a second line and then a third line as well.";
    const cues = captionsFromScript(script, 12);
    expect(cues.map(c => c.text)).toEqual([
      "Short one.",
      "This sentence is long enough that it needs\nto wrap onto a second line and then a",
      "third line as well.",
    ]);
    for (const cue of cues) for (const line of cue.text.split("\n")) expect(line.length).toBeLessThanOrEqual(CAPTION_LINE + 1);
    expect(cues[0].start).toBe(0);
    expect(cues.at(-1)!.end).toBe(12);
    for (let i = 1; i < cues.length; i++) expect(cues[i].start).toBe(cues[i - 1].end);
    // Longer cues get longer times.
    expect(cues[1].end - cues[1].start).toBeGreaterThan(cues[0].end - cues[0].start);
  });

  it("wraps words without breaking them", () => {
    expect(wrapWords("aaa bbb ccc", 7)).toEqual(["aaa bbb", "ccc"]);
    expect(spreadByCharacters([10, 30], 8)).toEqual([0, 2]);
  });
});

describe("WebVTT and SRT", () => {
  it("writes and reads WebVTT", () => {
    const cues = [{ start: 0, end: 1.5, text: "One." }, { start: 1.5, end: 65.25, text: "Two lines\nhere." }];
    const vtt = writeVtt(cues);
    expect(vtt).toBe("WEBVTT\n\n00:00:00.000 --> 00:00:01.500\nOne.\n\n00:00:01.500 --> 00:01:05.250\nTwo lines\nhere.\n");
    expect(readVtt(vtt)).toEqual(cues);
    expect(vttTime(3725.5)).toBe("01:02:05.500");
  });

  it("leaves out notes, styles, cue names, settings and tags", () => {
    const vtt = "\uFEFFWEBVTT - example\r\n\r\nNOTE a note\r\n\r\nSTYLE\r\n::cue { color: red }\r\n\r\nintro\r\n00:01.000 --> 00:02.500 align:start line:0\r\n<v Speaker>Hello &amp; welcome</v>\r\n";
    expect(readVtt(vtt)).toEqual([{ start: 1, end: 2.5, text: "Hello & welcome" }]);
  });

  it("refuses what is not WebVTT, and times it cannot read", () => {
    expect(() => readVtt("1\n00:00:01,000 --> 00:00:02,000\nHi")).toThrow(/first line must be WEBVTT/);
    expect(() => readVtt("WEBVTT\n\nabc --> def\nHi")).toThrow(/cannot be read/);
    expect(() => readVtt("WEBVTT\n\n00:00:03.000 --> 00:00:01.000\nHi")).toThrow(/ends before it starts/);
  });

  it("turns SRT into WebVTT", () => {
    const srt = "1\r\n00:00:01,000 --> 00:00:02,500\r\nHello.\r\n\r\n2\r\n00:00:02,500 --> 00:00:04,000\r\nTwo\r\nlines.\r\n";
    const vtt = srtToVtt(srt);
    expect(vtt).toBe("WEBVTT\n\n00:00:01.000 --> 00:00:02.500\nHello.\n\n00:00:02.500 --> 00:00:04.000\nTwo\nlines.\n");
    expect(readVtt(vtt)).toEqual([{ start: 1, end: 2.5, text: "Hello." }, { start: 2.5, end: 4, text: "Two\nlines." }]);
    expect(() => srtToVtt("nothing here")).toThrow(/No captions/);
  });
});

describe("sentence timing", () => {
  const sentences = ["First sentence here.", "Second sentence follows.", "Third and last."];

  it("starts each sentence with the cue holding its first words", () => {
    const cues = [{ start: 0, end: 2, text: "First sentence here." }, { start: 2, end: 3.5, text: "Second sentence" }, { start: 3.5, end: 5, text: "follows. Third and last." }];
    expect(sentenceStarts(sentences, cues, 5)).toEqual([0, 2, 3.5]);
  });

  it("spreads by characters when there are no cues, or a sentence is not found", () => {
    const spread = sentenceStarts(sentences, [], 10);
    expect(spread[0]).toBe(0);
    expect(spread[1]).toBeGreaterThan(0);
    const partly = sentenceStarts(sentences, [{ start: 0, end: 5, text: "First sentence here." }, { start: 7, end: 10, text: "Third and last." }], 10);
    expect(partly[0]).toBe(0);
    expect(partly[2]).toBe(7);
    expect(partly[1]).toBeGreaterThanOrEqual(0);
    expect(partly[1]).toBeLessThanOrEqual(7);
  });

  it("reads times as a person does", () => {
    expect(clockTime(65)).toBe("1:05");
    expect(clockTime(150.9)).toBe("2:30");
    expect(clockTime(3725)).toBe("1:02:05");
  });
});
