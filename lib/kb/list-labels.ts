/** Small wording helpers for lists of resources. Plain functions, shared by the Library, the areas and Your work. */

/** "1 resource", "12 resources", and nothing at all for zero: an empty count reads as unfinished. */
export function resourceCount(count: number | null | undefined): string {
  const n = Number(count ?? 0);
  if (!Number.isFinite(n) || n <= 0) return "";
  return n === 1 ? "1 resource" : `${n.toLocaleString("en-US")} resources`;
}

const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** A description is worth showing only when it says more than the title above it. */
export function descriptionBeyondTitle(title: string, description: string | null | undefined): string {
  const text = (description ?? "").trim();
  return text && plain(text) !== plain(title) ? text : "";
}
