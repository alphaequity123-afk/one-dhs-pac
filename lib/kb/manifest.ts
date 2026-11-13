/** Block manifests: the contract every collection must meet before it loads. */
import { z } from "zod";
import { createHash } from "node:crypto";

export const LEVELS = ["foundational", "intermediate", "advanced"] as const;
/** Reference material that is not a lesson may carry no learning level. */
export const ITEM_LEVELS = [...LEVELS, "reference"] as const;
export const PRIORITIES = ["starting_point", "important", "enrichment", "reference", "retire_candidate"] as const;
export const ALIGNMENTS = ["aligns", "needs_revision", "miscellaneous", "reference"] as const;
export const LINK_KINDS = ["next_step", "role_variant_of", "supports", "related", "cites", "about_community", "overlaps"] as const;
const id = z.string().regex(/^[a-z0-9][a-z0-9-]*$/, "IDs use lowercase letters, digits and hyphens").max(120);

export const LinkSchema = z.object({ to: id, kind: z.enum(LINK_KINDS), note: z.string().max(600).optional() }).strict();
export const ItemSchema = z.object({
  id,
  legacy_id: z.string().max(200).optional(),
  kind: z.enum(["course", "deck", "book", "job_aid", "recording", "reference"]),
  title: z.string().min(1).max(300),
  level: z.enum(ITEM_LEVELS),
  topic: id,
  competency: id.nullable(),
  skill: z.string().max(200).nullable(),
  priority: z.enum(PRIORITIES),
  alignment: z.enum(ALIGNMENTS),
  sequence: z.number().int().positive(),
  all_job_families: z.boolean(),
  job_families: z.array(id),
  links: z.array(LinkSchema),
}).strict();
export const ManifestSchema = z.object({
  id,
  name: z.string().min(1).max(200),
  kind: z.enum(["courses", "decks", "books", "reference"]),
  version: z.number().int().positive(),
  owner: z.string().nullable(),
  review_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  sort: z.number().int(),
  items: z.array(ItemSchema).min(1),
}).strict();
export const TaxonomySchema = z.object({
  topics: z.array(z.object({ id, title: z.string(), outcome_area_id: z.string(), sort: z.number().int() }).strict()),
  competencies: z.array(z.object({ id, title: z.string(), definition: z.string(), skills: z.array(z.string()), sort: z.number().int() }).strict()),
  job_families: z.array(z.object({ id, title: z.string(), sort: z.number().int() }).strict()),
}).strict();
export type Manifest = z.infer<typeof ManifestSchema>;
export type Taxonomy = z.infer<typeof TaxonomySchema>;

export function manifestHash(manifest: Manifest): string {
  return createHash("sha256").update(JSON.stringify({ ...manifest, version: 0 })).digest("hex");
}

/**
 * Check a set of manifests against each other and the taxonomy. Returns every problem found, by block.
 * A block with a problem must not load. Blocks without problems are unaffected.
 */
export function validateManifests(manifests: Manifest[], taxonomy: Taxonomy): Map<string, string[]> {
  const problems = new Map<string, string[]>();
  const add = (block: string, message: string) => problems.set(block, [...(problems.get(block) ?? []), message]);
  const topics = new Set(taxonomy.topics.map(t => t.id));
  const competencies = new Set(taxonomy.competencies.map(c => c.id));
  const families = new Set(taxonomy.job_families.map(f => f.id));
  const owner = new Map<string, string>();
  const blockIds = new Set<string>();
  for (const m of manifests) {
    if (blockIds.has(m.id)) add(m.id, "Two blocks share this ID.");
    blockIds.add(m.id);
    for (const item of m.items) {
      const first = owner.get(item.id);
      if (first) add(m.id, `"${item.id}" is also in block "${first}". An item belongs to exactly one block.`);
      else owner.set(item.id, m.id);
    }
  }
  const inbound = new Set<string>();
  for (const m of manifests) for (const item of m.items) for (const link of item.links) inbound.add(link.to);
  for (const m of manifests) {
    const sequences = new Set<number>();
    for (const item of m.items) {
      if (item.level === "reference" && (item.kind === "course" || item.kind === "deck" || item.kind === "book")) add(m.id, `"${item.id}" needs a level: foundational, intermediate or advanced.`);
      if (!topics.has(item.topic)) add(m.id, `"${item.id}" names an unknown topic "${item.topic}".`);
      if (item.competency && !competencies.has(item.competency)) add(m.id, `"${item.id}" names an unknown competency "${item.competency}".`);
      if (!item.competency && m.id !== "miscellaneous") add(m.id, `"${item.id}" has no competency. Only the Miscellaneous block may hold such items.`);
      if (!item.all_job_families && item.job_families.length === 0) add(m.id, `"${item.id}" has no job family.`);
      for (const family of item.job_families) if (!families.has(family)) add(m.id, `"${item.id}" names an unknown job family "${family}".`);
      if (sequences.has(item.sequence)) add(m.id, `Two items share sequence ${item.sequence}.`);
      sequences.add(item.sequence);
      for (const link of item.links) {
        if (link.to === item.id) add(m.id, `"${item.id}" links to itself.`);
        else if (!owner.has(link.to)) add(m.id, `"${item.id}" links to "${link.to}", which is in no block.`);
      }
      if (item.links.length === 0 && !inbound.has(item.id)) add(m.id, `"${item.id}" is connected to nothing. No item may sit alone.`);
    }
  }
  return problems;
}
