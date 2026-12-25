import policy from "../../data/editorial/external-link-repairs.json";
import { unitId } from "../unit";

/** The reviewed repairs this application applies. An entry marked with a unit is applied by that application only. */
export const SOURCE_REPAIRS = policy.redirects.filter(entry => !entry.unit || entry.unit === unitId());

function key(raw: string): string {
  try { const url = new URL(raw); url.hash = ""; return url.href.replace(/\/$/, ""); }
  catch { return raw; }
}
const redirects = new Map(SOURCE_REPAIRS.map(entry => [key(entry.from), entry.to]));
const unavailable = new Set(policy.unavailable.map(key));

/** Reviewed destinations only. Unknown URLs and original publication wording stay intact. */
export function repairedSourceUrl(raw: string | null): string | null {
  if (!raw) return raw;
  const replacement = redirects.get(key(raw));
  if (replacement) { const url = new URL(replacement); url.hash = new URL(raw).hash || url.hash; return url.href; }
  return unavailable.has(key(raw)) ? null : raw;
}

/** Presentation overlay shared by readings, downloads and Ask; original database text is retained. */
export function repairSourceLinks(text: string): string {
  // Remove only a retired Markdown destination, retaining its attribution label.
  const markdown = text.replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g,
    (whole, label: string, href: string) => repairedSourceUrl(href) === null ? label : whole);
  return markdown.replace(/https?:\/\/[^\s<>"']+/g, token => {
    let url = token.replace(/[.,;!]+$/, "");
    for (const [open, close] of [["(", ")"], ["[", "]"]]) {
      while (url.endsWith(close) && url.split(close).length > url.split(open).length) url = url.slice(0, -1);
    }
    const destination = repairedSourceUrl(url);
    return (destination ?? "[historical source]") + token.slice(url.length);
  });
}

export function repairResourceSources<T extends { body: string; source_url: string | null }>(resource: T): T {
  return { ...resource, body: repairSourceLinks(resource.body), source_url: repairedSourceUrl(resource.source_url) };
}
