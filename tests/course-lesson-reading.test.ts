import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { describe, it, expect } from "vitest";

type Entry = { legacyId: string; href: string; sourceSha256: string; body: string };
const snapshot = JSON.parse(gunzipSync(readFileSync("data/kb/source/course-lesson-reading.json.gz")).toString("utf8")) as { entries: Entry[] };
const docs = gunzipSync(readFileSync("data/kb/source/one-dsd-export.jsonl.gz")).toString("utf8").split("\n").filter(Boolean).map(line => JSON.parse(line));
const byId = new Map(docs.map(doc => [doc.id, doc]));
describe("structured lesson reading views", () => {
  it("binds every retained source lesson to the original exported text", () => {
    expect(snapshot.entries).toHaveLength(3838);
    expect(new Set(snapshot.entries.map(e => e.legacyId)).size).toBe(3838);
    for (const entry of snapshot.entries) {
      const source = byId.get(entry.legacyId);
      expect(source.type).toBe("course_lesson");
      expect(entry.href).toBe(source.href);
      expect(entry.sourceSha256).toBe(createHash("sha256").update(source.text).digest("hex"));
      expect(entry.body).not.toMatch(/\/images\/[^\s]+\.(jpg|png)/);
    }
  });
  it("distinguishes answer choices from the answer review and explanatory feedback", () => {
    const body = snapshot.entries.find(e => e.href.endsWith("/cultural-humility-vs-checklist/hu-both"))!.body;
    expect(body).toContain("Option 1:");
    expect(body).toContain("Answer review");
    expect(body).toContain("Correct response:");
    expect(body).toContain("Feedback for another response");
    expect(body).toContain("Practice situation");
  });
  it("preserves sorting answers with category labels", () => {
    const entry = snapshot.entries.find(e => e.body.includes("Items to categorize"))!;
    expect(entry.body).toContain("Available categories");
    expect(entry.body).toContain("Category:");
  });
});
