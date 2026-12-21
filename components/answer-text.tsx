import type { ReactNode } from "react";

import { withoutInlineCitations } from "../lib/ask/answer-display";

/** Render emphasis without exposing model citation markers. */
function inline(text: string, turn: number): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\[\d+(?:\s*[,;]\s*\d+)*\]|(?<![\w*])\*(?![\s*])[^*\n]+?(?<!\s)\*(?![\w*])|(?<![\w_])_(?![\s_])[^_\n]+?(?<!\s)_(?![\w_]))/).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) return <strong key={index}>{inline(part.slice(2, -2), turn)}</strong>;
    if (part.length > 2 && ((part.startsWith("*") && part.endsWith("*")) || (part.startsWith("_") && part.endsWith("_")))) return <em key={index}>{inline(part.slice(1, -1), turn)}</em>;
    return part;
  });
}

/** Only a matching catalog citation may supply the target and title for a resource shortcut. */
export function AnswerText({ text, turn, resources = [] }: {
  text: string; turn: number; resources?: { href: string; title: string }[];
}) {
  const answer = withoutInlineCitations(text);
  const requested = answer.match(/^\[[^\]\n]+\]\((\/r\/[a-z0-9-]+)\)\.?$/)?.[1];
  const verified = requested && resources.find(resource => resource.href === requested);
  if (verified) return <p>Open <a href={verified.href}>{verified.title}</a></p>;
  // Keep other generated links inert. Source destinations are shown separately.
  const readable = answer.replace(/\[([^\]\n]+)\]\(\/r\/[a-z0-9-]+\)/g, "$1");
  return <>{readable.split(/\n{2,}/).filter(Boolean).map((block, index) => {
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
