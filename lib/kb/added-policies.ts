/**
 * Policy summaries written after the One DSD export (one-codebase plan, step 4). The Community Outreach and Engagement
 * pages list 282 policy summaries (data/community-outreach/policies.json); the export holds 274 of them. Each one the
 * export lacks becomes a library record in the same form as the exported summaries, so its page and its old address
 * (/community-outreach/policies/<id>) open /r/<slug> like the others. The text is the policy file's own, unchanged;
 * the owner's wording rules are applied by the import afterwards, as for every record.
 */
import { slugify } from "./text.ts";

export type OutreachPolicy = {
  id: string; title: string; programs: string[]; appliesTo: string[]; summary: string; requires: string[]; equityCheck: string[];
  effective: string; lastUpdated: string; source: { title: string; url: string; date: string };
};

export type AddedPolicyResource = {
  slug: string; legacy_id: string; legacy_href: string; kind: "dsd_policy"; title: string; summary: string; body: string;
  collection_id: string; collection_title: string; parent_slug: null; position: 0; tier: "reference"; outcome_area_id: "disability-inclusion";
  audience: string[]; source_url: null; source_name: null; status: "published"; links: [];
};

export const policyLegacyHref = (id: string) => `/community-outreach/policies/${id}`;

const sentence = (text: string) => /[.!?)"”’]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`;

/** The reading text, laid out line by line as the exported policy summaries are. */
export function policyBody(policy: OutreachPolicy): string {
  const lines = [sentence(policy.title), policy.summary.trim()];
  if (policy.programs.length) lines.push(`Programs: ${policy.programs.join(", ")}.`);
  if (policy.appliesTo.length) lines.push(`Applies to: ${policy.appliesTo.join(", ")}.`);
  if (policy.requires.length) lines.push(`What it requires: ${policy.requires.map(sentence).join(" ")}`);
  if (policy.equityCheck.length) lines.push(`What to check for equity: ${policy.equityCheck.map(sentence).join(" ")}`);
  if (policy.effective) lines.push(`Effective: ${policy.effective}.`);
  if (policy.lastUpdated) lines.push(`Last updated: ${policy.lastUpdated}.`);
  lines.push(`Source: ${policy.source.title}${policy.source.date ? `, ${policy.source.date}` : ""}. ${policy.source.url}`.trim());
  return lines.join("\n");
}

/** A record for each policy no existing record carries, with a slug no existing record uses. */
export function addedPolicyResources(policies: OutreachPolicy[], existing: Array<{ slug: string; legacy_href: string | null }>): AddedPolicyResource[] {
  const hrefs = new Set(existing.map(resource => resource.legacy_href));
  const slugs = new Set(existing.map(resource => resource.slug));
  const added: AddedPolicyResource[] = [];
  for (const policy of policies) {
    if (hrefs.has(policyLegacyHref(policy.id))) continue;
    const title = `${policy.title} (policy summary)`;
    const base = slugify(title);
    let slug = base, n = 2;
    while (slugs.has(slug)) slug = `${base}-${n++}`;
    slugs.add(slug);
    added.push({
      slug, legacy_id: `community-outreach-policy:${policy.id}`, legacy_href: policyLegacyHref(policy.id), kind: "dsd_policy", title,
      summary: policy.summary.trim().slice(0, 1200), body: policyBody(policy),
      collection_id: "disability-services-policies", collection_title: "Disability services policies", parent_slug: null, position: 0,
      tier: "reference", outcome_area_id: "disability-inclusion", audience: [], source_url: null, source_name: null, status: "published", links: [],
    });
  }
  return added;
}
