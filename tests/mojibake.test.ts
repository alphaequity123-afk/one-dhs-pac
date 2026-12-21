import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { mojibakeRuns, repairMojibake } from "../lib/kb/mojibake";
import { COLLECTION_DESCRIPTIONS } from "../lib/kb/library-groups";

const root = fileURLToPath(new URL("../", import.meta.url));
// Built from code points so this file never holds the broken sequences it looks for.
const brokenApostrophe = String.fromCodePoint(0xe2, 0x20ac, 0x2122);
const brokenOpenQuote = String.fromCodePoint(0xe2, 0x20ac, 0x153);
const brokenCloseQuote = String.fromCodePoint(0xe2, 0x20ac, 0x9d);
const brokenAccent = String.fromCodePoint(0xc3, 0xa9);
const brokenMiddleDot = String.fromCodePoint(0xc2, 0xb7);

const TEXT = /\.(?:tsx?|mts|mjs|cjs|jsx?|css|json|jsonl|md|txt|html|vtt|srt|csv|svg|sql)$/;
function textFiles(directory: string): string[] {
  return readdirSync(directory).flatMap(name => {
    const path = join(directory, name);
    return statSync(path).isDirectory() ? textFiles(path) : TEXT.test(name) ? [path] : [];
  });
}

describe("wrongly decoded characters", () => {
  it("recognises and repairs the usual sequences", () => {
    expect(mojibakeRuns(`the program${brokenApostrophe}s purpose`)).toEqual([brokenApostrophe]);
    expect(repairMojibake(`the program${brokenApostrophe}s purpose`)).toBe("the program’s purpose");
    expect(repairMojibake(`${brokenOpenQuote}Caf${brokenAccent}${brokenCloseQuote} Home ${brokenMiddleDot} Learn`)).toBe("“Café” Home · Learn");
    expect(mojibakeRuns("a\uFFFDb")).toEqual(["\uFFFD"]);
  });
  it("leaves correct text in any language alone", () => {
    for (const sample of ["naïve café – “quoted” · done", "Tết Nguyên Đán", "Año Nuevo", "Hmoob · Soomaali · ኦሮሞ", "Größe 5 € ™", "â la carte"]) {
      expect(mojibakeRuns(sample)).toEqual([]);
      expect(repairMojibake(sample)).toBe(sample);
    }
  });
  it("is absent from the Library group descriptions", () => {
    expect(Object.values(COLLECTION_DESCRIPTIONS).flatMap(mojibakeRuns)).toEqual([]);
    expect(COLLECTION_DESCRIPTIONS["program-foundation"]).toContain("program’s purpose");
  });
  it("is absent from every source and data file in app, components, lib and data", () => {
    const found: string[] = [];
    for (const directory of ["app", "components", "lib", "data"]) {
      for (const path of textFiles(join(root, directory))) {
        const runs = mojibakeRuns(readFileSync(path, "utf8"));
        if (runs.length) found.push(`${relative(root, path)}: ${[...new Set(runs)].map(run => [...run].map(character => `U+${character.codePointAt(0)!.toString(16).toUpperCase()}`).join(" ")).join(", ")}`);
      }
    }
    expect(found).toEqual([]);
  }, 60_000);
});
