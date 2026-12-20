/**
 * Authored HTML from course packs, kept to an allow-list. No dependency, no DOM: the same code runs in the
 * snapshot builder, on the server and in the browser. Wording is never changed; only markup outside the
 * allow-list is removed (the words inside it stay).
 */
export type SafeElement = { tag: string; href?: string; srOnly?: true; children: SafeNode[] };
export type SafeNode = string | SafeElement;

const INLINE = new Set(["strong", "b", "em", "i", "u", "a", "sup", "sub", "br"]);
const BLOCK = new Set(["p", "ul", "ol", "li", "h2", "h3", "h4", "h5", "h6", "blockquote"]);
const VOID = new Set(["br"]);
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0" };

export function decodeEntities(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    if (entity[0] === "#") {
      const code = /^#x/i.test(entity) ? Number.parseInt(entity.slice(2), 16) : Number(entity.slice(1));
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }
    return ENTITIES[entity.toLowerCase()] ?? match;
  });
}
const encode = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Only addresses a reader can safely follow: secure or plain web addresses, mail, this site's own paths and anchors. */
export function safeHref(value: string | undefined): string | undefined {
  const href = (value ?? "").trim();
  return /^(?:https?:\/\/|mailto:|\/(?!\/)|#)/i.test(href) && !/[\u0000-\u001f<>"]/.test(href) ? href : undefined;
}

const hasMarkup = (source: string) => /<[a-zA-Z!/]|&(?:#x[0-9a-f]+|#\d+|[a-z]+);/i.test(source);

/** Parse authored HTML into allow-listed elements and text. Unknown elements are dropped; their words stay. */
export function parseSafeHtml(source: string): SafeNode[] {
  if (!hasMarkup(source)) return source ? [source] : [];
  const root: SafeElement = { tag: "#root", children: [] };
  const stack: SafeElement[] = [root];
  const cleaned = source.replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style|template|svg|iframe|object)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "");
  const text = (raw: string) => { if (raw) stack[stack.length - 1].children.push(decodeEntities(raw)); };
  let cursor = 0;
  for (const match of cleaned.matchAll(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g)) {
    text(cleaned.slice(cursor, match.index));
    cursor = match.index + match[0].length;
    const name = match[2].toLowerCase();
    if (!INLINE.has(name) && !BLOCK.has(name)) continue;
    if (match[1]) {
      const at = stack.map(node => node.tag).lastIndexOf(name);
      if (at > 0) stack.length = at;
      continue;
    }
    const node: SafeElement = { tag: name, children: [] };
    if (name === "a") {
      const href = safeHref(decodeEntities(match[3].match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i)?.slice(1).find(value => value !== undefined) ?? ""));
      if (href) node.href = href;
    }
    if (/^h[2-6]$/.test(name) && /\bclass\s*=\s*(["'])sr-only\1/i.test(match[3])) node.srOnly = true;
    stack[stack.length - 1].children.push(node);
    if (!VOID.has(name) && !match[0].endsWith("/>")) stack.push(node);
  }
  text(cleaned.slice(cursor));
  return root.children;
}

function serialize(nodes: SafeNode[]): string {
  return nodes.map(node => {
    if (typeof node === "string") return encode(node);
    const attrs = (node.href ? ` href="${node.href.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}"` : "") + (node.srOnly ? ' class="sr-only"' : "");
    return VOID.has(node.tag) ? `<${node.tag}>` : `<${node.tag}${attrs}>${serialize(node.children)}</${node.tag}>`;
  }).join("");
}

/** The same wording with only allow-listed markup. Text without markup is returned exactly as it was given. */
export function sanitizeHtml(source: string): string {
  return hasMarkup(source) ? serialize(parseSafeHtml(source)) : source;
}

export const isBlockElement = (node: SafeNode): node is SafeElement => typeof node !== "string" && BLOCK.has(node.tag);

/** Plain words of authored HTML, with a blank line between block elements and "label (address)" for links. */
export function htmlToText(source: string): string {
  const walk = (nodes: SafeNode[]): string => nodes.map(node => {
    if (typeof node === "string") return node;
    if (node.tag === "br") return "\n";
    const inner = walk(node.children);
    if (node.tag === "a") return node.href && /^(?:https?:\/\/|\/)/.test(node.href) ? `${inner.trim()} (${node.href})` : inner.trim();
    if (node.tag === "li") return `\n• ${inner}`;
    return BLOCK.has(node.tag) ? `\n\n${inner}\n\n` : inner;
  }).join("");
  return walk(parseSafeHtml(source)).replace(/[ \t\u00a0]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}
