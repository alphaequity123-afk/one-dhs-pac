import Link from "next/link";
import { nextStepFor, type NextStepComparison, type NextStepItem } from "@/lib/support/next-steps";
import styles from "./next-steps.module.css";

/** Who to contact, or where to go next, on a page listed in data/support/next-steps.json. Other pages show nothing. */
export function NextSteps({ slug }: { slug: string }) {
  const step = nextStepFor(slug);
  if (!step) return null;
  return <section id="next-step" className={styles.step} aria-labelledby="next-step-title">
    <h2 id="next-step-title">{step.heading}</h2>
    <p>{step.lead}</p>
    {step.items ? <ul>{step.items.map(item => <Item key={item.href} item={item} />)}</ul> : null}
    {step.comparison ? <Comparison comparison={step.comparison} slug={slug} /> : null}
  </section>;
}

function Item({ item }: { item: NextStepItem }) {
  return <li>
    {item.href.startsWith("/") ? <Link href={item.href}>{item.title}</Link> : <a href={item.href} rel="noreferrer">{item.title}</a>}
    <p>{item.text}</p>
    {item.phone || item.email ? <p>
      {item.phone ? <a href={`tel:+1${item.phone.replace(/\D/g, "")}`}>{item.phone}</a> : null}
      {item.phone && item.email ? " · " : null}
      {item.email ? <a href={`mailto:${item.email}`}>{item.email}</a> : null}
    </p> : null}
  </li>;
}

function Comparison({ comparison, slug }: { comparison: NextStepComparison; slug: string }) {
  return <>
    <div className="table-scroll" role="region" aria-label={comparison.caption} tabIndex={0}>
      <table className="reading-table">
        <caption>{comparison.caption}</caption>
        <thead><tr>
          <td />
          {comparison.columns.map(column => <th scope="col" key={column.slug}>{column.title}</th>)}
        </tr></thead>
        <tbody>{comparison.rows.map(row => <tr key={row.label}>
          <th scope="row">{row.label}</th>
          {row.cells.map(cell => <td key={cell.text}>{cell.text}</td>)}
        </tr>)}</tbody>
      </table>
    </div>
    <p>{comparison.note}</p>
    <ul>{comparison.columns.map(column => <li key={column.slug}>
      <Link href={`/r/${column.slug}`} aria-current={column.slug === slug ? "page" : undefined}>{`${column.title} policy summary`}</Link>
    </li>)}</ul>
  </>;
}
