import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import bundle from "../data/editorial/source-field-revisions.json";
import proof from "../data/editorial/reviews/community-twenty-source-proof.json";
import additionalProof from "../data/editorial/reviews/additional-section-source-proof.json";

const docs = gunzipSync(readFileSync("data/kb/source/one-dsd-export.jsonl.gz")).toString("utf8").split("\n").filter(Boolean).map(line => JSON.parse(line));
it("reconstructs every accepted complete section from changed and unchanged legacy chunks", () => {
  expect(proof.records).toHaveLength(16);
  expect(additionalProof.records).toHaveLength(3);
  for (const record of [...proof.records, ...additionalProof.records]) {
    const body = record.allChunkIds.map(id => {
      const original = docs.find(d => d.id === id);
      expect(original).toBeTruthy();
      let text = original.text;
      for (const change of bundle.entries.find(e => e.legacyId === id)?.changes ?? []) {
        if (change.field !== "text") continue;
        expect(text.split(change.before)).toHaveLength(2);
        text = text.replace(change.before, () => change.after);
      }
      return text;
    }).join(" ").replace(/\s+/g, " ").trim();
    expect(createHash("sha256").update(body).digest("hex")).toBe(record.expectedNormalizedBodySha256);
  }
});

it("keeps source-field prose corrections out of recorded transcript bodies", () => {
  for (const entry of bundle.entries) {
    const original = docs.find(d => d.id === entry.legacyId);
    if (entry.changes.some(c => c.field === "text")) expect(original.type).not.toBe("public_media_transcript");
  }
});

