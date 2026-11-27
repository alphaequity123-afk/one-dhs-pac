import review from "../../data/editorial/workplace-editorial-revisions.json" with { type: "json" };

type Row = { slug: string; title: string; summary: string; body: string; status: string; kind?: string; parent_slug?: string | null };
export const workplaceEditorialReview = review;
/** Exact reviewed fields only. A changed source requires review, never an automatic overwrite. */
export function applyWorkplaceEditorial<T extends Row>(rows: T[]): T[] {
  const bySlug = new Map(rows.map(row => [row.slug, row]));
  for (const entry of review.edits) {
    const row = bySlug.get(entry.slug);
    if (!row) throw new Error(`Missing Workplace review source: ${entry.slug}`);
    const after = entry.after as Partial<Pick<Row, "title" | "summary" | "body">>;
    const before = entry.before as Partial<Pick<Row, "title" | "summary" | "body">>;
    for (const key of Object.keys(after) as Array<"title" | "summary" | "body">) {
      if (row[key] !== before[key] && row[key] !== after[key]) throw new Error(`Workplace review source changed: ${entry.slug} (${key})`);
    }
    bySlug.set(entry.slug, { ...row, ...after });
  }
  const group = review.transcriptGroup;
  if (group.members.map(member => member.body).join(" ") !== group.body) throw new Error("Workplace transcript source order changed.");
  for (const member of group.members) {
    const row = bySlug.get(member.slug);
    if (!row || row.parent_slug !== group.parentSlug || row.kind !== "transcript") throw new Error(`Missing or reparented Workplace transcript: ${member.slug}`);
    const canonical = member.slug === group.canonicalSlug;
    if (row.body !== member.body && !(canonical && row.body === group.body)) throw new Error(`Workplace transcript changed: ${member.slug}`);
    if ((row.title !== member.title && !(canonical && row.title === group.title)) || (row.summary !== member.summary && !(canonical && row.summary === group.summary))) throw new Error(`Workplace transcript metadata changed: ${member.slug}`);
    bySlug.set(member.slug, canonical ? { ...row, title: group.title, summary: group.summary, body: group.body } : { ...row, status: "archived" });
  }
  return rows.map(row => bySlug.get(row.slug)!);
}
