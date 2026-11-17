import { ROLE_TERMS } from "@/lib/learning/paths";
import familyContexts from "@/data/workforce/functional-context.json";
import profiles from "@/data/workforce/occupational-context.json";
/** Broad cross-sector references apply only when the person expressly names a matching role. */
export function occupationalContext(question: string) {
  const words = question.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const haystack = ` ${words} `;
  return profiles.filter(p => p.terms.some(term => haystack.includes(` ${term} `))).slice(0, 2)
    .map(p => `Broad occupational comparison: ${p.role}. Possible functions: ${p.functions} Questions that may help: ${p.consultant_lens} Limit: ${p.boundary} Source: ${p.source}`).join("\n");
}

/** A named role or work term is a tentative signal, never proof of the reader's job. */
export function workFunctionSignals(question: string) {
  const haystack = ` ${question.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;
  return Object.entries(ROLE_TERMS)
    .filter(([, terms]) => terms.some(term => haystack.includes(` ${term.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `)))
    .slice(0, 2)
    .map(([id]) => {
      const context = familyContexts[id as keyof typeof familyContexts];
      return `Possible work context: ${context.functions} Boundary: ${context.boundary}`;
    }).join("\n");
}
