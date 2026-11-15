import { createHash } from "node:crypto";
import type { ImportResource } from "../../scripts/kb/build-import.ts";

export type EditorialRevision = {
  slug: string; beforeSha256: string; title: string; summary: string; body: string;
  review: { status: "accepted"; date: string; method: string };
};
export function editorialSourceHash(resource: Pick<ImportResource, "title" | "summary" | "body">): string {
  return createHash("sha256").update(JSON.stringify([resource.title, resource.summary, resource.body])).digest("hex");
}

/** A reviewed revision may replace prose only, and only on the exact source it was reviewed against. */
export function applyEditorialRevisions(resources: ImportResource[], revisions: EditorialRevision[]): ImportResource[] {
  const bySlug = new Map<string, EditorialRevision>();
  for (const revision of revisions) {
    if (bySlug.has(revision.slug)) throw new Error(`Duplicate editorial revision: ${revision.slug}`);
    if (revision.review.status !== "accepted") throw new Error(`Unreviewed editorial revision: ${revision.slug}`);
    bySlug.set(revision.slug, revision);
  }
  return resources.map(resource => {
    const revision = bySlug.get(resource.slug);
    if (!revision) return resource;
    if (editorialSourceHash(resource) !== revision.beforeSha256) throw new Error(`Editorial source changed for ${resource.slug}; review the current version before importing.`);
    return { ...resource, title: revision.title, summary: revision.summary, body: revision.body };
  });
}
