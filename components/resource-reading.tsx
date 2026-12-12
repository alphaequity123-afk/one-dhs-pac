import type { ReactNode } from "react";
import practiceNotice from '../data/editorial/workplace-practice-notice-revisions.json';

// These labels come from the source-field reading builders, not a guess based on sentence length.
const SECTION_LABELS = new Set([
  "About this course", "Recorded introduction", "Learning objectives", "Learning objective",
  "Practice and reflection", "Applying the learning", "Lesson sequence", "Job aid", "Using the job aid",
  "Check your understanding", "Review your reasoning", "Answer review", "Feedback for the correct response",
  "Feedback for another response", "Available categories", "Items to categorize", "Prompt", "Explanation",
  "Within your responsibility", "What could go wrong", "A next step", "Key points", "Practice situation",
  "Response to this choice", "Sources",
]);

/** Make explicit external sources usable without interpreting HTML or inventing legacy internal routes. */
function linkedText(text: string, internalLinks: Record<string, string>): ReactNode[] {
  const nodes: ReactNode[] = [];
  let cursor = 0;
  for (const match of text.matchAll(/\[([^\]\n]+)\]\((https?:\/\/[^\s<>"')]+|\/[a-zA-Z0-9][^\s<>"')]+)\)|https?:\/\/[^\s<>"']+|(?<![\w:/])\/[a-zA-Z0-9][^\s<>"']*/g)) {
    let href = (match[2] ?? match[0]).replace(/[.,;!]+$/, "");
    for (const [open, close] of [["(", ")"], ["[", "]"]]) {
      const count = (character: string) => href.split(character).length - 1;
      while (href.endsWith(close) && count(close) > count(open)) href = href.slice(0, -1);
    }
    const external = /^https?:\/\//.test(href);
    if (!external) href = href.replace(/[:?]+$/, "");
    if (!href) continue;
    nodes.push(text.slice(cursor, match.index));
    const destination = external ? href : internalLinks[href];
    nodes.push(destination && (external || destination.startsWith("/r/"))
      ? <a key={match.index} href={destination} rel={external ? "noreferrer" : undefined}>{match[1] ?? href}</a>
      : match[1] ? `${match[1]} (${href})` : href);
    cursor = match.index + (match[1] ? match[0].length : href.length);
  }
  nodes.push(text.slice(cursor));
  return nodes;
}

// Source tables imported as text. Continuation pages repeat their original table headers;
// these labels are copied from the adjacent source fragment, never inferred from a data row.
const SOURCE_TABLES: Record<string, { headers: string[]; caption: string; next?: string }> = {
  "community-oromo--people-and-place": { headers: ["Year", "Figure", "Who says so", "What it counts"], caption: "Oromo population estimates and their sources", next: "community-oromo--people-and-place-2" },
  "community-oromo--people-and-place-2": { headers: ["Year", "Figure", "Who says so", "What it counts"], caption: "Oromo population estimates and their sources" },
  "community-latino--people-and-place-2": { headers: ["Origin", "Estimate", "Give or take"], caption: "Latino origins and population estimates" },
  "community-colombian--people-and-place-2": { headers: ["Place", "Colombian origin (± margin)", "Born in Colombia (± margin)"], caption: "Colombian population estimates by place" },
  "community-ecuadorian--people-and-place-2": { headers: ["Place", "Ecuadorian-origin residents", "Margin"], caption: "Ecuadorian population estimates by place" },
  "community-mexican--people-and-place-3": { headers: ["City", "Mexican origin", "Margin (±)", "Share of residents"], caption: "Mexican-origin population estimates by city", next: "community-mexican--people-and-place-4" },
  "community-mexican--people-and-place-4": { headers: ["City", "Mexican origin", "Margin (±)", "Share of residents"], caption: "Mexican-origin population estimates by city" },
};

const pipeLines = (paragraph: string) => paragraph.trim().split("\n").every(line => /^\|.*\|$/.test(line.trim()));
const cells = (line: string) => line.trim().slice(1, -1).split("|").map(value => value.trim());
const divider = (row: string[]) => row.every(value => /^:?-{3,}:?$/.test(value));

export function ResourceReading({ paragraphs, internalLinks = {}, resourceSlug }: { paragraphs: string[]; internalLinks?: Record<string, string>; resourceSlug?: string }) {
  const output: ReactNode[] = [];
  const sectionIds = new Set<string>();
  for (let index = 0; index < paragraphs.length; index++) {
    const paragraph = paragraphs[index], key = index;
    if (paragraph.trim() === practiceNotice.notice) {
      output.push(<details key={key}><summary>About this practice</summary><p>{paragraph}</p></details>);
      continue;
    }
    if (pipeLines(paragraph)) {
      const blocks = [paragraph];
      while (index + 1 < paragraphs.length && pipeLines(paragraphs[index + 1])) blocks.push(paragraphs[++index]);
      let rows = blocks.flatMap(block => block.trim().split("\n").map(cells));
      const supplied = resourceSlug ? SOURCE_TABLES[resourceSlug] : undefined;
      const markdownHeader = rows.length > 1 && divider(rows[1]);
      const headers = markdownHeader ? rows[0] : supplied?.headers;
      if (headers && rows.every(row => row.length === headers.length)) {
        if (markdownHeader) rows = rows.slice(2);
        else if (rows[0].every((cell, i) => cell === headers[i])) rows = rows.slice(1);
        if (!rows.length && supplied?.next) {
          output.push(<p key={key}>Table columns: {headers.join("; ")}. <a href={`/r/${supplied.next}`}>Read {supplied.caption.toLowerCase()}</a>.</p>);
        } else if (rows.length) {
          const caption = supplied?.caption ?? "Data table";
          output.push(<div className="table-scroll" role="region" aria-label={caption} tabIndex={0} key={key}>
            <table className="reading-table"><caption>{caption}</caption>
              <thead><tr>{headers.map((header, n) => <th key={n} scope="col">{linkedText(header, internalLinks)}</th>)}</tr></thead>
              <tbody>{rows.map((row, n) => <tr key={n}>{row.map((cell, col) => col === 0
                ? <th key={col} scope="row">{linkedText(cell || "Not provided", internalLinks)}</th>
                : <td key={col}>{linkedText(cell || "Not provided", internalLinks)}</td>)}</tr>)}</tbody>
            </table></div>);
        } else output.push(<p key={key}>{linkedText(blocks.join("\n\n"), internalLinks)}</p>);
      } else output.push(<p key={key} style={{ whiteSpace: "pre-line" }}>{linkedText(blocks.join("\n\n"), internalLinks)}</p>);
      continue;
    }
    const heading = /^(#{1,4})\s+([^\n]+)$/.exec(paragraph.trim());
    if (heading) {
      const Heading = `h${Math.max(2, heading[1].length)}` as "h2" | "h3" | "h4";
      output.push(<Heading key={key}>{linkedText(heading[2], internalLinks)}</Heading>);
      continue;
    }
    if (SECTION_LABELS.has(paragraph.trim())) {
      const name = paragraph.trim() === "Job aid" ? "job-aid" : paragraph.trim() === "Practice and reflection" ? "practice-and-reflection" : "";
      output.push(<h2 key={key} id={name && !sectionIds.has(name) ? name : undefined}>{paragraph}</h2>);
      sectionIds.add(name);
      continue;
    }
    const lines = paragraph.trim().split("\n");
    if (lines.every(line => /^[-*•]\s+/.test(line))) {
      output.push(<ul key={key}>{lines.map((line, i) => <li key={i}>{linkedText(line.replace(/^[-*•]\s+/, ""), internalLinks)}</li>)}</ul>);
    } else if (lines.every(line => /^\d+[.)]\s+/.test(line))) {
      output.push(<ol key={key} start={Number(lines[0].match(/^\d+/)![0])}>{lines.map((line, i) => <li key={i} value={Number(line.match(/^\d+/)![0])}>{linkedText(line.replace(/^\d+[.)]\s+/, ""), internalLinks)}</li>)}</ol>);
    } else output.push(<p key={key} style={{ whiteSpace: "pre-line" }}>{linkedText(paragraph, internalLinks)}</p>);
  }
  return <>{output}</>;
}
