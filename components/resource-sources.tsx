import type { ResourceReference } from "@/lib/kb/resource-references";

/** Native disclosure works with keyboard navigation and without client JavaScript. */
export function ResourceSources({ references, id }: { references: ResourceReference[]; id?: string }) {
  if (!references.length) return null;
  return <details id={id} className="reading transcript">
    <summary>Sources and further reading ({references.length})</summary>
    <p>These sources can help you decide how the guidance fits your work. The examples and reflection questions were written for practice. You can find the original findings in the publications below.</p>
    <ul className="source-list">{references.map((source, index) => <li key={`${source.href ?? source.title}-${index}`}>
      {source.href ? <a href={source.href} rel="noreferrer">{source.title}</a> : source.title}
      <p className="meta">{source.note}</p>
    </li>)}</ul>
  </details>;
}
