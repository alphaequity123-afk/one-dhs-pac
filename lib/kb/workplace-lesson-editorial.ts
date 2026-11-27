import review from "../../data/editorial/workplace-lesson-editorial-revisions.json" with { type: "json" };
type Row = {slug: string; title: string; summary: string; body: string; kind?: string};
export const workplaceLessonEditorialReview = review;
/** Apply only exact, reviewed authored fields; stop if an owner has changed them. */
export function applyWorkplaceLessonEditorial<T extends Row>(rows: T[]): T[] {
 const bySlug = new Map(rows.map(row => [row.slug, row]));
 for (const edit of review.edits) {
  const row = bySlug.get(edit.slug);
  if (!row || row.kind !== "lesson") throw new Error(`Missing reviewed lesson: ${edit.slug}`);
  const before = edit.before as Partial<Row>, after = edit.after as Partial<Row>;
  for (const key of Object.keys(after) as Array<"title" | "summary" | "body">) {
   if (row[key] !== before[key] && row[key] !== after[key]) throw new Error(`Reviewed lesson changed: ${edit.slug} (${key})`);
  }
  bySlug.set(edit.slug, {...row, ...after});
 }
 return rows.map(row => bySlug.get(row.slug)!);
}
