import Link from "next/link";
import {catalogChoices, courseDecision, relatedModules, relatedReadings, shortcut} from "@/lib/learning/course-organization";

export function CatalogChoices({choices, searching}: {
  choices: ReturnType<typeof catalogChoices>;
  searching: boolean;
}) {
  const {groups, readings, modules} = choices;
  return <>
    {modules.length > 0 && <details className="transcript" open={modules.length <= 6}>
      <summary>Matching modules ({modules.length})</summary>
      <ul>{modules.map(item => <li key={item.slug}>
        <Link prefetch={false} href={"/r/" + item.slug}>{item.title}</Link> · {item.name}
      </li>)}</ul>
    </details>}
    {groups.size > 0 && <details className="transcript" open={searching}>
      <summary>Learning pathways and role examples</summary>
      {Array.from(groups, ([group, items]) => <details key={group} open={searching && groups.size === 1}>
        <summary>{group}</summary>
        {group === "Leadership styles and equity" && <p>
          <Link href="/learn/leadership?full=1#style-courses">Compare leadership styles</Link> and consider how a decision affects staff and the people you serve.
        </p>}
        <ul>{items.map(item => <li key={item.slug}><Link prefetch={false} href={item.href}>{item.title}</Link></li>)}</ul>
      </details>)}
    </details>}
    {readings.length > 0 && <details className="transcript" open={searching && readings.length <= 6}>
      <summary>Supporting readings ({readings.length})</summary>
      <ul>{readings.map(item => <li key={item.slug}>
        <Link prefetch={false} href={"/r/" + item.slug}>{item.title}</Link>
      </li>)}</ul>
    </details>}
  </>;
}

export function CourseLocation({slug}: {slug: string}) {
  const row = courseDecision(slug);
  if (!row) return null;
  if (row.action === "Read only" && !row.target) return <p className="meta">Supporting reading</p>;
  const text = row.action === "Archive" ? "Archived course. Current course" :
    row.action === "Read only" ? "Supporting reading for" : "Part of";
  return <p className="note">{text} <Link href={"/r/" + row.target + (row.action === "Archive" ? "" : "#related-learning")}>{row.name}</Link></p>;
}

export function RelatedLearning({slug}: {slug: string}) {
  const modules = relatedModules(slug);
  const readings = relatedReadings(slug);
  if (!modules.length && !readings.length) return null;
  const formats = slug === "di-accessible-content-and-digital-learning";
  const featured = modules.filter(item => shortcut(item.slug));
  const others = modules.filter(item => !shortcut(item.slug));
  return <div id="related-learning" tabIndex={-1}>
    {featured.length > 0 && <nav aria-label={formats ? "Practice by format" : "Practice by situation"}>
      <h2>{formats ? "Practice by format" : "Practice by situation"}</h2>
      <ul>{featured.map(item => {
        const link = shortcut(item.slug)!;
        return <li key={item.slug}><Link prefetch={false} href={"/r/" + item.slug}>{link.label}</Link> · {link.help}</li>;
      })}</ul>
    </nav>}
    {others.length > 0 && <details className="transcript">
      <summary>Related modules ({others.length})</summary>
      <ul>{others.map(item => <li key={item.slug}><Link prefetch={false} href={"/r/" + item.slug}>{item.title}</Link></li>)}</ul>
    </details>}
    {readings.map(item => <p key={item.slug}>Supporting reading · <Link href={"/r/" + item.slug}>{shortcut(item.slug)?.label ?? item.title}</Link></p>)}
  </div>;
}
