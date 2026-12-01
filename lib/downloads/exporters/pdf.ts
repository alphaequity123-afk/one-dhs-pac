import PDFDocument from "pdfkit";
import { join } from "node:path";
import type { DocumentBlock, InlineRun, ResourceDocument } from "../model";
import { footerName, readableAddresses, withLinks } from "../links";
import { accessibleDocument } from "../accessible";
import { DOWNLOAD_THEME, hex } from "../theme";

const MARGIN = { top: 60, bottom: 64, left: 58, right: 58 };
const BODY_SIZE = 10.5;
const LINE_GAP = 3;

const REGULAR = "Resource-Regular";
const BOLD = "Resource-Bold";
const ITALIC = "Resource-Italic";
const BOLD_ITALIC = "Resource-BoldItalic";

type Pdf = InstanceType<typeof PDFDocument>;

/** A short link word with no spaces (a site name) should not break at its hyphens. */
function unbroken(text: string): string {
  return /\s/.test(text) ? text : text.replace(/-/g, "\u2011");
}

/** Bare web addresses are set on a line of their own so they are never split. */
function splitAddressLines(runs: InlineRun[]): Array<InlineRun[] | { address: string }> {
  const out: Array<InlineRun[] | { address: string }> = [];
  let current: InlineRun[] = [];
  let afterAddress = false;
  const flush = () => {
    // Trim the space and dash left where an address was lifted out.
    if (current.length) {
      const last = current[current.length - 1];
      current[current.length - 1] = { ...last, text: last.text.replace(/[\s:—–-]+$/, "") };
      current = current.filter(run => run.text.length > 0);
      if (current.some(run => run.text.trim())) out.push(current);
    }
    current = [];
  };
  for (const run of runs) {
    if (run.href && run.link === "url") {
      flush();
      out.push({ address: run.href });
      afterAddress = true;
      continue;
    }
    if (afterAddress && current.length === 0) {
      const text = run.text.replace(/^[\s.,;:)—–-]+/, "");
      if (!text) continue;
      current.push({ ...run, text });
    } else {
      current.push(run);
    }
    afterAddress = false;
  }
  flush();
  return out;
}

function fontFor(run: InlineRun): string {
  if (run.bold && run.italic) return BOLD_ITALIC;
  if (run.bold) return BOLD;
  if (run.italic) return ITALIC;
  return REGULAR;
}

class Writer {
  readonly doc: Pdf;
  readonly usable: number;
  readonly structure: PDFKit.PDFStructureElement;

  constructor(doc: Pdf) {
    this.doc = doc;
    this.structure = doc.struct("Document");
    doc.addStructure(this.structure);
    this.usable = doc.page.width - MARGIN.left - MARGIN.right;
  }

  tagged(type: string, draw: () => void, parent = this.structure, options: { title?: string; scope?: "Column" | "Row" } = {}) {
    parent.add(this.doc.struct(type, options, [draw]));
  }

  artifact(draw: () => void) {
    this.doc.markContent("Artifact");
    draw();
    this.doc.endMarkedContent();
  }

  get bottom(): number {
    return this.doc.page.height - MARGIN.bottom;
  }

  ensure(height: number) {
    if (this.doc.y + height > this.bottom) this.doc.addPage();
  }

  body() {
    this.doc.font(REGULAR).fontSize(BODY_SIZE).fillColor(hex(DOWNLOAD_THEME.ink));
  }

  runs(all: InlineRun[], options: { x?: number; width?: number; size?: number; color?: string } = {}) {
    const runs = all.filter(run => run.text.length > 0);
    const width = options.width ?? this.usable;
    const x = options.x ?? MARGIN.left;
    const size = options.size ?? BODY_SIZE;
    const color = options.color ?? hex(DOWNLOAD_THEME.ink);
    if (runs.length === 0) return;
    // No page is added here: a page added inside tagged content leaves its marked content unbalanced.
    runs.forEach((run, index) => {
      this.doc.font(fontFor(run)).fontSize(size).fillColor(run.href ? hex(DOWNLOAD_THEME.navy) : color);
      const link = run.href ? { link: run.href, underline: true } : { link: null, underline: false };
      const text = run.href ? unbroken(run.text) : run.text;
      if (index === 0) {
        this.doc.text(text, x, this.doc.y, { width, lineGap: LINE_GAP, continued: runs.length > 1, ...link });
      } else {
        this.doc.text(text, { width, lineGap: LINE_GAP, continued: index < runs.length - 1, ...link });
      }
    });
    this.doc.x = MARGIN.left;
  }

  paragraph(runs: InlineRun[]) {
    const linked = withLinks(runs);
    const parts = splitAddressLines(linked);
    parts.forEach((part, index) => {
      this.ensure(BODY_SIZE * 2.4);
      if ("address" in part) this.tagged("P", () => this.address(part.address));
      else this.tagged("P", () => this.runs(part));
      if (index < parts.length - 1) this.doc.moveDown(0.15);
    });
    this.addressesFor(linked);
    this.doc.moveDown(0.6);
  }

  /**
   * Descriptive link words are followed by their full address (MN guide: "descriptive name, followed by the URL"),
   * each address on its own line so it is never split.
   */
  addressesFor(runs: InlineRun[], x = MARGIN.left, width = this.usable) {
    const seen = new Set<string>();
    for (const run of runs) {
      if (!run.href || run.link === "url" || seen.has(run.href) || /^mailto:/i.test(run.href)) continue;
      seen.add(run.href);
      this.ensure(BODY_SIZE * 2);
      this.tagged("P", () => this.address(run.href!, { x, width, size: 8.5 }));
    }
  }

  /** One web address on one line, made smaller when needed so it is never split. */
  address(href: string, options: { x?: number; width?: number; size?: number } = {}) {
    const x = options.x ?? MARGIN.left;
    const width = options.width ?? this.usable;
    let size = options.size ?? BODY_SIZE - 1;
    this.doc.font(REGULAR);
    while (size > 6 && this.doc.fontSize(size).widthOfString(href) > width) size -= 0.25;
    const fits = this.doc.fontSize(size).widthOfString(href) <= width;
    this.doc.fontSize(size).fillColor(hex(DOWNLOAD_THEME.navy)).text(href, x, this.doc.y, { width, link: href, underline: true, lineBreak: !fits, lineGap: 1 });
    if (!fits) this.doc.moveDown(0);
    else this.doc.y += size * 0.25;
    this.doc.x = MARGIN.left;
    this.body();
  }

  heading(text: string, level: 1 | 2 | 3) {
    const size = level === 1 ? 15 : level === 2 ? 13 : 11.5;
    // Keep a heading with at least three lines of what follows it.
    this.ensure(size * 3 + BODY_SIZE * (level === 1 ? 11 : 5));
    this.doc.moveDown(level === 1 ? 0.9 : 0.5);
    this.tagged(`H${level + 1}`, () => this.doc.font(BOLD).fontSize(size).fillColor(hex(DOWNLOAD_THEME.navy)).text(text, MARGIN.left, this.doc.y, { width: this.usable }));
    if (level === 1) this.doc.outline.addItem(text);
    if (level === 1) {
      const y = this.doc.y + 3;
      this.artifact(() => this.doc.moveTo(MARGIN.left, y).lineTo(MARGIN.left + this.usable, y).lineWidth(1).strokeColor(hex(DOWNLOAD_THEME.green)).stroke());
      this.doc.y = y + 8;
    } else {
      this.doc.moveDown(0.3);
    }
    this.body();
  }

  list(items: InlineRun[][], ordered: boolean) {
    const indent = 18;
    const list = this.doc.struct("L");
    this.structure.add(list);
    items.forEach((item, index) => {
      this.ensure(BODY_SIZE * 2.5);
      const y = this.doc.y;
      const marker = ordered ? `${index + 1}.` : "•";
      const itemStructure = this.doc.struct("LI");
      list.add(itemStructure);
      this.tagged("Lbl", () => this.doc.font(REGULAR).fontSize(BODY_SIZE).fillColor(hex(DOWNLOAD_THEME.navy)).text(marker, MARGIN.left, y, { width: indent, lineBreak: false }), itemStructure);
      this.doc.y = y;
      const parts = splitAddressLines(withLinks(item));
      this.tagged("LBody", () => parts.forEach(part => ("address" in part ? this.address(part.address, { x: MARGIN.left + indent, width: this.usable - indent }) : this.runs(part, { x: MARGIN.left + indent, width: this.usable - indent }))), itemStructure);
      if (!item.some(run => run.link === "url")) this.addressesFor(withLinks(item), MARGIN.left + indent, this.usable - indent);
      itemStructure.end();
      this.doc.moveDown(0.25);
    });
    list.end();
    this.doc.moveDown(0.4);
  }

  table(headers: string[], rows: string[][]) {
    const columns = Math.max(headers.length, ...rows.map((row) => row.length), 1);
    const colWidth = this.usable / columns;
    const pad = 5;
    const size = 9.5;
    const cellHeight = (values: string[], font: string) => {
      this.doc.font(font).fontSize(size);
      return Math.max(...values.map((value) => this.doc.heightOfString(value || " ", { width: colWidth - pad * 2, lineGap: 1 }))) + pad * 2;
    };
    // Long cells cannot be clipped to one page. Present the same data as labeled records
    // when a table row would not fit, preserving every supplied value and its header.
    if (columns > 6 || [headers, ...rows].some(row => cellHeight(row, REGULAR) > (this.bottom - MARGIN.top) / 2)) {
      rows.forEach((row, index) => {
        this.heading(`Record ${index + 1}`, 2);
        row.forEach((value, column) => { if (value?.trim()) this.paragraph([{ text: `${headers[column] || `Column ${column + 1}`}: `, bold: true }, { text: readableAddresses(value) }]); });
      });
      return;
    }
    const tableStructure = this.doc.struct("Table");
    this.structure.add(tableStructure);
    const drawRow = (values: string[], options: { header?: boolean; shade?: boolean; repeated?: boolean }) => {
      const cells = Array.from({ length: columns }, (_, index) => readableAddresses(values[index]?.trim() || "No data"));
      const font = options.header ? BOLD : REGULAR;
      const pageRoom = Math.max(this.bottom - MARGIN.top - 8, BODY_SIZE * 4);
      const height = Math.min(cellHeight(cells, font), pageRoom);
      if (this.doc.y + height > this.bottom) {
        this.doc.addPage();
        if (!options.header && headers.length > 0) drawRow(headers, { header: true, repeated: true });
      }
      const y = this.doc.y;
      const rowStructure = options.repeated ? null : this.doc.struct("TR");
      if (rowStructure) tableStructure.add(rowStructure);
      if (options.header) {
        this.artifact(() => this.doc.rect(MARGIN.left, y, this.usable, height).fill(hex(DOWNLOAD_THEME.navy)));
      } else if (options.shade) {
        this.artifact(() => this.doc.rect(MARGIN.left, y, this.usable, height).fill(hex(DOWNLOAD_THEME.panel)));
      }
      cells.forEach((value, index) => {
        const x = MARGIN.left + colWidth * index;
        this.artifact(() => this.doc.rect(x, y, colWidth, height).lineWidth(0.5).strokeColor(hex(DOWNLOAD_THEME.line)).stroke());
        const draw = () => { this.doc
          .font(options.header ? BOLD : index === 0 ? BOLD : REGULAR)
          .fontSize(size)
          .fillColor(options.header ? "#FFFFFF" : index === 0 ? hex(DOWNLOAD_THEME.navy) : hex(DOWNLOAD_THEME.ink))
          .text(value || " ", x + pad, y + pad, { width: colWidth - pad * 2, lineGap: 1 }); };
        if (options.repeated) this.artifact(draw);
        else this.tagged(options.header || index === 0 ? "TH" : "TD", draw, rowStructure!, options.header ? { scope: "Column" } : index === 0 ? { scope: "Row" } : {});
      });
      rowStructure?.end();
      this.doc.x = MARGIN.left;
      this.doc.y = y + height;
    };
    this.ensure(size * 4);
    if (headers.length > 0) drawRow(headers, { header: true });
    rows.forEach((row, index) => drawRow(row, { shade: index % 2 === 1 }));
    tableStructure.end();
    this.doc.moveDown(0.8);
    this.body();
  }

  quote(raw: string, cite?: string) {
    const text = readableAddresses(raw);
    const indent = 16;
    this.doc.font(ITALIC).fontSize(BODY_SIZE);
    const height = this.doc.heightOfString(text, { width: this.usable - indent - 4, lineGap: LINE_GAP });
    this.ensure(height + 20);
    const y = this.doc.y;
    this.artifact(() => this.doc.rect(MARGIN.left, y, 3, height).fill(hex(DOWNLOAD_THEME.navy)));
    this.tagged("BlockQuote", () => this.doc.font(ITALIC).fontSize(BODY_SIZE).fillColor(hex(DOWNLOAD_THEME.ink)).text(text, MARGIN.left + indent, y, { width: this.usable - indent - 4, lineGap: LINE_GAP }));
    if (cite) {
      this.tagged("P", () => this.doc.font(REGULAR).fontSize(9).fillColor(hex(DOWNLOAD_THEME.muted)).text(`— ${cite}`, MARGIN.left + indent, this.doc.y + 2, { width: this.usable - indent }));
    }
    this.doc.x = MARGIN.left;
    this.doc.moveDown(0.8);
    this.body();
  }

  callout(raw: string, label?: string) {
    const text = readableAddresses(raw);
    const pad = 10;
    const width = this.usable - pad * 2;
    this.doc.font(REGULAR).fontSize(BODY_SIZE);
    const labelHeight = label ? this.doc.heightOfString(label, { width }) + 2 : 0;
    const height = this.doc.heightOfString(text, { width, lineGap: LINE_GAP }) + labelHeight + pad * 2;
    if (height > this.bottom - MARGIN.top) { this.paragraph([{ text: label ? `${label}: ` : "", bold: true }, { text }]); return; }
    this.ensure(height + 8);
    const y = this.doc.y;
    this.artifact(() => this.doc.rect(MARGIN.left, y, this.usable, height).fill(hex(DOWNLOAD_THEME.greenSoft)));
    let textY = y + pad;
    if (label) {
      this.tagged("P", () => this.doc.font(BOLD).fontSize(BODY_SIZE).fillColor(hex(DOWNLOAD_THEME.green)).text(label, MARGIN.left + pad, textY, { width }));
      textY = this.doc.y + 2;
    }
    this.tagged("P", () => this.doc.font(REGULAR).fontSize(BODY_SIZE).fillColor(hex(DOWNLOAD_THEME.ink)).text(text, MARGIN.left + pad, textY, { width, lineGap: LINE_GAP }));
    this.doc.x = MARGIN.left;
    this.doc.y = y + height;
    this.doc.moveDown(0.7);
    this.body();
  }

  fields(rows: { label: string; value: string }[]) {
    this.table(["Item", "Detail"], rows.filter(row => row.value.trim()).map((row) => [row.label, row.value]));
  }

  block(block: DocumentBlock) {
    switch (block.kind) {
      case "heading":
        return this.heading(block.text, block.level);
      case "paragraph":
        return this.paragraph(block.runs);
      case "list":
        return this.list(block.items, Boolean(block.ordered));
      case "table":
        return this.table(block.headers, block.rows);
      case "quote":
        return this.quote(block.text, block.cite);
      case "callout":
        return this.callout(block.text, block.label);
      case "fields":
        return this.fields(block.rows);
    }
  }
}

export function renderPdf(source: ResourceDocument): Promise<Buffer> {
  const document = accessibleDocument(source);
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "LETTER",
      margins: MARGIN,
      bufferPages: true,
      tagged: true,
      pdfVersion: "1.7",
      lang: "en-US",
      displayTitle: true,
      info: { Title: document.title, Author: footerName(document), Subject: document.subject ?? document.title },
    });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    // Embed the dependency's licensed fonts so text has Unicode mappings for assistive technology.
    for (const [name, file] of [[REGULAR, "Regular"], [BOLD, "Bold"], [ITALIC, "Italic"], [BOLD_ITALIC, "BoldItalic"]]) {
      doc.registerFont(name, join(process.cwd(), "node_modules/pdfjs-dist/standard_fonts", `LiberationSans-${file}.ttf`));
    }
    const writer = new Writer(doc);

    if (document.kicker) {
      writer.tagged("P", () => doc.font(BOLD).fontSize(8.5).fillColor(hex(DOWNLOAD_THEME.muted)).text(document.kicker!.toUpperCase(), MARGIN.left, doc.y, { width: writer.usable, characterSpacing: 1 }));
      doc.moveDown(0.4);
    }
    writer.tagged("H1", () => doc.font(BOLD).fontSize(22).fillColor(hex(DOWNLOAD_THEME.navy)).text(document.title, MARGIN.left, doc.y, { width: writer.usable, lineGap: 2 }));
    doc.moveDown(0.3);
    if (document.subtitle) {
      writer.tagged("P", () => doc.font(ITALIC).fontSize(11.5).fillColor(hex(DOWNLOAD_THEME.muted)).text(document.subtitle!, MARGIN.left, doc.y, { width: writer.usable, lineGap: 2 }));
      doc.moveDown(0.4);
    }
    // Details on one line; a web address gets a line of its own, whole and linked.
    const words = document.meta.filter(entry => !/^https?:\/\//i.test(entry.value.trim()));
    const addresses = document.meta.filter(entry => /^https?:\/\//i.test(entry.value.trim()));
    if (words.length > 0) {
      doc.font(REGULAR).fontSize(9).fillColor(hex(DOWNLOAD_THEME.muted));
      writer.tagged("P", () => words.forEach((entry, index) => {
        doc.font(BOLD).text(`${entry.label}: `, index === 0 ? MARGIN.left : doc.x, doc.y, { continued: true, width: writer.usable });
        doc.font(REGULAR).text(readableAddresses(entry.value), { continued: index < words.length - 1 });
        if (index < words.length - 1) doc.text("   ·   ", { continued: true });
      }));
      doc.x = MARGIN.left;
      doc.moveDown(0.3);
    }
    for (const entry of addresses) {
      const label = `${entry.label === "Page" ? "Published page" : entry.label}: `;
      const href = entry.value.trim();
      const together = doc.font(BOLD).fontSize(8.5).widthOfString(label) + doc.font(REGULAR).fontSize(8.5).widthOfString(href) <= writer.usable;
      writer.tagged("P", () => {
        doc.font(BOLD).fontSize(8.5).fillColor(hex(DOWNLOAD_THEME.muted)).text(label, MARGIN.left, doc.y, { continued: together, width: writer.usable, lineBreak: !together });
        if (together) doc.font(REGULAR).fillColor(hex(DOWNLOAD_THEME.navy)).text(href, { link: href, underline: true, lineBreak: false });
      });
      if (!together) writer.tagged("P", () => writer.address(href, { size: 8.5 }));
      else doc.x = MARGIN.left;
    }
    if (document.meta.length > 0) doc.moveDown(0.3);
    const ruleY = doc.y + 2;
    writer.artifact(() => doc.moveTo(MARGIN.left, ruleY).lineTo(MARGIN.left + writer.usable, ruleY).lineWidth(1.5).strokeColor(hex(DOWNLOAD_THEME.navy)).stroke());
    doc.y = ruleY + 14;
    writer.body();

    for (const entry of document.sections) {
      if (entry.heading) writer.heading(entry.heading, 1);
      for (const block of entry.blocks) writer.block(block);
    }

    if (document.sources && document.sources.length > 0) {
      writer.heading("Sources", 1);
      writer.list(
        document.sources.map((source) => [
          { text: readableAddresses(source.title), bold: true, ...(source.href ? { href: source.href, link: "label" as const } : {}) },
          ...(source.note ? [{ text: ` — ${readableAddresses(source.note)}` }] : []),
          ...(source.href ? [{ text: source.href, href: source.href, link: "url" as const }] : []),
        ]),
        false,
      );
    }

    const range = doc.bufferedPageRange();
    for (let index = range.start; index < range.start + range.count; index += 1) {
      doc.switchToPage(index);
      const savedBottom = doc.page.margins.bottom;
      doc.page.margins.bottom = 0;
      writer.artifact(() => doc
        .font(REGULAR)
        .fontSize(8)
        .fillColor(hex(DOWNLOAD_THEME.muted))
        .text(`${footerName(document)}   ·   Page ${index - range.start + 1} of ${range.count}`, MARGIN.left, doc.page.height - 40, {
          width: writer.usable,
          align: "center",
          lineBreak: false,
        }));
      doc.page.margins.bottom = savedBottom;
    }
    writer.structure.end();
    doc.end();
  });
}
