import type { DocumentBlock, DocumentSection, InlineRun, ResourceDocument } from "./model";

/**
 * A downloadable copy of any published page, made from the page itself (owner rule, 2026-12-01):
 * only the page's own content, with its headings, lists, tables and links. The site header, menus,
 * Ask panel, feedback box, download buttons, forms and footer are left out.
 */
type Node = { tag: string; attrs: Record<string, string>; children: Array<Node | string> };

const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const DROP_TAGS = new Set(["script", "style", "noscript", "template", "svg", "nav", "form", "button", "select", "textarea", "input", "label", "dialog", "iframe", "audio", "video", "canvas", "header", "footer", "picture", "img", "figure", "object"]);
const DROP_CLASS = /(?:^|\s)(?:page-ask|downloads|resource-downloads|share-menu|skip|skip-link|sr-only|visually-hidden|print-hide|no-print|print-only|pac-footer|site-header|crumbs|breadcrumbs|dsd-header|agency-practice-header|page-copy)(?:\s|$)/;
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", mdash: "—", ndash: "–", hellip: "…", middot: "·", bull: "•", copy: "©", rarr: "→", larr: "←", times: "×" };

export function decodeEntities(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    if (entity[0] === "#") {
      const code = entity[1] === "x" || entity[1] === "X" ? Number.parseInt(entity.slice(2), 16) : Number(entity.slice(1));
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }
    return ENTITIES[entity.toLowerCase()] ?? match;
  });
}

function parseAttrs(source: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  for (const match of source.matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) attrs[match[1].toLowerCase()] = decodeEntities(match[2] ?? match[3] ?? match[4] ?? "");
  return attrs;
}

/** A small, forgiving parser for the well-formed markup the site itself renders. */
export function parseHtml(html: string): Node {
  const root: Node = { tag: "#root", attrs: {}, children: [] };
  const stack: Node[] = [root];
  const cleaned = html.replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style|template|svg|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "");
  for (const match of cleaned.matchAll(/<\/?([a-zA-Z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>|[^<]+|</g)) {
    const token = match[0];
    const name = match[1]?.toLowerCase();
    const top = stack[stack.length - 1];
    if (!name) { top.children.push(decodeEntities(token)); continue; }
    if (token.startsWith("</")) {
      const at = stack.map(node => node.tag).lastIndexOf(name);
      if (at > 0) stack.length = at;
      continue;
    }
    const node: Node = { tag: name, attrs: parseAttrs(match[2] ?? ""), children: [] };
    top.children.push(node);
    if (!VOID.has(name) && !token.endsWith("/>")) stack.push(node);
  }
  return root;
}

function find(node: Node, test: (node: Node) => boolean): Node | null {
  if (test(node)) return node;
  for (const child of node.children) if (typeof child !== "string") { const found = find(child, test); if (found) return found; }
  return null;
}

function dropped(node: Node): boolean {
  const a = node.attrs;
  return DROP_TAGS.has(node.tag) || "hidden" in a || a["aria-hidden"] === "true" || DROP_CLASS.test(a.class ?? "") || a.id === "page-ask" || "data-ask-panel" in a || "data-resource-download" in a || "data-no-copy" in a
    || /^(?:Download|Improve this application|Program|Breadcrumb)/i.test(a["aria-label"] ?? "") || a.role === "navigation" || a.role === "search" || a.role === "dialog";
}

function textOf(node: Node | string): string {
  if (typeof node === "string") return node;
  if (dropped(node)) return "";
  return node.children.map(textOf).join(node.tag === "br" ? "\n" : "");
}

const clean = (text: string) => text.replace(/\s+/g, " ").trim();

function absolute(href: string, base: string): string | undefined {
  if (!href || href.startsWith("#") || /^(?:javascript|mailto|tel):/i.test(href)) return /^mailto:/i.test(href) ? href : undefined;
  try { return new URL(href, base).href; } catch { return undefined; }
}

class Collector {
  blocks: DocumentBlock[] = [];
  runs: InlineRun[] = [];
  /** Set when an element ends, so words from two side-by-side elements ("11 resources" + "Open") keep a space. */
  boundary = false;
  constructor(readonly base: string) {}

  push(text: string, style: { bold?: boolean; italic?: boolean; href?: string }) {
    if (!text) return;
    const before = this.runs[this.runs.length - 1];
    if (this.boundary && before && /[\p{L}\p{N})]$/u.test(before.text) && /^[\p{L}\p{N}(]/u.test(text)) {
      if (before.href) this.runs.push({ text: " ", ...(style.bold ? { bold: true } : {}), ...(style.italic ? { italic: true } : {}) });
      else before.text += " ";
    }
    this.boundary = false;
    const last = this.runs[this.runs.length - 1];
    if (last && Boolean(last.bold) === Boolean(style.bold) && Boolean(last.italic) === Boolean(style.italic) && last.href === style.href) last.text += text;
    else this.runs.push({ text, ...(style.bold ? { bold: true } : {}), ...(style.italic ? { italic: true } : {}), ...(style.href ? { href: style.href, link: "label" as const } : {}) });
  }

  flush() {
    const runs = trimRuns(this.runs);
    this.runs = [];
    if (runs.length) this.blocks.push({ kind: "paragraph", runs });
  }

  inline(node: Node | string, style: { bold?: boolean; italic?: boolean; href?: string } = {}) {
    if (typeof node === "string") { this.push(node.replace(/\s+/g, " "), style); return; }
    if (dropped(node)) return;
    if (node.tag === "br") { this.push(" ", style); return; }
    const next = { ...style };
    if (node.tag === "strong" || node.tag === "b") next.bold = true;
    if (node.tag === "em" || node.tag === "i" || node.tag === "cite") next.italic = true;
    if (node.tag === "a") {
      const href = absolute(node.attrs.href ?? "", this.base);
      if (href) next.href = href;
    }
    for (const child of node.children) this.inline(child, next);
    if (!/^(?:strong|b|em|i|cite|code|abbr|sup|sub|small|mark|q)$/.test(node.tag)) this.boundary = true;
  }

  listItems(list: Node): InlineRun[][] {
    const items: InlineRun[][] = [];
    for (const child of list.children) {
      if (typeof child === "string" || dropped(child) || child.tag !== "li") continue;
      const inner = new Collector(this.base);
      // Nested lists inside an item continue the item's own line, kept in order.
      for (const part of child.children) {
        if (typeof part !== "string" && (part.tag === "ul" || part.tag === "ol")) {
          for (const sub of inner.listItems(part)) inner.runs.push({ text: " — " }, ...sub);
        } else if (typeof part !== "string" && /^(?:p|div|section|h[2-6])$/.test(part.tag)) {
          if (trimRuns(inner.runs).length) inner.runs.push({ text: " " });
          inner.inline(part);
        } else inner.inline(part);
      }
      const runs = trimRuns(inner.runs);
      if (runs.length) items.push(runs);
    }
    return items;
  }

  block(node: Node | string) {
    if (typeof node === "string") { this.push(node.replace(/\s+/g, " "), {}); return; }
    if (dropped(node)) return;
    const tag = node.tag;
    if (/^h[1-6]$/.test(tag)) {
      this.flush();
      const text = clean(textOf(node));
      if (text) this.blocks.push({ kind: "heading", level: tag === "h1" || tag === "h2" ? 2 : 3, text });
      return;
    }
    if (tag === "ul" || tag === "ol") {
      this.flush();
      const items = this.listItems(node);
      if (items.length) this.blocks.push({ kind: "list", ordered: tag === "ol", items });
      return;
    }
    if (tag === "dl") {
      this.flush();
      const rows: { label: string; value: string }[] = [];
      let label = "";
      for (const child of node.children) {
        if (typeof child === "string" || dropped(child)) continue;
        if (child.tag === "dt") label = clean(textOf(child));
        if (child.tag === "dd") rows.push({ label, value: clean(textOf(child)) });
      }
      if (rows.length) this.blocks.push({ kind: "list", items: rows.map(row => [{ text: row.label ? `${row.label}: ` : "", bold: true }, { text: row.value }].filter(run => run.text)) });
      return;
    }
    if (tag === "table") {
      this.flush();
      const rows: string[][] = [];
      let headers: string[] = [];
      const walk = (n: Node) => {
        for (const child of n.children) {
          if (typeof child === "string" || dropped(child)) continue;
          if (child.tag === "tr") {
            const cells = child.children.filter((c): c is Node => typeof c !== "string" && (c.tag === "td" || c.tag === "th"));
            const values = cells.map(c => clean(textOf(c)));
            if (!headers.length && cells.length && cells.every(c => c.tag === "th")) headers = values;
            else rows.push(values);
          } else walk(child);
        }
      };
      walk(node);
      if (rows.length || headers.length) this.blocks.push({ kind: "table", headers, rows });
      return;
    }
    if (tag === "blockquote") {
      this.flush();
      const text = clean(textOf(node));
      if (text) this.blocks.push({ kind: "quote", text });
      return;
    }
    if (tag === "details") {
      this.flush();
      for (const child of node.children) {
        if (typeof child !== "string" && child.tag === "summary") {
          const text = clean(textOf(child));
          if (text) this.blocks.push({ kind: "heading", level: 3, text });
        } else this.block(child);
      }
      this.flush();
      return;
    }
    if (/^(?:p|div|section|article|main|aside|figcaption|address|pre|summary|fieldset|legend|hr|li|dt|dd|tr|td|th)$/.test(tag)) {
      this.flush();
      const hasBlocks = node.children.some(child => typeof child !== "string" && /^(?:p|div|section|article|aside|h[1-6]|ul|ol|dl|table|blockquote|details|figure|pre)$/.test(child.tag));
      if (hasBlocks) for (const child of node.children) this.block(child);
      else for (const child of node.children) this.inline(child);
      this.flush();
      return;
    }
    this.inline(node);
  }
}

function trimRuns(value: InlineRun[]): InlineRun[] {
  const copy = value.map(run => ({ ...run }));
  while (copy.length && !(copy[0].text = copy[0].text.replace(/^\s+/, ""))) copy.shift();
  while (copy.length && !(copy[copy.length - 1].text = copy[copy.length - 1].text.replace(/\s+$/, ""))) copy.pop();
  return copy;
}

/** Repeated words next to each other (a label read twice) are printed once. */
function withoutRepeats(blocks: DocumentBlock[]): DocumentBlock[] {
  const out: DocumentBlock[] = [];
  const key = (block: DocumentBlock) => JSON.stringify(block);
  for (const block of blocks) if (!out.length || key(out[out.length - 1]) !== key(block)) out.push(block);
  return out;
}

export function pageDocument(html: string, pageUrl: string, unitName: string): ResourceDocument | null {
  const tree = parseHtml(html);
  // A shared page can mark the section requested by a narrower download link.
  const main = find(tree, node => "data-download-section" in node.attrs) ?? find(tree, node => node.tag === "main") ?? find(tree, node => node.tag === "body") ?? tree;
  const collector = new Collector(pageUrl);
  collector.block(main);
  collector.flush();
  let blocks = withoutRepeats(collector.blocks);
  const titleTag = clean(textOf(find(tree, node => node.tag === "title") ?? { tag: "title", attrs: {}, children: [] })).split(/ [·|] /)[0];
  const h1 = find(main, node => node.tag === "h1" && !dropped(node));
  const pageTitle = h1 ? clean(textOf(h1)) : "";
  // The page's own main heading is the title; whatever sits above it (a trail of links) is left out.
  const at = pageTitle ? blocks.findIndex(block => block.kind === "heading" && block.text === pageTitle) : -1;
  let title = pageTitle || titleTag || unitName;
  if (at >= 0) blocks = blocks.slice(at + 1);
  else if (!pageTitle) {
    const first = blocks.findIndex(block => block.kind === "heading");
    if (first >= 0 && first <= 2) { title = (blocks[first] as { text: string }).text; blocks = blocks.slice(first + 1); }
  }
  // A lead paragraph straight under the title reads as its summary.
  let subtitle: string | undefined;
  if (blocks[0]?.kind === "paragraph" && blocks[0].runs.every(run => !run.href)) {
    const text = blocks[0].runs.map(run => run.text).join("");
    if (text.length <= 600) { subtitle = text; blocks = blocks.slice(1); }
  }
  // Each top-level heading opens a section, so the copy has the page's own outline.
  const sections: DocumentSection[] = [];
  let current: DocumentSection = { blocks: [] };
  for (const block of blocks) {
    if (block.kind === "heading" && block.level === 2) {
      if (current.heading || current.blocks.length) sections.push(current);
      current = { heading: block.text, blocks: [] };
    } else current.blocks.push(block);
  }
  if (current.heading || current.blocks.length) sections.push(current);
  if (!sections.some(entry => entry.blocks.length)) return null;
  return {
    kicker: unitName,
    title,
    subtitle,
    meta: [{ label: "Page", value: pageUrl }],
    sections: sections.filter(entry => entry.blocks.length || entry.heading),
    attribution: `${unitName}. Copy made from the published page: ${pageUrl}`,
    footer: unitName,
  };
}
