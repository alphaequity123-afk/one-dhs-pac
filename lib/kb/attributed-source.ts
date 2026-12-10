/** Use only an unambiguous address on a policy summary's explicitly attributed Source line. */
export function attributedPolicySource(kind: string | undefined, body: string): string | null {
  if (kind !== "dsd_policy") return null;
  const lines = body.split(/\r?\n/).filter(line => /^Source:\s*/i.test(line));
  const links = lines.flatMap(line => line.match(/https?:\/\/[^\s<>"']+/g) ?? []);
  const unique = [...new Set(links.map(link => link.replace(/[.,;]+$/, "")))];
  if (unique.length !== 1) return null;
  try {
    const url = new URL(unique[0]);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}
