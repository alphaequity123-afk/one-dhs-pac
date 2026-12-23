/**
 * Pasted text into blocks. The builder reads what was copied as HTML when there is any (from a word processor or a web
 * page) and as plain text otherwise. Headings, paragraphs and lists are kept as they were written, word for word;
 * pictures are not brought in, and each is listed as a photograph to add. Nothing here uses the page: it runs on the
 * server, in tests and in the browser alike. See docs/COURSE-BUILDER-REFERENCE.md.
 */
import type { Block } from "@/lib/courses/schema";
import { STARTER, type Action, type Path, type Target } from "./draft";

/** What pasted text holds, in order. */
export type Piece =
  | { type: "heading"; text: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; items: string[] }
  | { type: "picture"; alt?: string };

const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", mdash: "—", ndash: "–",
  hellip: "…", bull: "•", middot: "·", copy: "©", reg: "®", trade: "™", shy: "", zwj: "", zwnj: "",
};
function decode(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name: string) => {
    if (name[0] === "#") {
      const code = name[1] === "x" || name[1] === "X" ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : whole;
    }
    return ENTITIES[name.toLowerCase()] ?? whole;
  });
}
const tidy = (value: string) => value.replace(/[\s\u00a0]+/g, " ").trim();
const attribute = (attributes: string, name: string) => {
  const match = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(attributes);
  return match ? decode(match[1] ?? match[2] ?? match[3] ?? "") : undefined;
};

/** Tags that end a passage of words. */
const BREAKS = new Set(["p", "div", "br", "li", "ul", "ol", "h1", "h2", "h3", "h4", "h5", "h6", "tr", "td", "th", "table", "blockquote", "section", "article", "header", "footer", "pre", "dt", "dd", "hr", "figure", "figcaption"]);

/** The pieces of HTML copied from a word processor or a web page. Styles, scripts and the list markers word processors write are left out. */
export function readHtml(html: string): Piece[] {
  let source = html
    // A word processor writes each list marker inside these, so the list keeps its own numbers.
    .replace(/<!--\[if !supportLists\]-->[\s\S]*?<!--\[endif\]-->/gi, "")
    .replace(/<!\[if !supportLists\]>[\s\S]*?<!\[endif\]>/gi, "")
    .replace(/<span[^>]*mso-list:\s*Ignore[^>]*>[\s\S]*?<\/span>\s*(?:<\/span>)?/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<!\[[\s\S]*?\]>/g, "");
  for (const tag of ["head", "style", "script", "template", "title", "xml"]) source = source.replace(new RegExp(`<${tag}\\b[\\s\\S]*?<\\/${tag}>`, "gi"), "");
  const body = /<body\b[^>]*>([\s\S]*)<\/body>/i.exec(source);
  if (body) source = body[1];

  const pieces: Piece[] = [];
  let words = "";
  /** What the passage being read is: a heading, a list item, or a paragraph. */
  let kind: "heading" | "item" | "paragraph" = "paragraph";
  let list = 0;
  const flush = () => {
    const text = tidy(decode(words));
    words = "";
    if (!text) return;
    if (kind === "heading") pieces.push({ type: "heading", text });
    else if (kind === "item") {
      const last = pieces.at(-1);
      if (last?.type === "list") last.items.push(text); else pieces.push({ type: "list", items: [text] });
    } else pieces.push({ type: "paragraph", text });
  };
  for (const match of source.matchAll(/<(\/?)([a-zA-Z][\w:-]*)([^>]*)>|([^<]+)/g)) {
    if (match[4] !== undefined) { words += match[4]; continue; }
    const closing = match[1] === "/", tag = match[2].toLowerCase(), attributes = match[3] ?? "";
    if (tag === "img") {
      flush();
      const alt = tidy(attribute(attributes, "alt") ?? "");
      pieces.push(alt ? { type: "picture", alt } : { type: "picture" });
      continue;
    }
    if (!BREAKS.has(tag)) continue;
    flush();
    if (tag === "ul" || tag === "ol") { list = Math.max(0, list + (closing ? -1 : 1)); kind = "paragraph"; continue; }
    if (closing) { kind = list ? "item" : "paragraph"; continue; }
    if (/^h[1-6]$/.test(tag)) kind = "heading";
    else if (tag === "li") kind = "item";
    else if (tag === "p") {
      const style = attribute(attributes, "style") ?? "", className = attribute(attributes, "class") ?? "";
      // A word processor's list paragraph, title and subtitle.
      kind = /mso-list/i.test(style) || /MsoListParagraph/i.test(className) ? "item" : /MsoTitle|MsoSubtitle|Heading/i.test(className) ? "heading" : list ? "item" : "paragraph";
    }
  }
  flush();
  return pieces;
}

const MARKER = /^\s*(?:[-*•‣◦·▪–]|\d{1,3}[.)])\s+/;
const sentenceEnd = /[.!,;:]$/;

/** The pieces of plain text: a blank line ends a passage; a short line with more after it is a heading; marked lines are a list. */
export function readPlain(text: string): Piece[] {
  const pieces: Piece[] = [];
  const chunks = text.replace(/\r\n?/g, "\n").split(/\n[ \t\u00a0]*\n/).map(chunk => chunk.split("\n").map(tidy).filter(Boolean)).filter(chunk => chunk.length);
  chunks.forEach((lines, c) => {
    lines.forEach((line, i) => {
      const heading = /^#{1,6}\s+(.+)$/.exec(line);
      if (heading) { pieces.push({ type: "heading", text: tidy(heading[1]) }); return; }
      if (MARKER.test(line)) {
        const item = tidy(line.replace(MARKER, ""));
        const last = pieces.at(-1);
        if (!item) return;
        if (last?.type === "list" && i > 0) last.items.push(item); else pieces.push({ type: "list", items: [item] });
        return;
      }
      const more = i < lines.length - 1 || c < chunks.length - 1;
      if (i === 0 && more && line.length <= 70 && !sentenceEnd.test(line)) pieces.push({ type: "heading", text: line });
      else pieces.push({ type: "paragraph", text: line });
    });
  });
  return pieces;
}

/** The pieces of what was pasted: its HTML when that holds any words or pictures, its plain text otherwise. */
export function readPasted(pasted: { html?: string; text?: string }): Piece[] {
  const fromHtml = pasted.html ? readHtml(pasted.html) : [];
  return fromHtml.length ? fromHtml : readPlain(pasted.text ?? "");
}

/** The lines pasted into one item of a list: one item for each line, without list markers. */
export function linesOf(text: string): string[] {
  return text.replace(/\r\n?/g, "\n").split("\n").map(line => tidy(line.replace(MARKER, ""))).filter(Boolean);
}

export const PASTE_KINDS = [
  { kind: "text", name: "Text" }, { kind: "numbered", name: "Numbered list" }, { kind: "accordion", name: "Panels" }, { kind: "tabs", name: "Tabs" },
  { kind: "process", name: "Steps" }, { kind: "flashcards", name: "Flip cards" }, { kind: "sorting", name: "Sorting cards" },
] as const;
export type PasteKind = typeof PASTE_KINDS[number]["kind"];

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** "a, b and c" */
const and = (parts: string[]) => parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;

/** Sections of pasted text: the words before the first heading, then each heading with what follows it. */
function sections(pieces: Piece[]) {
  const lead: string[] = [];
  const parts: { heading: string; words: string[] }[] = [];
  for (const piece of pieces) {
    if (piece.type === "picture") continue;
    if (piece.type === "heading") { parts.push({ heading: piece.text, words: [] }); continue; }
    const words = piece.type === "list" ? piece.items : [piece.text];
    if (parts.length) parts.at(-1)!.words.push(...words); else lead.push(...words);
  }
  return { lead, parts };
}

export type Made = {
  blocks: Block[];
  /** What it will make, said before anything is added: "4 panels, each with a heading". */
  summary: string;
  /** The descriptions of pictures that were not brought in, one for each (empty when a picture had none). */
  pictures: string[];
};

/** The blocks pasted pieces make as one kind. Every word is kept as it was; parts the pasted text does not give start with starter words. */
export function makeBlocks(pieces: Piece[], kind: PasteKind): Made {
  const pictures = pieces.flatMap(piece => piece.type === "picture" ? [piece.alt ?? ""] : []);
  const words = pieces.flatMap(piece => piece.type === "heading" || piece.type === "paragraph" ? [piece.text] : piece.type === "list" ? piece.items : []);
  const made = (blocks: Block[], summary: string): Made => ({ blocks, summary, pictures });
  if (!words.length && kind !== "text") return made([], "Nothing to make: the pasted text has no words.");
  const { lead, parts } = sections(pieces);
  // The words before the first heading go above the panels, tabs, steps or cards; with no headings, every passage is one of them.
  const intro = parts.length && lead.length ? { intro: lead.join("\n\n") } : {};
  const leadNote = lead.length ? ", with the words before the first heading above them" : "";
  switch (kind) {
    case "text": {
      const blocks: Block[] = [];
      let open: Extract<Block, { kind: "text" }> | undefined;
      for (const piece of pieces) {
        if (piece.type === "heading") { open = { kind: "text", heading: piece.text, paragraphs: [] }; blocks.push(open); }
        else if (piece.type === "paragraph") {
          if (!open) { open = { kind: "text", paragraphs: [] }; blocks.push(open); }
          open.paragraphs.push(piece.text);
        } else if (piece.type === "list") { blocks.push({ kind: "numbered", items: [...piece.items] }); open = undefined; }
        else {
          blocks.push({ kind: "image", photo: { base: "/course-media/to-add/photos/pasted", alt: piece.alt || STARTER.alt, width: 3840, height: 2560 } });
          open = undefined;
        }
      }
      // A heading with nothing under it keeps a starter paragraph to write.
      for (const block of blocks) if (block.kind === "text" && !block.paragraphs.length) block.paragraphs.push(STARTER.paragraph);
      if (!blocks.length) return made([], "Nothing to make: the pasted text has no words.");
      const texts = blocks.filter(block => block.kind === "text"), lists = blocks.filter(block => block.kind === "numbered"), photos = blocks.filter(block => block.kind === "image");
      const headed = texts.filter(block => block.kind === "text" && block.heading).length;
      return made(blocks, and([
        ...(texts.length ? [`${count(texts.length, "Text block")}${headed === texts.length ? texts.length > 1 ? ", each with a heading" : " with a heading" : headed ? `, ${headed} with a heading` : ""}`] : []),
        ...(lists.length ? [count(lists.length, "Numbered list")] : []),
        ...(photos.length ? [`${count(photos.length, "photograph")} to add`] : []),
      ]));
    }
    case "numbered": {
      const [first, ...rest] = pieces.filter(piece => piece.type !== "picture");
      const heading = first?.type === "heading" ? first.text : undefined;
      const items = (heading ? rest : [first, ...rest]).flatMap(piece => !piece ? [] : piece.type === "list" ? piece.items : [piece.text]);
      if (!items.length) items.push(STARTER.item);
      return made([{ kind: "numbered", ...(heading ? { heading } : {}), items }], `A numbered list of ${count(items.length, "point")}${heading ? ", with a heading" : ""}`);
    }
    case "accordion": case "tabs": case "process": {
      const label = kind === "accordion" ? "panel" : kind === "tabs" ? "tab" : "step";
      const items = parts.length
        ? parts.map(part => ({ heading: part.heading, body: part.words.join("\n\n") || STARTER.body }))
        : words.map(body => ({ heading: undefined as string | undefined, body }));
      if (kind !== "accordion" && items.length < 2) items.push({ heading: undefined, body: STARTER.body });
      const named = parts.length ? `, each with a heading${leadNote}` : kind === "process" ? ", numbered Step 1, Step 2 and on" : `; each needs a ${kind === "tabs" ? "name" : "heading"}`;
      const summary = `${count(items.length, label)}${named}`;
      const headed = (heading: string | undefined, fallback: string) => heading ?? fallback;
      if (kind === "accordion") return made([{ kind, ...intro, items: items.map(item => ({ title: headed(item.heading, STARTER.panelTitle), body: item.body })) }], summary);
      if (kind === "tabs") return made([{ kind, ...intro, items: items.map(item => ({ label: headed(item.heading, STARTER.tabLabel), body: item.body })) }], summary);
      return made([{ kind, ...intro, steps: items.map(item => ({ ...(item.heading ? { title: item.heading } : {}), body: item.body })) }], summary);
    }
    case "flashcards": {
      const cards = parts.length
        ? parts.map(part => ({ front: part.heading, back: part.words.join("\n\n") || STARTER.back }))
        : words.map(front => ({ front, back: STARTER.back }));
      const summary = parts.length ? `${count(cards.length, "card")}, each heading on the front and its words on the back${leadNote}` : `${count(cards.length, "card")}; write the back of each`;
      return made([{ kind, ...intro, cards }], summary);
    }
    case "sorting": {
      const categories = parts.map(part => part.heading);
      const items = parts.length ? parts.flatMap((part, category) => part.words.map(text => ({ text, category }))) : words.map(text => ({ text, category: 0 }));
      while (categories.length < 2) categories.push(STARTER.category);
      if (!items.length) items.push({ text: STARTER.card, category: 0 });
      const summary = parts.length ? `${count(parts.length, "category", "categories")} from the headings, and ${count(items.length, "card")} to sort` : `${count(items.length, "card")} to sort; name the categories`;
      return made([{ kind, ...intro, categories, items, done: STARTER.done }], summary);
    }
    default: return kind satisfies never;
  }
}

/**
 * Several lines pasted into one item of a list: one item for each line, as one change. The first line joins the words
 * before the cursor, the last the words after it; an item with parts of its own (a card, a panel) is copied for each
 * line with the pasted line in the same part. `list` is the list as it is, `index` the item, `part` the path inside it.
 */
/** "points", "categories": the name of several items of a list. */
export const plural = (item: string) => /[^aeiou]y$/.test(item) ? `${item.slice(0, -1)}ies` : `${item}s`;

export function pasteIntoList(paste: { target: Target; path: Path; list: unknown[]; index: number; part: Path; before: string; after: string; text: string; item?: string }): { action: Action; count: number } | null {
  const lines = linesOf(paste.text);
  if (lines.length < 2) return null;
  const { target, path, list, index, part } = paste;
  const item = list[index];
  const withWords = (words: string): unknown => {
    if (!part.length) return words;
    const copy = structuredClone(item) as Record<string | number, unknown>;
    let at = copy;
    for (const step of part.slice(0, -1)) at = at[step] as Record<string | number, unknown>;
    at[part.at(-1)!] = words;
    return copy;
  };
  lines[0] = `${paste.before}${lines[0]}`;
  lines[lines.length - 1] = `${lines.at(-1)}${paste.after}`;
  const actions: Action[] = [
    { type: "set", target, path: [...path, index, ...part], value: lines[0] },
    ...lines.slice(1).map((line, i): Action => ({ type: "insert", target, path, index: index + 1 + i, value: withWords(line) })),
  ];
  return { action: { type: "batch", name: `${lines.length} ${plural(paste.item ?? "point")} made from the pasted lines`, actions }, count: lines.length };
}
