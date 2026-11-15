/** Media excerpts may share a legacy URL with a lesson. A URL alone is not a resource identity. */
export function courseReadingTarget<T extends { legacy_href: string; kind: string }>(
  rows: T[], href: string, role: "course" | "lesson",
): T {
  const kinds = role === "lesson" ? new Set(["lesson"]) : new Set(["course", "reading"]);
  const matches = rows.filter(row => row.legacy_href === href && kinds.has(row.kind));
  if (matches.length !== 1) throw new Error(`Expected one ${role} reading at ${href}; found ${matches.length}.`);
  return matches[0];
}
