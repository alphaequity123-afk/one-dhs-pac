import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, it, expect } from "vitest";
import { applySourceRevisions, type SourceRevision } from "../lib/kb/source-editorial";
import bundle from "../data/editorial/source-field-revisions.json";

const docs = gunzipSync(readFileSync("data/kb/source/one-dsd-export.jsonl.gz")).toString("utf8").split("\n").filter(Boolean).map(line => JSON.parse(line));
const entries = bundle.entries as SourceRevision[];
describe("reviewed community source fields", () => {
  it("maps accepted edits to 152 exact source records without changing attribution", () => {
    const revised = applySourceRevisions(docs, entries);
    expect(entries).toHaveLength(152);
    for (const entry of entries) {
      const before = docs.find(d => d.id === entry.legacyId);
      const after = revised.find(d => d.id === entry.legacyId);
      expect(after.publicResearchSources).toEqual(before.publicResearchSources);
      expect(after.href).toBe(before.href);
      for (const change of entry.changes) expect(after[change.field]).toContain(change.after);
      for (const source of entry.sourceAdditions ?? []) expect(after.text).toContain(source.href);
    }
  });
  it("rejects source drift and missing records", () => {
    expect(() => applySourceRevisions(docs.map(d => d.id === entries[0].legacyId ? { ...d, text: "Later text" } : d), entries)).toThrow("conflict");
    expect(() => applySourceRevisions([], entries)).toThrow("missing");
  });
});

