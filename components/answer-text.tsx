import type { ReactNode } from "react";

const cite = (n: string, turn: number, key: string | number) =>
  <sup key={key}><a className="cite" href={`#source-${turn}-${n}`} aria-label={`Source ${n}`}>[{n}]</a></sup>;

/** Bold, italic and source marks. A grouped mark such as [2, 6] becomes one link per source; no asterisk or underscore is printed. */
function inline(text: string, turn: number): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\[\d+(?:\s*[,;]\s*\d+)*\]|(?<![\w*])\*(?![\s*])[^*\n]+?(?<!\s)\*(?![\w*])|(?<![\w_])_(?![\s_])[^_\n]+?(?<!\s)_(?![\w_]))/).map((part, index) => {
    const citation = part.match(/^\[(\d+(?:\s*[,;]\s*\d+)*)\]$/);
    if (citation) return citation[1].split(/[,;]/).map(n => cite(n.trim(), turn, `${index}-${n.trim()}`));
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) return <strong key={index}>{inline(part.slice(2, -2), turn)}</strong>;
    if (part.length > 2 && ((part.startsWith("*") && part.endsWith("*")) || (part.startsWith("_") && part.endsWith("_")))) return <em key={index}>{inline(part.slice(1, -1), turn)}</em>;
    return part;
  });
}

/** Render a small, inert formatting subset; source citations remain the only generated links. */
export function AnswerText({ text, turn }: { text: string; turn: number }) {
  return <>{text.split(/\n{2,}/).filter(Boolean).map((block, index) => {
    const heading = block.match(/^#{1,3}\s+([^\n]+)$/) ?? block.match(/^\*\*([^*\n]+:)\*\*$/);
    if (heading) return <h3 key={index}>{inline(heading[1], turn)}</h3>;
    const lines = block.split("\n").filter(line => line.trim());
    if (lines.every(line => /^\d+\.\s+/.test(line))) {
      return <ol key={index}>{lines.map((line, item) => <li key={item} value={Number(line.match(/^\d+/)![0])}>{inline(line.replace(/^\d+\.\s+/, ""), turn)}</li>)}</ol>;
    }
    if (lines.every(line => /^[-*]\s+/.test(line))) {
      return <ul key={index}>{lines.map((line, item) => <li key={item}>{inline(line.replace(/^[-*]\s+/, ""), turn)}</li>)}</ul>;
    }
    return <p key={index} style={{ whiteSpace: "pre-line" }}>{inline(block, turn)}</p>;
  })}</>;
}
