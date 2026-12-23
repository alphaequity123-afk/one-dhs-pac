import { readFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { carriesReviewDate, withoutReviewDates } from "../lib/kb/review-dates";

/** Owner rule, December 23, 2026: nothing a reader sees says when a resource, or a source it uses, was last checked. */
const near = (text: string) => { const clean = withoutReviewDates(text); let i = 0; while (i < text.length && text[i] === clean[i]) i++; return text.slice(Math.max(0, i - 60), i + 80); };
function strings(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") out.push(value);
  else if (value && typeof value === "object") for (const item of Object.values(value)) strings(item, out);
  return out;
}

describe("no review dates", () => {
  it("removes the date of a check and keeps the fact", () => {
    expect(withoutReviewDates("Its website did not load when checked on November 5, 2026. Status: could not confirm open.")).toBe("Its website did not load when checked. Status: could not confirm open.");
    expect(withoutReviewDates("Current HHS regulation checked November 16, 2026. Read with the final rule.")).toBe("Current HHS regulation. Read with the final rule.");
    expect(withoutReviewDates("As reviewed on November 16, 2026, the office describes a draft.")).toBe("The office describes a draft.");
    expect(withoutReviewDates("Siam Media\nThai-language news.\n2026-10-30\nNext record\n2026-10-30")).toBe("Siam Media\nThai-language news.\nNext record");
    expect(withoutReviewDates("A cut summary.\n2026-1", { cut: true })).toBe("A cut summary.");
  });
  it("leaves facts of the content and other organizations' own dates", () => {
    for (const text of [
      "The rule took effect on July 24, 2026.", "As of October 2026, no court has granted relief.", "About 35,000 people were under guardianship as of May 2024.",
      "The Community-Based Services Manual page (reviewed September 12, 2025) says the waivers", "The United Way 211 listing, last verified November 20, 2025, lists counseling.",
      "Effective: 2023-08-01.\nLast updated: 2025-06-03.\nSource: Subminimum wage report, 2025-06-03. https://example.org", "Dates: 2026-06-19 (confirmed)",
      "Asian grocery, opened March 13, 2017, selling Thai foods.", "Name the next review and the people responsible.",
    ]) { expect(withoutReviewDates(text)).toBe(text); expect(carriesReviewDate(text)).toBe(false); }
  });

  it("the built library carries none", () => {
    const found: string[] = [];
    for (const line of readFileSync("data/kb/resources.jsonl", "utf8").split("\n")) {
      if (!line) continue;
      const row = JSON.parse(line) as Record<string, string | null>;
      for (const field of ["title", "summary", "body", "source_name"]) if (row[field] && carriesReviewDate(row[field])) found.push(`${row.slug} ${field}: ${near(row[field])}`);
    }
    expect(found).toEqual([]);
  });
  it("the lesson pages and the shorter versions of a reading carry none", () => {
    const found: string[] = [];
    for (const folder of ["data/rise", "data/depth"]) for (const name of readdirSync(folder)) {
      for (const text of strings(JSON.parse(readFileSync(`${folder}/${name}`, "utf8")))) if (carriesReviewDate(text)) found.push(`${name}: ${near(text)}`);
    }
    expect(found).toEqual([]);
  });
  it("pages, their data and the public files carry none", () => {
    const files = execFileSync("git", ["ls-files", "app", "components", "lib", "browser", "public", "public-dhs", "data"], { encoding: "utf8", maxBuffer: 1e8 }).split("\n")
      // Editorial records and authoring sources are never served; the rule's own file names the wording it removes.
      .filter(file => /\.(?:tsx?|js|json|html|vtt|srt|txt)$/.test(file) && !/^data\/(?:editorial|depth|media|workforce|trainings\/(?:sources|work|drafts))\/|^lib\/slides\/|^lib\/kb\/review-dates\.ts$/.test(file));
    const found: string[] = [];
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      // A date standing alone in a data file is a field, such as an event's day; only wording is checked there.
      const parts = file.endsWith(".json") ? (() => { try { return strings(JSON.parse(text)).filter(value => !/^20\d\d-\d\d-\d\d$/.test(value)); } catch { return text.split("\n"); } })() : text.split("\n");
      for (const part of parts) if (carriesReviewDate(part) && !/^\s*(?:\*|\/\/|\/\*)/.test(part)) found.push(`${file}: ${near(part)}`);
    }
    expect(found).toEqual([]);
    expect(readFileSync("app/dhs-updates/page.tsx", "utf8")).not.toMatch(/checked/i);
    expect(readFileSync("data/manual-companion/catalog.json", "utf8")).not.toMatch(/checkedOn/i);
    const providers = JSON.parse(readFileSync("data/community-outreach/providers.json", "utf8")) as { categories: Array<{ entries: Array<{ source: { date: string } }> }> };
    expect(providers.categories.flatMap(category => category.entries).filter(entry => /^\d{4}-\d\d-\d\d$/.test(entry.source.date) && entry.source.date >= "2026-10").length).toBe(0);
  });

  it("no slide course says when it was reviewed, or when to review it again", () => {
    const found: string[] = [];
    for (const name of readdirSync("docs/slide-courses").filter(file => file.endsWith(".slides.json")))
      for (const text of strings(JSON.parse(readFileSync(`docs/slide-courses/${name}`, "utf8")))) if (carriesReviewDate(text)) found.push(`${name}: ${near(text)}`);
    expect(found).toEqual([]);
  });
});
