import type { ReactNode } from "react";

// These labels come from the source-field reading builders, not a guess based on sentence length.
export const SECTION_LABELS = new Set([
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
  for (const match of text.matchAll(/https?:\/\/[^\s<>"']+|(?<![\w:/])\/[a-zA-Z0-9][^\s<>"']*/g)) {
    let href = match[0].replace(/[.,;!]+$/, "");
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
      ? <a key={match.index} href={destination} rel={external ? "noreferrer" : undefined}>{href}</a>
      : href);
    cursor = match.index + href.length;
  }
  nodes.push(text.slice(cursor));
  return nodes;
}

export function ResourceReading({ paragraphs, internalLinks = {} }: { paragraphs: string[]; internalLinks?: Record<string, string> }) {
  return <>{paragraphs.map((paragraph, index) => SECTION_LABELS.has(paragraph.trim())
    ? <h2 key={index}>{paragraph}</h2>
    : <p key={index} style={{ whiteSpace: "pre-line" }}>{linkedText(paragraph, internalLinks)}</p>)}</>;
}
