import { createHash } from "node:crypto";

export type RecordedBinding = { legacyId: string; legacyHref: string; bodySha256: string };

/** Enforce source-text fidelity after all editorial overlays, even when a URL is shared. */
export function assertRecordedResourceFidelity(
  resources: Array<{ legacy_id: string; legacy_href: string; body: string }>,
  bindings: RecordedBinding[],
): void {
  const byId = new Map(resources.map(resource => [resource.legacy_id, resource]));
  for (const binding of bindings) {
    const resource = byId.get(binding.legacyId);
    if (!resource || resource.legacy_href !== binding.legacyHref) {
      throw new Error(`Protected transcript identity is missing or changed: ${binding.legacyId}`);
    }
    const digest = createHash("sha256").update(resource.body).digest("hex");
    if (digest !== binding.bodySha256) {
      throw new Error(`Protected transcript body changed: ${binding.legacyId}. An approved recording revision is required.`);
    }
  }
}
