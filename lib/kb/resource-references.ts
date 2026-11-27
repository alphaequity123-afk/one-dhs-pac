import { repairSourceLinks, repairedSourceUrl } from "./external-link-repairs";

export type ResourceReference = { title: string; href?: string; note: string };
type ReferenceInput = { body?: string; source_url?: string | null; source_name?: string | null };

/** Preserve supplied attribution. A link alone is neither evidence nor a source-type classification. */
export function resourceReferences(resource: ReferenceInput, citations: string[] = []): ResourceReference[] {
  const references: ResourceReference[] = [];
  const seen = new Set<string>();
  function add(raw: string, note: string, explicitUrl?: string | null) {
    const title = repairSourceLinks(raw).trim();
    if (!title) return;
    const urls = explicitUrl ? [explicitUrl] : [...(title.match(/https?:\/\/[^\s<>"']+/g) ?? []), ...Array.from(title.matchAll(/\]\((\/r\/[a-z0-9-]+)\)/gi), match => match[1])];
    const destinations = urls.map(url => url.replace(/[.,;!]+$/, "").replace(/\)+$/, match => {
      const opens = (url.match(/\(/g) ?? []).length;
      const closes = (url.match(/\)/g) ?? []).length;
      return match.slice(0, Math.max(0, match.length - Math.max(0, closes - opens)));
    })).map(repairedSourceUrl).filter((url): url is string => !!url && (/^https?:\/\//i.test(url) || /^\/r\/[a-z0-9-]+$/i.test(url)));
    for (const href of destinations.length ? destinations : [undefined]) {
      const key = `${href ?? ""}::${title}`;
      if (seen.has(key)) continue;
      seen.add(key);
      references.push({ title, ...(href ? { href } : {}), note });
    }
  }
  if (resource.source_name || resource.source_url) add(resource.source_name || resource.source_url || "", "Original source supplied with this resource", resource.source_url);
  for (const citation of citations) add(citation, "Course reference supplied with the program material");
  let group: string | null = null;
  for (const raw of (resource.body ?? "").split(/\r?\n/)) {
    const line = raw.trim();
    const label = line.replace(/^#{1,6}\s*/, "").replace(/^\*\*|\*\*$/g, "").replace(/:$/, "").trim();
    if (/^publication details$/i.test(label)) { group = "Publication information supplied with this reading"; continue; }
    if (/^sources and further reading$/i.test(label)) { group = "Sources and further reading supplied with this resource"; continue; }
    if (/^(sources?|references?|citations?|bibliography)$/i.test(label)) { group = "Reference supplied in the resource"; continue; }
    if (/^(further reading|recommended reading|additional reading|additional resources)$/i.test(label)) { group = "Further reading"; continue; }
    if (/^#{1,6}\s/.test(line)) { group = null; continue; }
    if (/^(questions?( for reflection)?|reflection|practice|application to the work|key points|overview|detailed summary|next steps|help improve this resource)$/i.test(label)) { group = null; continue; }
    // Only explicit destinations are extracted from a body source section.
    // Unlinked reflection questions, introductory prose and navigation are not citations.
    if (/^(what|how|why|would|could|should|can|which|do|does)\b.*\?$/i.test(line)) continue;
    const referenceLine = /https?:\/\/|\]\(\/r\/[a-z0-9-]+\)/i.test(line);
    if (group && line && (referenceLine || group === "Reference supplied in the resource" || group === "Further reading")) add(line.replace(/^[-*â€¢]\s+|^\d+[.)]\s+/, ""), group);
  }
  return references;
}
