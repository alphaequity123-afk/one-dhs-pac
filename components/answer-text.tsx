import type { ReactNode } from "react";

import { withoutInlineCitations } from "../lib/ask/answer-display";

const LINK = /^\[([^\]\n]{1,200})\]\(((?:[^()\s]|\([^()\s]*\)){1,500})\)$/;

/** A link to one of the program's own pages: a single leading slash, no scheme, no host. */
function ownPage(href: string): boolean {
  return /^\/(?![\/\\])[A-Za-z0-9\-._~/?#=&%+:]*$/.test(href);
}

/**
 * Render emphasis and links without exposing model citation markers. A link to one of the program's own pages
 * becomes a working link, so "open the toolkit" can be followed. Any other link the model writes is shown as its
 * words only: the answer's sources are listed with it, and a written answer never sends a reader to an address
 * no one checked.
 */
function inline(text: string, turn: number): ReactNode[] {
  return text.split(/(\[[^\]\n]{1,200}\]\((?:[^()\s]|\([^()\s]*\)){1,500}\)|\*\*[^*]+\*\*|\[\d+(?:\s*[,;]\s*\d+)*\]|(?<![\w*])\*(?![\s*])[^*\n]+?(?<!\s)\*(?![\w*])|(?<![\w_])_(?![\s_])[^_\n]+?(?<!\s)_(?![\w_]))/).map((part, index) => {
    const link = LINK.exec(part);
    if (link) {
      // Trim invisible formatting at the edges, then enforce the same local-link allowlist.
      const href = link[2].replace(/^[\u200B\uFEFF]+|[\u200B\uFEFF]+$/g, "");
      return ownPage(href) ? <a key={index} href={href}>{inline(link[1], turn)}</a> : <span key={index}>{inline(link[1], turn)}</span>;
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) return <strong key={index}>{inline(part.slice(2, -2), turn)}</strong>;
    if (part.length > 2 && ((part.startsWith("*") && part.endsWith("*")) || (part.startsWith("_") && part.endsWith("_")))) return <em key={index}>{inline(part.slice(1, -1), turn)}</em>;
    return part;
  });
}

/** Render a small, inert formatting subset: no generated HTML, and links only to the program's own pages. */
export function AnswerText({ text, turn }: { text: string; turn: number }) {
  return <>{withoutInlineCitations(text).split(/\n{2,}/).filter(Boolean).map((block, index) => {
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
