/**
 * Owner rule (2026-12-21): the statutory case management working group the program supports is never named by its
 * formal name or acronym in anything a reader sees. Imported records say "case management working group" instead.
 * Addresses (slugs, links and web addresses) are left as they are, so existing links keep working.
 */
export const WORKING_GROUP_NAME = /\bWaiver Case Management (?:Advisory )?Work(?:ing)? ?Group\b|\bCase Management Advisory Work(?:ing)? ?Group\b|\bW?CMAWG\b/gi;

/** Web addresses and site paths, which keep their spelling. */
const ADDRESS = /(?:https?:\/\/|\/)[^\s)"'\]]+/g;

/** True when readable text (not a web address) names the group by its formal name, a close variant or its acronym. */
export function namesWorkingGroup(text: string): boolean {
  return Boolean(text) && new RegExp(WORKING_GROUP_NAME.source, "i").test(text.replace(ADDRESS, " "));
}

/** Replaces the formal name with neutral wording, capitalized where it opens a sentence, a title part or a line. */
export function neutralWorkingGroupName(text: string): string {
  if (!namesWorkingGroup(text)) return text;
  return text.split(new RegExp(`(${ADDRESS.source})`, "g")).map((part, i) => i % 2 ? part
    : part.replace(new RegExp(WORKING_GROUP_NAME.source, "gi"), (_match, offset: number, whole: string) =>
      (offset === 0 && i === 0) || /(?:[.:·!?]\s*|\n\s*)$/.test(whole.slice(Math.max(0, offset - 3), offset))
        ? "Case management working group" : "case management working group")).join("");
}
