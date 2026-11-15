import { createHash } from "node:crypto";

type SourceDocument = { id: string; href: string; title: string; summary: string; text: string };
export type SourceRevision = {
  legacyId: string; href: string; sourceSha256: string;
  changes: Array<{ field: "text" | "summary"; before: string; after: string }>;
  sourceAdditions?: Array<{ label: string; href: string; note: string; review: { status: string; evidence: string } }>;
};

/** Apply reviewed canonical-source fields to their exact exported record, preserving all source metadata. */
export function applySourceRevisions<T extends SourceDocument>(docs: T[], entries: SourceRevision[]): T[] {
  const byId = new Map(entries.map(entry => [entry.legacyId, entry]));
  if (byId.size !== entries.length) throw new Error("Duplicate source revision");
  const found = new Set<string>();
  const result = docs.map(doc => {
    const entry = byId.get(doc.id);
    if (!entry) return doc;
    found.add(doc.id);
    const hash = createHash("sha256").update(JSON.stringify([doc.title, doc.summary, doc.text])).digest("hex");
    if (entry.href !== doc.href || hash !== entry.sourceSha256) throw new Error(`Source editorial conflict: ${doc.id}`);
    const revised = { ...doc };
    for (const change of entry.changes) {
      const value = revised[change.field];
      if (!change.before || value.split(change.before).length !== 2) throw new Error(`Source field is missing or ambiguous: ${doc.id}`);
      revised[change.field] = value.replace(change.before, () => change.after);
    }
    for (const source of entry.sourceAdditions ?? []) {
      const url = new URL(source.href);
      if (source.review.status !== "accepted" || !source.review.evidence.trim()
        || url.protocol !== "https:" || url.username || url.password) throw new Error(`Unreviewed source addition: ${doc.id}`);
      if (!revised.text.includes(source.href)) {
        revised.text += `\n\nAdditional source\n\n${source.label}\n\n${source.href}\n\n${source.note}`;
      }
    }
    return revised;
  });
  for (const entry of entries) if (!found.has(entry.legacyId)) throw new Error(`Source record is missing: ${entry.legacyId}`);
  return result;
}
