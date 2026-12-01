import type { InlineRun, ResourceDocument } from "./model";

/**
 * Web addresses in downloads (owner rule, 2026-12-01): a copy shows readable link text and never an
 * address broken across lines. Written addresses become links:
 *   "[label](https://…)" and "label (https://…)" keep their words and link them,
 *   a bare "https://…" stays whole and is set on a line of its own in page layouts.
 */
const URL_PATTERN = /https?:\/\/[^\s<>()\[\]"]+[^\s<>()\[\]".,;:!?'’”]/g;
const MARKDOWN_LINK = /\[([^\]]+)\]\(((?:https?:\/\/)[^)\s]+)\)/g;

export type LinkKind = NonNullable<InlineRun["link"]>;

/** "https://www.mnhs.org/blackhistory-blackvoices" → "mnhs.org". */
export function hostLabel(href: string): string {
  try {
    return new URL(href).hostname.replace(/^www\./i, "");
  } catch {
    return href;
  }
}

export function isWebAddress(value: string): boolean {
  return /^https?:\/\/\S+$/i.test(value.trim());
}

function splitBare(text: string, base: Omit<InlineRun, "text">): InlineRun[] {
  const out: InlineRun[] = [];
  let last = 0;
  for (const match of text.matchAll(URL_PATTERN)) {
    const start = match.index ?? 0;
    const href = match[0];
    const before = text.slice(last, start);
    // "(https://example.org/page)" after words: keep the words, show the site name as the link.
    const parenthetical = /\(\s*$/.test(before) && text.slice(start + href.length).trimStart().startsWith(")");
    if (before) out.push({ ...base, text: before });
    out.push(parenthetical ? { ...base, text: hostLabel(href), href, link: "host" } : { ...base, text: href, href, link: "url" });
    last = start + href.length;
  }
  if (last < text.length) out.push({ ...base, text: text.slice(last) });
  return out;
}

/** Inline text with its web addresses turned into link runs. */
export function linkRuns(text: string, base: Omit<InlineRun, "text"> = {}): InlineRun[] {
  if (!text) return [];
  if (base.href) return [{ ...base, text }];
  const out: InlineRun[] = [];
  let last = 0;
  for (const match of text.matchAll(MARKDOWN_LINK)) {
    const start = match.index ?? 0;
    if (start > last) out.push(...splitBare(text.slice(last, start), base));
    out.push({ ...base, text: match[1], href: match[2], link: "label" });
    last = start + match[0].length;
  }
  if (last < text.length) out.push(...splitBare(text.slice(last), base));
  return out.filter(run => run.text.length > 0);
}

/** Runs whose plain words already carry links are split again so every address is a link. */
export function withLinks(runs: InlineRun[]): InlineRun[] {
  return runs.flatMap(run => (run.href ? [run] : linkRuns(run.text, run)));
}

/** Plain-text form of a run: words keep their address in brackets, a site name gives back the full address. */
export function runPlainText(run: InlineRun): string {
  if (!run.href) return run.text;
  if (run.link === "host" || run.link === "url" || run.text === run.href) return run.href;
  return `${run.text} (${run.href})`;
}

/** Plain text with "(https://…)" shown as "(site name)", for places that cannot hold a link. */
export function readableAddresses(text: string): string {
  return text.replace(/\[([^\]]+)\]\(((?:https?:\/\/)[^)\s]+)\)/g, "$1").replace(/\(\s*(https?:\/\/[^\s)]+)\s*\)/g, (_m, href: string) => `(${hostLabel(href)})`);
}

/** The line at the foot of each page: who made the copy, never a web address. */
export function footerName(document: Pick<ResourceDocument, "attribution" | "kicker" | "footer">): string {
  if (document.footer) return document.footer;
  const cleaned = document.attribution
    .replace(URL_PATTERN, "")
    .replace(/\s*(?:[.:·-]\s*)?Copy made from the published page:?\s*$/i, "")
    .replace(/[\s.:·-]+$/, "")
    .trim();
  return cleaned || document.kicker || "";
}
