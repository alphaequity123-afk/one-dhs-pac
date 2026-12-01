import { resourceReferences } from "@/lib/kb/resource-references";
import "server-only";
import type { ResourceRow } from "@/lib/kb/resources";
import type { AddedCourse, AddedPart } from "@/lib/kb/added-courses";
import { currentUnit } from "@/lib/unit";
import { bullets, compactSections, heading, paragraph, runs, section, type DocumentBlock, type DocumentSection, type ResourceDocument } from "./model";

const BULLET_LINE = /^[-*•]\s+/;
const NUMBER_LINE = /^\d+[.)]\s+/;

/** "businesses" → "Businesses": headings in a copy start with a capital. */
export function sentenceCase(text: string): string {
  const trimmed = text.trim();
  return trimmed ? trimmed[0].toUpperCase() + trimmed.slice(1) : trimmed;
}

/**
 * A reading exported as one long run of text is set as paragraphs of a few sentences,
 * so a copy never prints as one wall of words. Sentences themselves are never cut.
 */
export function sentenceParagraphs(text: string, target = 650): string[] {
  // Web addresses and abbreviations (U.S., St., e.g.) are not sentence ends.
  const addresses: string[] = [];
  const masked = text.replace(/https?:\/\/\S+/g, url => `\u0000${addresses.push(url) - 1}\u0000`);
  const sentences: string[] = [];
  let start = 0;
  for (const match of masked.matchAll(/[.!?…]["'”’)\]]*\s+(?=[A-Z0-9“"‘'(])/g)) {
    const end = (match.index ?? 0) + match[0].length;
    const before = masked.slice(start, (match.index ?? 0) + 1);
    if (/(?:\b[A-Z]\.|\b(?:St|Mr|Mrs|Ms|Dr|No|Ave|Jr|Sr|vs|etc|e\.g|i\.e|Inc|Co|Gov|Rep|Sen|Jan|Feb|Mar|Apr|Aug|Sept?|Oct|Nov|Dec)\.)$/.test(before)) continue;
    sentences.push(masked.slice(start, end).trim());
    start = end;
  }
  if (start < masked.length) sentences.push(masked.slice(start).trim());
  const out: string[] = [];
  let current = "";
  // A sentence that opens with its own label ("What to check for equity:", "Last updated:") starts a new paragraph.
  const labelled = (sentence: string) => /^[A-Z][A-Za-z’']*(?: [a-z][A-Za-z’']*){0,5}:\s/.test(sentence);
  for (const sentence of sentences.filter(Boolean)) {
    if (current && (current.length + sentence.length + 1 > target || labelled(sentence))) {
      out.push(current);
      current = sentence;
    } else {
      current = current ? `${current} ${sentence}` : sentence;
    }
  }
  if (current) out.push(current);
  return out.map(part => part.replace(/\u0000(\d+)\u0000/g, (_m, index: string) => addresses[Number(index)]));
}

/** A short excerpt that never stops mid-word: whole sentences up to the limit, or whole words and an ellipsis. */
export function wholeSentences(text: string, limit = 320): string {
  const clean = (text ?? "").replace(/\s+/g, " ").trim();
  // A stored summary can itself have been cut mid-word ("against 44 an"); it then ends without closing punctuation.
  const complete = /[.!?…:)"'”’]$/.test(clean);
  if (clean.length <= limit && complete) return clean;
  const cut = clean.slice(0, Math.min(limit, clean.length));
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "), cut.lastIndexOf("! "), /[.!?]$/.test(cut) ? cut.length - 1 : -1);
  if (end > cut.length * 0.4) return cut.slice(0, end + 1);
  return `${cut.replace(/\s+\S*$/, "").replace(/[\s,;:(–—-]+$/, "")}…`;
}

/** A part that is a directory of listings is summarized by its names, not by its run-together first lines. */
export function directorySummary(body: string | undefined): string | null {
  const chunks = (body ?? "").split(/\n\s*\n/).map(c => c.trim()).filter(Boolean);
  const names = chunks.map(chunk => /^(.{2,80}?) \(/.exec(chunk)?.[1]).filter((name): name is string => Boolean(name));
  if (chunks.length < 3 || names.length < chunks.length * 0.7) return null;
  const shown = names.slice(0, 4);
  return names.length > shown.length ? `${shown.join(", ")} and ${names.length - shown.length} more.` : `${shown.slice(0, -1).join(", ")} and ${shown.at(-1)}.`;
}

/** A directory line such as "Name (kind, place): what it is" keeps its name in bold. */
function entryRuns(line: string) {
  const text = line.replace(/\s+Status:\s*/g, ". Status: ").replace(/\.\.\s+Status:/g, ". Status:");
  const named = /^(.{2,140}?\)):\s+(.+)$/.exec(text);
  return named ? [{ text: named[1], bold: true }, { text: `: ${named[2]}` }] : text;
}

/** Turns a reading's plain text into blocks: "## " lines become headings, runs of "- " or "* " lines become lists. */
export function textBlocks(body: string): DocumentBlock[] {
  const blocks: DocumentBlock[] = [];
  const chunks = body.split(/\n{2,}/).map(c => c.trim()).filter(Boolean);
  // Lines of "Name (kind, place): description" separated by blank lines read as one list.
  const directory = chunks.length > 2 && chunks.filter(chunk => !chunk.includes("\n") && /^.{2,140}?\):\s+\S/.test(chunk)).length >= chunks.length * 0.7;
  if (directory) return [bullets(chunks.map(entryRuns))];
  chunks.forEach((chunk, index) => {
    const lines = chunk.split("\n").map(l => l.trim()).filter(Boolean);
    const head = /^#{1,4}\s+(.+)$/.exec(lines[0] ?? "");
    if (head) { blocks.push(heading(head[1], 3)); lines.shift(); }
    // A short line on its own, with no closing punctuation and text after it, is a section label.
    else if (lines.length === 1 && index < chunks.length - 1 && isLabelLine(lines[0])) { blocks.push(heading(lines[0], 3)); return; }
    if (!lines.length) return;
    // Prose lines and list lines in one chunk: each run becomes its own block.
    let prose: string[] = [];
    let list: string[] = [];
    let ordered = false;
    const flushProse = () => { if (prose.length) { const text = prose.join(" "); for (const part of text.length > 900 ? sentenceParagraphs(text) : [text]) blocks.push(labeledParagraph(part)); prose = []; } };
    const flushList = () => { if (list.length) { blocks.push(bullets(list, ordered)); list = []; } };
    for (const line of lines) {
      if (BULLET_LINE.test(line) || NUMBER_LINE.test(line)) {
        flushProse();
        const isNumber = NUMBER_LINE.test(line);
        if (list.length && isNumber !== ordered) flushList();
        ordered = isNumber;
        list.push(line.replace(isNumber ? NUMBER_LINE : BULLET_LINE, ""));
      } else {
        flushList();
        prose.push(line);
      }
    }
    flushProse();
    flushList();
  });
  return blocks;
}

function isLabelLine(line: string): boolean {
  // Not a citation ("Chang et al. 2019") and not an exercise's answer label ("Category: ...").
  return line.length <= 70 && /^[A-Z0-9“"]/.test(line) && !/[.!?:;,]$/.test(line) && line.split(/\s+/).length <= 9
    && !/\bet al\b|\b(?:19|20)\d{2}[a-z]?$/.test(line) && !/^Category:/.test(line);
}

/** "Programs: Brain Injury Waiver, …" keeps its lead-in label in bold. */
function labeledParagraph(text: string): DocumentBlock {
  const label = /^([A-Z][A-Za-z ,'’()/-]{1,40}):\s+(?=\S)/.exec(text);
  return label && !/https?$/i.test(label[1]) ? paragraph([{ text: `${label[1]}: `, bold: true }, ...runs(text.slice(label[0].length))]) : paragraph(text);
}

/**
 * On screen, a reading exported as one run of text is shown with the same structure its download gets:
 * paragraphs of whole sentences, label lines as headings and directory lines as a list (owner rule,
 * 2026-12-01: no wall of text on any page). Readings that already have paragraphs are left as written.
 */
export function readableBody(original: string, title: string, summary?: string): string {
  // Generated headings sit one level under the reading's own: Heading 2 unless the reading already uses Heading 2.
  const level = /^##\s/m.test(original) ? "###" : "##";
  // A bullet that runs to a whole paragraph ("- Ramadan and Eid. Mosques ...") becomes a short heading and paragraphs.
  const expandItem = (line: string) => {
    const text = line.replace(/^\s*[-*•]\s+/, "").trim();
    const m = /^([^.!?]{2,100}?[.!?:])\s+(\S.+)$/.exec(text);
    const leadWords = m ? m[1].trim().split(/\s+/).length : 0;
    const lead = m && leadWords >= 2 && leadWords <= 14 && !/\b(?:[A-Z][a-z]?|U\.S|No|Rev|Dr|Mr|Mrs|Ms|Jan|Feb|Mar|Apr|Aug|Sept?|Oct|Nov|Dec)\.$/.test(m[1].trim()) ? m[1].trim().replace(/[.:]$/, "") : null;
    return [lead ? `${level} ${lead}` : "", ...sentenceParagraphs(lead ? m![2] : text)].filter(Boolean).join("\n\n");
  };
  // Final pass on every line: paragraph-long bullets, run-on table rows and over-long prose lines.
  const finish = (text: string) => text.split("\n").map(line => {
    if (/^\s*[-*•]\s+/.test(line) && line.length > 700) return `\n\n${expandItem(line)}\n\n`;
    // A table whose rows were run onto one line ("| a | b | | c | d |") gets its rows back.
    if (/^\s*\|.*\|\s+\|/.test(line)) return line.trim().replace(/\|\s+\|(?=\s*\S)/g, "|\n|");
    // A prose line of more than about 110 words is set as paragraphs of whole sentences.
    if (line.length > 700 && !/^\s*(?:#{1,4}\s|\d+[.)]\s|\|)/.test(line)) return `\n\n${sentenceParagraphs(line.trim()).join("\n\n")}\n\n`;
    return line;
  }).join("\n").split("\n").reduce((out, line, index, lines) => {
    // Each prose line is its own paragraph, and a list or table never shares a paragraph with prose.
    const kind = (l: string) => !l.trim() ? "blank" : /^\s*[-*•]\s/.test(l) ? "bullet" : /^\s*\d+[.)]\s/.test(l) ? "number" : /^\s*\|/.test(l) ? "table" : "prose";
    if (index === 0) return line;
    const before = kind(lines[index - 1]), now = kind(line);
    return out + (before === now && now !== "prose" && now !== "blank" ? "\n" : before === "blank" || now === "blank" ? "\n" : "\n\n") + line;
  }, "").replace(/\n{3,}/g, "\n\n").trim();
  const body = original;
  const chunks = body.trim().split(/\n\s*\n/);
  const flat = body.length > 900 && chunks.length === 1;
  const directoryLike = chunks.length > 1 && /^.{2,140}?\):\s+\S/m.test(body);
  // A run-together block inside an otherwise paragraphed reading is a wall too.
  const isWall = (chunk: string) => chunk.length > 900 && !/^\s*(?:#{1,4}\s|[-*]\s|\d+\.\s|\|)/m.test(chunk);
  if (!flat && !directoryLike && !chunks.some(isWall)) { const done = finish(original); return done === original.trim() ? original : done; }
  const toText = (runs: { text: string }[]) => runs.map(run => run.text).join("");
  const shape = (text: string) => textBlocks(text).map(block => {
    switch (block.kind) {
      case "heading": return `${level} ${block.text}`;
      case "paragraph": return toText(block.runs);
      case "list": return block.items.map((item, index) => `${block.ordered ? `${index + 1}.` : "-"} ${toText(item)}`).join("\n");
      default: return "";
    }
  }).filter(Boolean).join("\n\n");
  if (flat || directoryLike) return finish(shape(withoutRepeatedTitle(body, title, summary)));
  return finish(chunks.map((chunk, index) => isWall(chunk) ? shape(index === 0 ? withoutRepeatedTitle(chunk, title, summary) : chunk) : chunk).join("\n\n"));
}

/** The export repeated a page's title, and its page labels, at the start of its text. */
export function withoutRepeatedTitle(body: string, title: string, summary?: string): string {
  let text = body.trimStart();
  const name = title.trim();
  if (!name) return text;
  for (let guard = 0; guard < 3 && text.toLowerCase().startsWith(name.toLowerCase()); guard += 1) text = text.slice(name.length).trimStart();
  // The brief's label line: "Community brief", the maintaining role and the page language.
  text = text.replace(/^(?:Community|Place) brief\s+Equity and Inclusion Operations Consultant\s+English\s+/, "");
  // Labels between the title and the summary ("Community brief", the maintainer's role, a language) are page furniture.
  const lead = summary?.trim().slice(0, 60);
  if (lead) {
    const at = text.indexOf(lead);
    if (at > 0 && at < 160 && !/[.!?]/.test(text.slice(0, at))) text = text.slice(at);
  }
  return text;
}

/** A page's parts with their own text, each printed in full under its own heading. */
export function childSections(children: { title: string; body?: string }[]): DocumentSection[] {
  const out: DocumentSection[] = [];
  for (const child of children.filter(entry => (entry.body ?? "").trim())) {
    const heading = sentenceCase(child.title);
    const blocks = textBlocks(withoutRepeatedTitle(child.body!, child.title));
    const last = out[out.length - 1];
    // Parts that share a title (a long list of businesses split in pages) print as one section.
    if (last?.heading === heading) {
      const tail = last.blocks[last.blocks.length - 1];
      if (tail?.kind === "list" && blocks[0]?.kind === "list" && !tail.ordered && !blocks[0].ordered) last.blocks = [...last.blocks.slice(0, -1), { ...tail, items: [...tail.items, ...blocks[0].items] }, ...blocks.slice(1)];
      else last.blocks.push(...blocks);
    } else out.push(section(heading, blocks));
  }
  return out;
}

function partSections(p: AddedPart, showTitle: boolean): DocumentSection[] {
  return [
    section(showTitle ? `Part ${p.number}. ${p.title}` : "Key points", [showTitle ? paragraph(p.summary) : null, bullets(p.key_points)]),
    ...p.sections.map(s => section(s.heading, [
      ...s.paragraphs.map(text => paragraph(text)),
      s.teaching ? heading("Questions to ask", 3) : null,
      s.teaching ? bullets(s.teaching.ask) : null,
      s.teaching ? heading("Actions to take", 3) : null,
      s.teaching ? bullets(s.teaching.actions) : null,
      s.teaching?.practice ? heading("Practice situation", 3) : null,
      s.teaching?.practice ? paragraph(s.teaching.practice.situation) : null,
      s.teaching?.practice ? paragraph(s.teaching.practice.question) : null,
      s.teaching?.practice ? paragraph(s.teaching.practice.feedback) : null,
    ])),
  ];
}

/**
 * A downloadable copy of one published page, built from the same wording the page shows.
 * Nothing about the person downloading is included.
 */
export function resourceDocument(resource: ResourceRow, children: { title: string; summary: string; body?: string }[], added: { course: AddedCourse; part: AddedPart | null } | null, pageUrl: string): ResourceDocument {
  const unit = currentUnit();
  const meta = [
    { label: "From", value: resource.parent_title || resource.collection_title || unit.name },
    ...(resource.outcome_title ? [{ label: "Area", value: resource.outcome_title }] : []),
    { label: "Page", value: pageUrl },
  ];
  let sections: DocumentSection[];
  const sources = resourceReferences(resource, added?.course.sources ?? []).map(source => ({ ...source, ...(source.href?.startsWith("/") ? { href: new URL(source.href, pageUrl).href } : {}) }));
  if (added) {
    const parts = added.part ? [added.part] : added.course.parts;
    sections = parts.flatMap(p => partSections(p, !added.part));
  } else {
    const body = withoutRepeatedTitle(resource.body, resource.title, resource.summary);
    let blocks = textBlocks(body);
    // The summary is printed under the title; the body need not open with it again.
    const summary = resource.summary?.trim();
    if (summary && blocks[0]?.kind === "paragraph") {
      const first = blocks[0].runs.map(r => r.text).join("").trim();
      if (first === summary) blocks = blocks.slice(1);
      else if (first.startsWith(summary)) blocks = [paragraph(first.slice(summary.length).trim()), ...blocks.slice(1)].filter(block => block.kind !== "paragraph" || block.runs.length > 0);
    }
    // Parts with their own text (a community brief's sections) print in full under their own heading.
    const withText = children.filter(child => (child.body ?? "").trim().length > 0);
    sections = withText.length
      ? [section(undefined, blocks), ...childSections(withText)]
      : [
          section(undefined, blocks),
          section(resource.kind === "course" ? "Lessons" : "In this resource", children.length ? [bullets(children.map(c => c.summary ? [{ text: sentenceCase(c.title), bold: true }, { text: `: ${c.summary.trim()}` }] : sentenceCase(c.title)))] : []),
        ];
  }
  return {
    kicker: unit.name,
    footer: unit.name,
    title: resource.title,
    subtitle: resource.summary || undefined,
    meta,
    sections: compactSections(sections),
    sources,
    attribution: `${unit.name}. Copy made from the published page: ${pageUrl}`,
  };
}
