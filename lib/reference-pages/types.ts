/**
 * Reference and hub pages moved from the original application (docs/ONE-CODEBASE-PLAN.md, steps 6 and 7).
 *
 * Each page is kept as typed content in data/reference-pages/<address>.json: the reader-facing wording, headings,
 * lists and links exactly as the original page showed them on 2026-12-21, with the owner's wording rules applied.
 * The JSON is now the page's source: edit it there. components/reference/reference-page.tsx draws it in this
 * application's layout, and lib/reference-pages/links.ts sends course, reading and library links to their page in
 * this application where one exists (rebuild that list with scripts/reference-pages/build-legacy-links.ts after
 * adding links). tests/reference-pages.test.ts keeps every original item, link and wording rule.
 */

/** A run of text inside a paragraph, heading or list item. */
export type Inline =
  | string
  | { href: string; text: string; parts?: string[]; img?: string }
  | { strong: string }
  | { em: string }
  | { sep: true };

export type ListItem = { c: Inline[]; id?: string } | { b: Block[]; id?: string };
export type TableCell = { h?: true; c: Inline[] };

export type Block =
  | { t: "h"; l: number; c: Inline[]; id?: string }
  | { t: "p"; c: Inline[]; id?: string }
  | { t: "ul" | "ol"; items: ListItem[]; label?: string }
  | { t: "details"; s: Inline[]; b: Block[]; open?: true; id?: string }
  | { t: "table"; caption?: Inline[]; rows: TableCell[][] }
  | { t: "figure"; src?: string; alt?: string; cap: Inline[]; b?: Block[] }
  | { t: "img"; src: string; alt: string }
  | { t: "dl"; items: { dt: Inline[]; dd: Block[] }[] }
  | { t: "quote"; b: Block[] }
  /** A link around a whole card (a cover picture, a heading and a summary). */
  | { t: "a"; href: string; b: Block[] }
  | { t: "g"; tag: "section" | "article" | "aside" | "nav" | "header" | "div"; id?: string; label?: string; labelledby?: string; b: Block[] }
  | { t: "media"; kind: "video" | "audio"; src: string; poster?: string; label?: string; tracks: { src: string | null; kind: string | null; srclang: string | null; label: string | null }[] }
  | { t: "choice"; legend: string; options: string[]; feedback?: string[] }
  | { t: "downloads" }
  | { t: "widget"; name: string; label?: string; placeholder?: string; action?: string };

export type ReferenceDoc = {
  /** The page's main heading. */
  title: string;
  /** The browser tab title the original page used. */
  documentTitle: string;
  blocks: Block[];
};

/** Every text run of a page, in reading order: for search, tests and the side-by-side check. */
export function* inlineRuns(blocks: Block[]): Generator<Inline> {
  for (const block of blocks) {
    switch (block.t) {
      case "h": case "p": yield* block.c; break;
      case "ul": case "ol": for (const item of block.items) { if ("c" in item) yield* item.c; else yield* inlineRuns(item.b); } break;
      case "details": yield* block.s; yield* inlineRuns(block.b); break;
      case "table": if (block.caption) yield* block.caption; for (const row of block.rows) for (const cell of row) yield* cell.c; break;
      case "figure": yield* block.cap; if (block.b) yield* inlineRuns(block.b); break;
      case "dl": for (const item of block.items) { yield* item.dt; yield* inlineRuns(item.dd); } break;
      case "quote": case "g": yield* inlineRuns(block.b); break;
      case "a": yield { href: block.href, text: "" }; yield* inlineRuns(block.b); break;
      case "choice": yield block.legend; yield* block.options; if (block.feedback) yield* block.feedback; break;
      default: break;
    }
  }
}

/** The page's visible text as one string (link text included). */
export function plainText(blocks: Block[]): string {
  return [...inlineRuns(blocks)].map(run => typeof run === "string" ? run : "text" in run ? run.text : "strong" in run ? run.strong : "em" in run ? run.em : " ").join(" ");
}

/** Every link address on the page. */
export function pageLinks(blocks: Block[]): string[] {
  const links: string[] = [];
  for (const run of inlineRuns(blocks)) if (typeof run === "object" && "href" in run) links.push(run.href);
  return links;
}

/** The browser tab title: the original page's own title. */
export function referenceMetadata(doc: ReferenceDoc): { title: string } {
  return { title: doc.documentTitle || doc.title };
}
