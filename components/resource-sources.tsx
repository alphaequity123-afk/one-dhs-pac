import type { ResourceReference } from "@/lib/kb/resource-references";

/** Native disclosure works with keyboard navigation and without client JavaScript. */
export function ResourceSources({ references, id }: { references: ResourceReference[]; id?: string }) {
  if (!references.length) return null;
  return <details id={id} className="reading transcript">
    <summary>Sources and further reading ({references.length})</summary>
    <p>Explore the original context and guidance. References and further reading are identified as supplied; program examples and reflection prompts are not findings from these publications.</p>
    <ul className="source-list">{references.map((source, index) => <li key={`${source.href ?? source.title}-${index}`}>
      {source.href ? <a href={source.href} rel="noreferrer">{source.title}</a> : source.title}
      <p className="meta">{source.note}</p>
    </li>)}</ul>
  </details>;
}
