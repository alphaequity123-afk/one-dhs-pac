import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import { assertRecordedResourceFidelity } from "../lib/kb/recorded-fidelity";
import bindings from "../data/editorial/protected-recorded-resources.json";

const transcript = { legacy_id: "spoken", legacy_href: "/shared", body: "The exact recorded words." };
const binding = { legacyId: transcript.legacy_id, legacyHref: transcript.legacy_href,
  bodySha256: createHash("sha256").update(transcript.body).digest("hex") };

it("allows independent reading changes while preserving the transcript sharing its URL", () => {
  expect(() => assertRecordedResourceFidelity([transcript, { ...transcript, legacy_id: "lesson", body: "Revised teaching." }], [binding])).not.toThrow();
});
it("rejects a changed, missing or misbound transcript", () => {
  expect(() => assertRecordedResourceFidelity([{ ...transcript, body: "Revised teaching." }], [binding])).toThrow("body changed");
  expect(() => assertRecordedResourceFidelity([], [binding])).toThrow("identity");
  expect(() => assertRecordedResourceFidelity([{ ...transcript, legacy_href: "/other" }], [binding])).toThrow("identity");
});
it("also protects the explicitly identified curriculum transcript records", () => {
  expect(bindings.entries).toHaveLength(232);
  expect(bindings.entries.filter(b => b.legacyId.startsWith("curriculum-"))).toHaveLength(24);
  expect(new Set(bindings.entries.map(b => b.legacyId)).size).toBe(232);
});
