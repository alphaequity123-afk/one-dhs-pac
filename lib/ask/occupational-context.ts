import profiles from "@/data/workforce/occupational-context.json";
/** Broad cross-sector references apply only when the person expressly names a matching role. */
export function occupationalContext(question: string) {
  const words = question.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const haystack = ` ${words} `;
  return profiles.filter(p => p.terms.some(term => haystack.includes(` ${term} `))).slice(0, 2)
    .map(p => `Broad occupational comparison: ${p.role}. Possible functions: ${p.functions} Questions that may help: ${p.consultant_lens} Limit: ${p.boundary} Source: ${p.source}`).join("\n");
}
