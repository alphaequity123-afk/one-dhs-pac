import { createElement, type ReactNode } from "react";
import { isBlockElement, parseSafeHtml, type SafeNode } from "@/lib/rise/html";
import { isApplicationPage } from "@/lib/kb/application-pages";

/**
 * Authored course wording, shown through the allow-list in lib/rise/html.ts. Nothing is set as raw HTML:
 * each allowed element becomes a React element, and everything else is text.
 *
 * `level` is the heading level for the shallowest heading inside the text, so a lesson's headings never skip
 * a level. `links` maps this site's own older paths to current pages; a path with no current page stays as
 * text, as it does in the reading view. A link is followed when it leads to a published record (`/r/…`) or to one
 * of the listed pages of this application (lib/kb/application-pages.ts). With `inline`, block elements become
 * lines inside the parent element.
 */
export type RichLinks = Record<string, string>;

function headingLevels(nodes: SafeNode[], found = new Set<number>()): number[] {
  for (const node of nodes) if (typeof node !== "string") { if (/^h[2-6]$/.test(node.tag)) found.add(Number(node.tag[1])); headingLevels(node.children, found); }
  return [...found].sort();
}

export function Rich({ html, level = 3, links = {}, inline = false }: { html: string; level?: number; links?: RichLinks; inline?: boolean }) {
  const nodes = parseSafeHtml(html);
  const ranks = headingLevels(nodes);
  const render = (list: SafeNode[], path: string): ReactNode[] => list.map((node, index) => {
    const key = `${path}${index}`;
    if (typeof node === "string") return node;
    const children = render(node.children, `${key}-`);
    if (node.tag === "br") return <br key={key} />;
    if (node.tag === "a") {
      const href = node.href ?? "";
      if (/^(?:https?:\/\/|mailto:)/i.test(href)) return <a key={key} href={href} rel="noreferrer">{children}</a>;
      const current = href.startsWith("/") ? links[href] : undefined;
      if (current && (current.startsWith("/r/") || isApplicationPage(current))) return <a key={key} href={current}>{children}</a>;
      return <span key={key}>{children}{href.startsWith("/") ? ` (${href})` : null}</span>;
    }
    if (/^h[2-6]$/.test(node.tag)) {
      const depth = Math.min(6, level + ranks.indexOf(Number(node.tag[1])));
      return inline ? <strong key={key} className="rise-line">{children}</strong> : createElement(`h${depth}`, { key, className: node.srOnly ? "sr-only" : undefined }, children);
    }
    if (inline && isBlockElement(node)) return <span key={key} className={node.tag === "li" ? "rise-line rise-line--item" : "rise-line"}>{children}</span>;
    return createElement(node.tag, { key }, children);
  });
  if (inline) return <>{render(nodes, "r")}</>;
  // Loose text beside block elements is set as paragraphs, so every run of words has a block of its own.
  const out: ReactNode[] = [];
  let run: SafeNode[] = [];
  const flush = () => { if (run.some(node => typeof node !== "string" || node.trim())) out.push(<p key={`p${out.length}`}>{render(run, `p${out.length}-`)}</p>); run = []; };
  nodes.forEach((node, index) => { if (isBlockElement(node)) { flush(); out.push(...render([node], `b${index}-`)); } else run.push(node); });
  flush();
  return <>{out}</>;
}
