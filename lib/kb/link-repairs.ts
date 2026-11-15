import type { ImportResource } from "../../scripts/kb/build-import.ts";

export type LinkRepair = { before: string; after: string; review: { status: string; date: string; evidence: string } };

/**
 * Replace outside addresses that no longer work with their confirmed current address.
 * Only exact, accepted https replacements are applied, to the reading text and the page's source link.
 */
export function applyLinkRepairs(resources: ImportResource[], repairs: LinkRepair[]): { resources: ImportResource[]; replaced: Record<string, number> } {
  const replaced: Record<string, number> = {};
  const seen = new Set<string>();
  for (const repair of repairs) {
    const after = new URL(repair.after);
    if (repair.review.status !== "accepted" || !repair.review.evidence.trim()) throw new Error(`Unreviewed link repair: ${repair.before}`);
    if (after.protocol !== "https:" || after.username || after.password || !/^https?:\/\//.test(repair.before)) throw new Error(`Unsafe link repair: ${repair.before}`);
    if (seen.has(repair.before) || repair.before === repair.after) throw new Error(`Duplicate or empty link repair: ${repair.before}`);
    seen.add(repair.before);
    replaced[repair.before] = 0;
  }
  const fix = (text: string) => repairs.reduce((value, repair) => {
    const parts = value.split(repair.before);
    if (parts.length > 1) replaced[repair.before] += parts.length - 1;
    return parts.join(repair.after);
  }, text);
  return {
    replaced,
    resources: resources.map(resource => {
      const body = fix(resource.body), summary = fix(resource.summary);
      const source = resource.source_url ? fix(resource.source_url) : resource.source_url;
      return body === resource.body && summary === resource.summary && source === resource.source_url ? resource : { ...resource, body, summary, source_url: source };
    }),
  };
}
