import { it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";

it("binds every structured parent reading view to the exact exported source", () => {
  const read = (name: string) => gunzipSync(readFileSync(new URL(`../data/kb/source/${name}`, import.meta.url))).toString("utf8");
  const docs = read("one-dsd-export.jsonl.gz").split("\n").filter(Boolean).map(line => JSON.parse(line));
  const byId = new Map(docs.map(doc => [doc.id, doc]));
  const snapshot = JSON.parse(read("course-parent-reading.json.gz"));
  expect(snapshot.entries).toHaveLength(653);
  for (const entry of snapshot.entries) {
    const source = byId.get(entry.legacyId);
    expect(source?.href).toBe(entry.href);
    expect(createHash("sha256").update(source.text).digest("hex")).toBe(entry.sourceSha256);
    expect(entry.body).not.toMatch(/(?:^|\s)\/images\//);
    expect(entry.body).not.toContain("Original instructional build");
    expect(entry.body.split("\n\n").length).toBeGreaterThan(3);
  }
});
